# Deployment: Upgrade PHP 8.5.10 → 8.5.12

Tanggal: 2026-10-27
Status: **Berhasil diterapkan & terverifikasi**

## Ringkasan

PHP di server produksi di-upgrade dari **8.5.10** ke **8.5.12** (rilis keamanan
21 Oktober 2026). Apache tetap 2.4.68, `php.ini` tidak berubah, dan driver
Microsoft SQL Server (5.13.3) dipertahankan.

| Item            | Nilai                                                          |
| --------------- | -------------------------------------------------------------- |
| Server          | `10.126.237.78` (Windows 10.0.19045)                           |
| SSH user        | `deploy` (IsAdmin=True)                                        |
| PHP dir         | `C:\server\php\`                                               |
| Apache          | `C:\server\Apache24\` (service `Apache2.4`, LocalSystem, Auto) |
| PHP lama        | 8.5.10 ZTS x64 (build 25 Agu 2026)                             |
| PHP baru        | 8.5.12 ZTS x64 (build 26 Okt 2026)                             |
| Paket sumber    | `php-8.5.12-1-Win32-vs17-x64.zip` (windows.php.net)            |
| SHA256 paket    | `0dacd6484b092b5e9ae9fa3d7f96a937caf9d874eee2d980b68ed3129741144a` |
| Backup lama     | `C:\server\_upgrade\php8510_backup\` (83 file)                 |
| Staging baru    | `C:\server\_upgrade\php8512\` (79 file)                        |

## Alasan upgrade

PHP 8.5.12 adalah **security release** yang menutup antara lain:

- CVE-2026-109618 / CVE-2026-109619 — state corruption via bailout
- OOB read di `php_openssl_matches_wildcard_name()`
- Packet overread di wire protocol mysqlnd
- Phar tar entry injection
- FastCGI `allowed_clients` hanya membandingkan 96 bit alamat IPv6
- Kredensial tidak di-strip pada redirect lintas origin
- Unbounded recursion di `ext/soap`

Tidak ada backward-incompatible change, sehingga upgrade bersifat drop-in.

## Mengapa aman: kecocokan ABI

Driver SQL Server pihak ketiga (`php_sqlsrv.dll`, `php_pdo_sqlsrv.dll`) adalah
satu-satunya komponen non-vendor yang ikut dimuat. Kompatibilitasnya
diverifikasi **sebelum** swap:

| Properti                | 8.5.10      | 8.5.12      |
| ----------------------- | ----------- | ----------- |
| PHP API                 | `20250925`  | `20250925`  |
| PHP Extension Build     | `API20250925,TS,VS17` | `API20250925,TS,VS17` |
| Thread Safety           | enabled     | enabled     |
| Compiler                | VS17 / VC++ 2022 | VS17 / VC++ 2022 |
| Architecture            | x64         | x64         |

Karena API number identik, driver 5.13.3 tetap valid — dikonfirmasi dengan
memuat DLL lama ke binary 8.5.12 (`sqlsrv=5.13.3+20807`).

## Prosedur yang dijalankan

### 0. Recon

- Versi & flavor PHP aktif (`TS`, `VS17`, `x64`), `php.ini` path, ekstensi aktif
- Service `Apache2.4` (LocalSystem, Auto, tanpa dependency)
- Situs lain di Apache yang sama: `ehfs`, `navicash` — keduanya harus tetap hidup
- Disk bebas 1,98 GB; ukuran `C:\server\php` = 99 MB

### 1. Download + verifikasi + staging

```
C:\server\_upgrade\php-8.5.12-1-Win32-vs17-x64.zip
  -> verifikasi SHA256 terhadap sha256sum.txt resmi
  -> Expand-Archive ke C:\server\_upgrade\php8512
```

Diff top-level DLL: **tidak ada** perbedaan himpunan DLL antara 8.5.10 dan
8.5.12 (termasuk `icu*77.dll` yang di-preload `httpd.conf`), sehingga blok
`LoadFile` di `httpd.conf` tidak perlu diubah. Diff `ext\`: hanya
`php_sqlsrv.dll` dan `php_pdo_sqlsrv.dll` yang tidak ada di paket resmi
(karena pihak ketiga) — keduanya dipertahankan.

### 2. Preflight tanpa menyentuh produksi

Menjalankan **binary 8.5.12 dari staging** sambil menunjuk `extension_dir`
produksi:

| Uji                                              | Hasil                          |
| ------------------------------------------------ | ------------------------------ |
| `php -v` staging                                 | 8.5.12 ZTS VC++ 2022 x64       |
| Load `sqlsrv` + `pdo_sqlsrv` 5.13.3              | OK                             |
| `PDO` konek `fittowork_db` (`SELECT COUNT(*) users`) | OK, 6 baris                |
| `sqlsrv_connect` + query `ftw_pekerja`           | OK, 24 baris                   |
| Bootstrap `vendor/autoload.php` + 17 kelas `App\`| OK, 0 diagnostik               |
| HTTP built-in server :8899 + 29 endpoint         | 29/29 PASS, 0 deprecation      |

### 3. Backup

```
robocopy C:\server\php  C:\server\_upgrade\php8510_backup  /E
```

Diverifikasi: jumlah file 82 = 82, ukuran 98,98 MB = 98,98 MB, SHA256
`php8ts.dll` dan `php.ini` cocok. Manifest rollback ditulis ke
`_ROLLBACK_MANIFEST.txt` di folder backup.

### 4. Swap (atomik, dengan rollback otomatis)

1. Stop service `Apache2.4`, tunggu status `Stopped` (maks 45 s)
2. Pastikan tidak ada proses `httpd` yang masih memegang DLL (maks 30 s)
3. `robocopy C:\server\_upgrade\php8512 C:\server\php /E` — **tanpa `/PURGE`**
   sehingga `php.ini` dan kedua DLL sqlsrv tetap ada
4. Verifikasi on-disk: `php.exe -v`, versi `php8ts.dll` & `php8apache2_4.dll`,
   keberadaan `php.ini` + hash-nya, keberadaan kedua DLL sqlsrv
5. Verifikasi CLI: `sqlsrv` dan `pdo_sqlsrv` termuat
6. Start service, tunggu `Running`
7. Verifikasi HTTP: `/ehfs/api/health` harus `200` + `"status":"ok"`

Setiap kegagalan pada langkah 4–7 memicu `Rollback`: stop service, robocopy
balik dari backup, start service, lalu verifikasi ulang.

### 5. Verifikasi pasca-swap

| Uji                                        | Hasil                                        |
| ------------------------------------------ | -------------------------------------------- |
| `php -v`                                   | PHP 8.5.12 ZTS VC++ 2022 x64                 |
| `php8ts.dll` / `php8apache2_4.dll`         | 8.5.12 / 8.5.12                              |
| Service `Apache2.4`                        | Running                                      |
| Header `Server`                            | `Apache/2.4.68 (Win64) PHP/8.5.12`           |
| `/ehfs/api/health`                         | 200 `{"status":"ok",...}`                    |
| `/ehfs/api/docs/openapi.json`              | 200                                          |
| `/ehfs/` (SPA)                             | 200                                          |
| `/navicash/` (situs lain, PHP sama)        | 200                                          |
| SAPI `apache2handler` — 16 ekstensi wajib  | semua `true`                                 |
| `sqlsrv` / `pdo_sqlsrv` via SAPI Apache    | 5.13.3+20807                                 |
| OPcache di SAPI Apache                     | aktif                                        |
| `php.ini` hash                             | tidak berubah (`6325C3FF…A7C5BF`)            |
| Smoke read-path (29 endpoint)              | 29/29 PASS, 0 deprecation                    |
| Smoke write-path (17 operasi)              | 17/17 PASS, 0 deprecation                    |
| `test_comprehensive_e2e.php` (43 check)    | 42 PASS, 1 FAIL (bug lama, lihat bawah)      |
| Residue check data uji                     | CLEAN                                        |
| Diagnostik PHP di `error_log` hari ini     | 0                                            |

## Temuan: bug lama yang bukan akibat upgrade

`PUT /api/auth/profile` mengembalikan **500**:

```
Warning: Undefined array key "password" in
  src/Modules/Shared/AuthController.php on line 157
```

Penyebab: `Middleware::authenticate()` mengembalikan array tanpa kunci
`password` (fast-path dari payload JWT), sedangkan `updateProfile()` membaca
`$currentUser['password']` tanpa `?? null`.

Dibuktikan **pre-existing** dengan menjalankan binary 8.5.10 dari backup
terhadap kode aplikasi yang sama: hasilnya juga gagal (Warning yang sama).
Jadi bukan regresi 8.5.12.

Dampak: fitur "ubah profil sendiri" (nama/email/password) tidak berfungsi.
Data `master` **tidak** berubah (email tetap `master@example.com`) karena
exception terjadi sebelum `UPDATE` dieksekusi.

Perbaikan yang disarankan (belum diterapkan — menunggu persetujuan):

```php
// AuthController::updateProfile()
$currentUser['password'] = $currentUser['password'] ?? $existingPassword;
```

## Catatan: `display_errors` masih `On`

`C:\server\php\php.ini` masih memakai `display_errors = On` dan
`error_reporting = E_ALL` (baris 481/498). Ini membuat warning PHP bocor ke
body respons (terlihat pada kasus di atas: HTML `<br />` sebelum JSON).
`deploy/php.ini.directives` sudah menyarankan `Off`, tetapi `php.ini` server
belum mengikuti. Disarankan diset `Off` + `log_errors = On`.

## Rollback

```powershell
Stop-Service Apache2.4
robocopy C:\server\_upgrade\php8510_backup C:\server\php /E /R:1 /W:1
Start-Service Apache2.4
C:\server\php\php.exe -v          # harapan: 8.5.10
Invoke-WebRequest http://localhost/ehfs/api/health -UseBasicParsing
```

Backup `C:\server\_upgrade\php8510_backup\` **jangan dihapus** sampai upgrade
dinyatakan stabil. Folder `C:\server\_upgrade\php8512\` boleh dihapus.

## Sinkronisasi dokumentasi repo

Dokumen yang masih menyebut PHP 8.3 diselaraskan ke 8.5:

| File                          | Perubahan                                              |
| ----------------------------- | ------------------------------------------------------ |
| `DEPLOY.md`                   | 3 baris: judul, tabel prasyarat, struktur direktori    |
| `backend/composer.json`       | `description` → PHP 8.5                                |
| `deploy/apache-fittowork.conf`| komentar header → PHP 8.5                              |
| `deploy/php.ini.directives`   | nama DLL sqlsrv dikoreksi ke `php_sqlsrv.dll` (5.13.x) |

`deploy/php.ini.directives` sebelumnya menunjuk `php_sqlsrv_83_ts_x64.dll` /
`php_pdo_sqlsrv_83_ts_x64.dll` yang **tidak ada** di paket driver 5.13.x —
nama itu sudah usang. Diperbaiki menjadi `php_sqlsrv.dll` /
`php_pdo_sqlsrv.dll`, sesuai isi `C:\server\php\ext` yang sebenarnya.

Catatan historis di `docs/superpowers/` yang menyebut 8.3 sengaja **tidak**
diubah karena merupakan catatan bertanggal.
