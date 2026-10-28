# Deployment: Antrean Data Kesehatan Pekerja

Tanggal: 2026-09-22
Status: **Berhasil diterapkan &amp; terverifikasi**

## Ringkasan

Fitur **Antrean Data Kesehatan Pekerja** (reset harian + import Excel ber-scope
Karyawan/Vendor) telah di-deploy ke server produksi.


| Item         | Nilai                                                                             |
| ------------ | --------------------------------------------------------------------------------- |
| Server       | `10.168.241.78` (Windows)                                                         |
| SSH user     | `deploy`                                                                          |
| Web root     | `C:\server\Apache24\htdocs\ehfs\fittowork\`                                       |
| Backend root | `C:\server\Apache24\htdocs\ehfs\fittowork\backend\`                               |
| Apache       | `C:\server\Apache24\`                                                             |
| PHP          | 8.5.10 (CLI), `php.exe`                                                           |
| Database     | MSSQL `localhost:1433`, DB `fittowork_db`                                         |
| DB user      | `fittowork_user`                                                                  |
| sqlcmd       | `C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE` |


### Peta arsitektur deploy

```
C:\server\Apache24\htdocs\ehfs\fittowork\      <- web root (frontend build output)
├── index.html                                 <- dari frontend/dist/index.html
├── assets/                                    <- dari frontend/dist/assets/
│   ├── index-<hash>.js
│   └── index-<hash>.css
├── *.png / *.svg / *.jpg / *.webp             <- aset statis publik
└── backend/                                   <- aplikasi PHP
    ├── .env                                   <- JANGAN ditimpa (konfigurasi server)
    ├── public/index.php                       <- router
    ├── src/                                   <- Core, Modules, Utils, Config
    ├── vendor/                                <- dependency composer (jangan diubah)
    ├── migrations/                            <- skrip migrasi DB
    └── deploy_backup/                         <- backup pre-deploy
```

Catatan: **tidak ada** folder `frontend/` di server — hasil build Vite (`dist/`)
di-copy langsung ke web root.

## Perubahan yang Di-deploy

### Backend


| File                                                           | Aksi                       |
| -------------------------------------------------------------- | -------------------------- |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | **baru**                   |
| `backend/src/Modules/FitToWork/KesehatanController.php`        | diubah (hook antrean)      |
| `backend/src/Modules/FitToWork/PekerjaController.php`          | diubah (cleanup antrean)   |
| `backend/src/Core/Constants.php`                               | diubah (konstanta antrean) |
| `backend/public/index.php`                                     | diubah (5 rute baru)       |
| `backend/migrations/2026-09-22_ftw_antrean_kesehatan.sql`      | **baru**                   |


### Database

- Tabel `ftw_antrean_kesehatan` (9 kolom)
- `UX_ftw_antrean_active` — filtered unique index `(pekerja_id, tanggal_antrean) WHERE status_antrean='menunggu'`
- `IX_ftw_antrean_tanggal_status`, `IX_ftw_antrean_pekerja_id`
- `FK_ftw_antrean_pekerja_id`, `FK_ftw_antrean_kesehatan_id`

### Frontend

- `index.html` + `assets/index-<hash>.js/.css` (build baru)
- Bundle lama (`index-Ba38NF1e.js`, `index-CzuA4o71.css`) dihapus

## Prosedur Deployment

### 0. Prasyarat di mesin lokal

```bash
cd /path/to/projek_1
```

Gunakan helper SSH berbasis password (tanpa `sshpass`). Helper yang dipakai:
`/tmp/opencode/sshx.py` (perintah) dan `/tmp/opencode/ssh_put2.py` (upload file
via base64 + `certutil` chunked).

### 1. Build frontend

```bash
cd frontend
npm install          # bila node_modules belum ada
npm run build        # menghasilkan frontend/dist/
```

### 2. Backup file backend yang akan ditimpa

Selalu backup sebelum menimpa:

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
mkdir $B
copy /Y "$R\backend\public\index.php"                                  "$B\index.php"
copy /Y "$R\backend\src\Core\Constants.php"                           "$B\Constants.php"
copy /Y "$R\backend\src\Modules\FitToWork\KesehatanController.php"    "$B\KesehatanController.php"
copy /Y "$R\backend\src\Modules\FitToWork\PekerjaController.php"      "$B\PekerjaController.php"
```

> Catatan: hindari variabel `%TS%` di dalam perintah `cmd` yang dikirim lewat
> SSH — ekspansi variabel tidak berjalan seperti di shell interaktif. Pakai nama
> folder literal.

### 3. Upload file backend

```
backend/public/index.php                                   -> $R\backend\public\index.php
backend/src/Core/Constants.php                             -> $R\backend\src\Core\Constants.php
backend/src/Modules/FitToWork/AntreanKesehatanController.php -> $R\backend\src\Modules\FitToWork\
backend/src/Modules/FitToWork/KesehatanController.php      -> $R\backend\src\Modules\FitToWork\
backend/src/Modules/FitToWork/PekerjaController.php        -> $R\backend\src\Modules\FitToWork\
backend/migrations/2026-09-22_ftw_antrean_kesehatan.sql    -> $R\backend\migrations\
```

Buat folder `backend\migrations` lebih dulu bila belum ada:

```powershell
if not exist "$R\backend\migrations" mkdir "$R\backend\migrations"
```

### 4. Jalankan migrasi database

```powershell
& 'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE' `
  -S localhost -U fittowork_user -P <password> -C -d fittowork_db `
  -i 'C:\server\Apache24\htdocs\ehfs\fittowork\backend\migrations\2026-09-22_ftw_antrean_kesehatan.sql'
```

Migrasi bersifat **idempoten** — aman dijalankan berulang.

### 5. Upload frontend

```
frontend/dist/index.html        -> $R\index.html
frontend/dist/assets/*.js|*.css -> $R\assets\
```

Hapus bundle lama (nama hash berubah setiap build):

```powershell
del /Q "$R\assets\index-Ba38NF1e.js" "$R\assets\index-CzuA4o71.css"
```

### 6. Verifikasi pasca-deploy

```powershell
# Health check
Invoke-WebRequest http://localhost/ehfs/fittowork/api/health -UseBasicParsing

# Endpoint baru harus 401 (butuh login), BUKAN 404/500
Invoke-WebRequest http://localhost/ehfs/fittowork/api/fittowork/antrean -UseBasicParsing

# Login + uji endpoint
$b = @{ nama_lengkap='PPKK'; password='111' } | ConvertTo-Json
$t = Invoke-RestMethod http://localhost/ehfs/fittowork/api/auth/login -Method Post -Body $b -ContentType 'application/json'
$h = @{ Authorization = 'Bearer ' + $t.access_token }
Invoke-RestMethod 'http://localhost/ehfs/fittowork/api/fittowork/antrean/scope-options' -Headers $h
Invoke-RestMethod 'http://localhost/ehfs/fittowork/api/fittowork/antrean?page=1&size=20' -Headers $h
```

## Hasil Verifikasi (2026-09-22)


| Uji                                                  | Hasil                                                            |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| Migrasi DB                                           | `Created table ftw_antrean_kesehatan` — sukses                   |
| Tabel + 5 index/FK + 9 kolom                         | Terverifikasi via `sys.indexes`/`sys.foreign_keys`/`sys.columns` |
| `GET /api/health`                                    | 200 `{"status":"ok",...}`                                        |
| Endpoint baru tanpa token                            | 401 (rute terdaftar, controller ter-autoload)                    |
| Login `PPKK`                                         | OK                                                               |
| `GET /antrean/scope-options`                         | OK — `karyawan=0`, `vendor=2` (hanya yang punya pekerja)         |
| `GET /antrean?page=1&size=20`                        | OK — `total=0`, `tanggal=2026-09-22` (default hari ini)          |
| `GET /antrean/template?scope_type=vendor&scope_id=6` | OK — 8103 byte, `Content-Type` xlsx                              |
| Frontend `index.html`                                | 200, mereferensikan bundle baru                                  |


## Rollback

Bila terjadi masalah, kembalikan file dari backup lalu restart bila perlu:

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
copy /Y "$B\index.php"                               "$R\backend\public\index.php"
copy /Y "$B\Constants.php"                           "$R\backend\src\Core\Constants.php"
copy /Y "$B\KesehatanController.php"                 "$R\backend\src\Modules\FitToWork\KesehatanController.php"
copy /Y "$B\PekerjaController.php"                   "$R\backend\src\Modules\FitToWork\PekerjaController.php"
```

Untuk tabel antrean, migrasi bersifat additive (tabel baru) sehingga **tidak
mengganggu** fitur lama. Bila perlu dibersihkan:

```sql
DROP TABLE dbo.ftw_antrean_kesehatan;
```

## Catatan Operasional

- **Tanpa cron**: reset harian murni berbasis kolom `tanggal_antrean`; tampilan
"hari ini" = `WHERE tanggal_antrean = CAST(today AS date)`.
- **Opcache**: perubahan PHP langsung terbaca tanpa restart Apache (terverifikasi
oleh respons endpoint baru). Bila ragu, restart `Apache24` via
`C:\server\Apache24\bin\httpd.exe -k restart`.
- **Kredensial**: password DB dan JWT ada di `backend/.env` (gitignored). Jangan
menimpa `.env` saat deploy — file ini berbeda dari repo lokal.
- **Akun seed**: `PPKK`/`111`, `EHFS`/`ehfs` berfungsi; akun `master` di server
ini menggunakan password berbeda dari dump contoh.

## Revisi 2026-09-22 (post-deploy): Area Kerja dihapus + fix fgetcsv

Revisi diterapkan langsung ke server setelah deploy awal.

### Perubahan


| Item                    | Sebelum                                       | Sesudah                                |
| ----------------------- | --------------------------------------------- | -------------------------------------- |
| Kunci pencocokan import | Nama + **Area Kerja** + scope                 | Nama + scope                           |
| Kolom template          | Nama Pekerja, **Area Kerja**, Tanggal Rencana | Nama Pekerja, Tanggal Rencana          |
| `fgetcsv()`             | tanpa `$escape` (deprecated di PHP 8.5)       | `fgetcsv($h, 4096, $delim, '"', '\\')` |


Perilaku duplikat tidak berubah: bila satu nama cocok &gt;1 pekerja, **semua**
dimasukkan antrean dengan warning.

`SimpleXlsx.php` pada server sebelumnya memicu deprecation PHP 8.5 yang outputnya
tercetak **sebelum** JSON, sehingga respons import CSV gagal di-parse frontend.
Diperbaiki dengan meneruskan parameter `$escape` eksplisit.

### File yang di-deploy ulang


| File                                                           | Backup                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | `deploy_backup\20260922_predeploy\AntreanKesehatanController.php.pre_arearemove` |
| `backend/src/Utils/SimpleXlsx.php`                             | `deploy_backup\20260922_predeploy\SimpleXlsx.php.pre_fgetcsv`                    |


### Verifikasi revisi


| Uji                                                    | Hasil                                                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Header template (inspeksi `sheet1.xml` via ZipArchive) | `Nama Pekerja`, `Tanggal Rencana` — **tanpa** Area Kerja                                     |
| `Area Kerja` di template                               | tidak ditemukan (OK)                                                                         |
| Defined name dropdown                                  | `Daftar_A => 'Daftar'!$A$1:$A$5` (Nama Pekerja)                                              |
| Import CSV (nama tidak dikenal, non-destruktif)        | `{"success":true,"queued":0,"errors":["...pekerja tidak ditemukan untuk Vendor terpilih."]}` |
| Output deprecation PHP                                 | hilang — JSON bersih                                                                         |
| File deployed                                          | `AntreanKesehatanController.php` 22.146 byte; `SimpleXlsx.php` 28.418 byte                   |


Catatan: pengujian import memakai nama fiktif agar **tidak** menambah baris
antrean pada data produksi nyata.

### Rollback revisi

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
copy /Y "$B\AntreanKesehatanController.php.pre_arearemove" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\SimpleXlsx.php.pre_fgetcsv"                     "$R\backend\src\Utils\SimpleXlsx.php"
```

## Revisi 2026-09-22 (lanjutan): nama file template

Nama file unduhan template antrean diubah dari `template_import_antrean.xlsx`
menjadi **`[nama_scope]_[YYYY-MM-DD].xlsx`**.

- Scope Vendor → `nama_vendor` (contoh: `ISS Indonesia_2026-09-23.xlsx`).
- Scope Karyawan → `tipe_karyawan` (contoh: `Process & Production_2026-09-23.xlsx`).
- Tanggal = tanggal unduh (hari ini), format `Y-m-d`.
- Nama di-sanitasi dari karakter ilegal Windows (`\ / : * ? " < > |` + kontrol);
bila kosong → `Antrean`.
- Header mengirim `filename="..."` (ASCII) dan `filename*=UTF-8''...` (lengkap);
frontend membaca `Content-Disposition` alih-alih hardcode.

### File yang di-deploy ulang


| File                                                           | Backup                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | `deploy_backup\20260922_predeploy\AntreanKesehatanController.php.pre_filename` |
| `frontend/dist/assets/index-DpYb0g7x.js` → `assets/`           | bundle lama `index-oPqehNL8.js` dihapus                                        |
| `frontend/dist/index.html`                                     | (referensi bundle diperbarui)                                                  |


### Verifikasi revisi


| Uji                                  | Hasil                                                         |
| ------------------------------------ | ------------------------------------------------------------- |
| Vendor `ISS Indonesia`               | `filename="ISS Indonesia_2026-09-23.xlsx"` ✓                  |
| Vendor `ZTE - XL SMART`              | `filename="ZTE - XL SMART_2026-09-23.xlsx"` ✓                 |
| Sanitasi karakter ilegal (unit test) | 7/7 PASS — `PT A/B "C": D*E?F<G>H|I` → `PT A B C D E F G H I` |
| `&` dipertahankan                    | `Process & Production` → `Process & Production` ✓             |
| Nama kosong                          | → `Antrean` ✓                                                 |
| `index.html`                         | mereferensikan `index-DpYb0g7x.js` ✓                          |
| Aset lama dihapus                    | hanya `index-Bb2dEwiG.css` + `index-DpYb0g7x.js` tersisa ✓    |


### Rollback revisi

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
copy /Y "$B\AntreanKesehatanController.php.pre_filename" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
# lalu pulihkan bundle frontend sebelumnya (index-oPqehNL8.js + index.html)
```

## Revisi 2026-09-22 (lanjutan 2): nama file template Import Pekerja

Nama file unduhan template **Import Pekerja** diubah dari
`template_import_pekerja.xlsx` menjadi **`Template_Import_Pekerja_[YYYY-MM-DD].xlsx`**
(tanggal = hari unduh).

- Frontend membaca `Content-Disposition` dari server (tidak hardcode lagi).

### File yang di-deploy ulang


| File                                                  | Backup                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------- |
| `backend/src/Modules/FitToWork/PekerjaController.php` | `deploy_backup\20260922_predeploy\PekerjaController.php.pre_tplname` |
| `frontend/dist/assets/index-BaXuhMQS.js` → `assets/`  | bundle lama `index-DpYb0g7x.js` dihapus                              |
| `frontend/dist/index.html`                            | (referensi bundle diperbarui)                                        |


### Verifikasi revisi


| Uji                        | Hasil                                                               |
| -------------------------- | ------------------------------------------------------------------- |
| `GET /pekerja/template`    | `filename="Template_Import_Pekerja_2026-09-23.xlsx"`, 14.566 byte ✓ |
| Header template (10 kolom) | Nama Pekerja … Nama Safety — utuh ✓                                 |
| Dropdown data validation   | 5 buah — utuh ✓                                                     |
| `index.html`               | mereferensikan `index-BaXuhMQS.js` ✓                                |
| Aset lama dihapus          | hanya `index-Bb2dEwiG.css` + `index-BaXuhMQS.js` tersisa ✓          |


### Rollback revisi

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
copy /Y "$B\PekerjaController.php.pre_tplname" "$R\backend\src\Modules\FitToWork\PekerjaController.php"
# lalu pulihkan bundle frontend sebelumnya (index-DpYb0g7x.js + index.html)
```

## Revisi 2026-09-22 (lanjutan 3): filter tanggal pada export Rekap

Export **Rekap Kondisi Pekerja** kini mengikuti **tanggal sidebar yang aktif**.
Bila pengguna memilih tanggal tertentu (bukan "All"), tanggal itu ikut menjadi
filter export.

- Semantik tanggal sama dengan `listRekap`: pakai tanggal pemeriksaan bila ada,
jika belum diperiksa pakai tanggal input pekerja.
- Perubahan hanya di `exportRekap` (membaca `tanggal_dari`/`tanggal_sampai`) dan
`RekapPage.handleExport` (konversi label tanggal sidebar → `YYYY-MM-DD`).
- Tidak ada UI baru; filter memakai pilihan tanggal sidebar yang sudah ada.

### File yang di-deploy ulang


| File                                                 | Backup                                                                |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `backend/src/Modules/FitToWork/RekapController.php`  | `deploy_backup\20260922_predeploy\RekapController.php.pre_exportdate` |
| `frontend/dist/assets/index-CQCuBrkf.js` → `assets/` | bundle lama `index-BaXuhMQS.js` dihapus                               |
| `frontend/dist/index.html`                           | (referensi bundle diperbarui)                                         |


### Verifikasi revisi

Sebaran tanggal di DB: `2026-09-16`=4, `2026-09-17`=1, `2026-09-22`=1 (total 6).


| Uji export                                  | Baris data | Sesuai DB |
| ------------------------------------------- | ---------- | --------- |
| Tanpa filter                                | 6          | ✓         |
| `tanggal=2026-09-16`                        | 4          | ✓         |
| `tanggal=2026-09-17`                        | 1          | ✓         |
| `tanggal=2026-09-22`                        | 1          | ✓         |
| `tanggal=2026-09-23` (tidak ada data)       | 0          | ✓         |
| `tanggal=1990-01-01` (di luar rentang)      | 0          | ✓         |
| `tanggal=2026-09-16` + `status_kondisi=FIT` | 1 (dari 4) | ✓         |


Konversi label tanggal sidebar (`RekapPage`) diuji terpisah: 7/7 kasus PASS
(termasuk `All`, `Belum Diperiksa`, dan input tidak valid → `null`).

### Rollback revisi

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
copy /Y "$B\RekapController.php.pre_exportdate" "$R\backend\src\Modules\FitToWork\RekapController.php"
# lalu pulihkan bundle frontend sebelumnya (index-BaXuhMQS.js + index.html)
```

## Revisi 2026-09-22 (lanjutan 4): nama file export Rekap

Nama file unduhan export Rekap diubah dari `rekap_kondisi_pekerja.xlsx` menjadi
**`Rekap_Kondisi_Pekerja_[YYYY-MM-DD_HHMM].xlsx`** (tanggal &amp; jam export).

- Contoh: `Rekap_Kondisi_Pekerja_2026-09-23_1003.xlsx`.
- Frontend membaca `Content-Disposition` dari server (tidak hardcode lagi).

### File yang di-deploy ulang


| File                                                 | Backup                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| `backend/src/Modules/FitToWork/RekapController.php`  | `deploy_backup\20260922_predeploy\RekapController.php.pre_expname` |
| `frontend/dist/assets/index-D56RsmNX.js` → `assets/` | bundle lama `index-CQCuBrkf.js` dihapus                            |
| `frontend/dist/index.html`                           | (referensi bundle diperbarui)                                      |


### Verifikasi revisi


| Uji                             | Hasil                                                      |
| ------------------------------- | ---------------------------------------------------------- |
| `GET /rekap/export`             | `filename="Rekap_Kondisi_Pekerja_2026-09-23_1003.xlsx"` ✓  |
| Isi export tanpa filter         | 6 baris, file xlsx valid ✓                                 |
| Isi export `tanggal=2026-09-16` | 4 baris (sesuai DB) ✓                                      |
| `index.html`                    | mereferensikan `index-D56RsmNX.js` ✓                       |
| Aset lama dihapus               | hanya `index-Bb2dEwiG.css` + `index-D56RsmNX.js` tersisa ✓ |


### Rollback revisi

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260922_predeploy"
copy /Y "$B\RekapController.php.pre_expname" "$R\backend\src\Modules\FitToWork\RekapController.php"
# lalu pulihkan bundle frontend sebelumnya (index-CQCuBrkf.js + index.html)
```

## Deploy dev8 — 2026-09-25 (unify design system + antrean manual)

Deploy branch **dev5 → dev8** (commit `d854db0`). Server sebelumnya menjalankan
dev5 (bundle `index-D56RsmNX.js` / `Bb2dEwiG.css`).

### Perubahan yang di-deploy


| Area     | Perubahan                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Frontend | Design system terpadu: header layout, stat cards, action buttons, pagination di seluruh halaman       |
| Backend  | `AntreanKesehatanController::createAntrean` (**baru**) — tambah pekerja manual ke antrean             |
| Backend  | `AntreanKesehatanController::resetAntrean` (**baru**) — batalkan semua antrean `menunggu` per tanggal |
| Backend  | `public/index.php` — rute `POST /api/fittowork/antrean` &amp; `DELETE /api/fittowork/antrean/reset`   |
| Backend  | `Core/Middleware.php` — token juga diterima via query `?token=` (fallback header Bearer)              |


> **Tanpa migrasi DB.** Skema `ftw_antrean_kesehatan` (9 kolom) sudah ada sejak
> deploy 2026-09-22; endpoint dev8 hanya memakai kolom yang sudah ada.

### File yang di-deploy ulang


| File                                                                                  | Ukuran (dev8)         |
| ------------------------------------------------------------------------------------- | --------------------- |
| `backend/public/index.php`                                                            | 9.649 byte            |
| `backend/src/Core/Middleware.php`                                                     | 4.883 byte            |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php`                        | 27.196 byte           |
| `frontend/dist/index.html` + `assets/index-BvGEaZpN.js` + `assets/index-CphYzDrB.css` | 418.493 / 89.439 byte |


Bundle lama (`index-Bb2dEwiG.css`, `index-D56RsmNX.js`) dihapus. `.env` server
**tidak** disentimpa.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20260925_predeploy\`:


| Backup                                                        | Isi                                    |
| ------------------------------------------------------------- | -------------------------------------- |
| `index.php` (9.374)                                           | `backend\public\index.php` dev5        |
| `Middleware.php` (4.712)                                      | `backend\src\Core\Middleware.php` dev5 |
| `AntreanKesehatanController.php` (24.057)                     | dev5                                   |
| `index.html.frontend` + `assets\` (Bb2dEwiG.css, D56RsmNX.js) | frontend dev5                          |


```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260925_predeploy"
copy /Y "$B\index.php"                            "$R\backend\public\index.php"
copy /Y "$B\Middleware.php"                       "$R\backend\src\Core\Middleware.php"
copy /Y "$B\AntreanKesehatanController.php"       "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\index.html.frontend"                  "$R\index.html"
copy /Y "$B\assets\*"                             "$R\assets\"
```

### Hasil verifikasi (2026-09-25)


| Uji                                                                  | Hasil                                              |
| -------------------------------------------------------------------- | -------------------------------------------------- |
| `GET /` , `/login`, `/ftw/pekerja` (SPA deep link)                   | 200                                                |
| Aset statis (logo, ikon menu, `icons.svg`)                           | 200                                                |
| Aset tidak ada (`/assets/nope.js`)                                   | 404 (bukan HTML)                                   |
| `GET /api/health`                                                    | 200 `{"status":"ok"}`                              |
| Endpoint antrean tanpa token (GET/POST/`DELETE /reset`)              | 401 — rute terdaftar &amp; controller ter-autoload |
| Login `PPKK`                                                         | OK, `access_token` 280 char                        |
| Token via query `?token=` (perubahan Middleware dev8)                | 200                                                |
| Token query invalid                                                  | 401                                                |
| `DELETE /api/fittowork/antrean/reset` (endpoint baru)                | 200 — `affected=0` (tanggal 2026-09-25)            |
| `POST /api/fittowork/antrean` `pekerja_id=999999999` (endpoint baru) | 404 — tanpa baris tersisip                         |
| `index.html` referensi bundle                                        | `index-BvGEaZpN.js` + `index-CphYzDrB.css`         |
| Baris `ftw_antrean_kesehatan` sebelum/sesudah                        | 5 → 5 (data produksi tidak terpolusi)              |
| `logs/error_log` &amp; Apache `error.log`                            | tidak ada warning/error                            |


Catatan: tanpa restart Apache — opcache membaca perubahan PHP (terverifikasi
oleh respons endpoint baru). Bila browser masih memuat bundle lama, hard refresh
(Ctrl+F5).

## Deploy dev8 lanjutan — 2026-09-25 (antrean asal + role master)

Deploy 4 commit di atas `d854db0`: `04a488e`, `284678e`, `24aa994`, `42e1993`.
Server sebelumnya menjalankan deploy dev8 pertama (bundle `index-BvGEaZpN.js`).

### Perubahan yang di-deploy


| Area     | Perubahan                                                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `AntreanKesehatanController::listAntrean` — search mencakup `nama_vendor`, `tipe_karyawan`, `nama_asal`, `area_kerja`; JOIN `ftw_asal`/`ftw_karyawan`/`ftw_vendor`  |
| Frontend | Kolom "Asal" menampilkan nama vendor/departemen spesifik + sub-baris asal; modal tambah antrean pakai daftar pilih kustom + auto-select bila hasil filter 1 pekerja |
| Frontend | `KelolaPenggunaPage` — pertahankan role user saat edit (dukung array `roles`, `superadmin`)                                                                         |
| DB       | Migrasi baru `2026-09-23_restore_master_superadmin.sql`; migrasi `2026-09-22` ikut menambah blok pulih role master                                                  |


> Tidak ada perubahan tabel. Semua kolom/tabel JOIN (`ftw_asal`, `ftw_karyawan`,
> `ftw_vendor`) sudah ada di server.

### File yang di-deploy ulang


| File                                                           | Ukuran                                       |
| -------------------------------------------------------------- | -------------------------------------------- |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | 27.648 byte                                  |
| `backend/migrations/2026-09-22_ftw_antrean_kesehatan.sql`      | 4.313 byte                                   |
| `backend/migrations/2026-09-23_restore_master_superadmin.sql`  | 5.429 byte                                   |
| `frontend/dist/index.html` + `assets/index-C0T-_8Rk.js`        | 420.927 byte                                 |
| `assets/index-CphYzDrB.css`                                    | 89.439 byte (tidak berubah, di-upload ulang) |


Bundle lama (`index-BvGEaZpN.js`) dihapus. `.env` server tidak disentuh.

### Migrasi DB dijalankan

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$SQL = "C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE"
& $SQL -S localhost -U fittowork_user -P <password> -C -d fittowork_db -i "$R\backend\migrations\2026-09-23_restore_master_superadmin.sql" -b
& $SQL -S localhost -U fittowork_user -P <password> -C -d fittowork_db -i "$R\backend\migrations\2026-09-22_ftw_antrean_kesehatan.sql" -b
```

Keduanya idempoten, exit code 0. Hasil: akun `master` (user\_id=1) → aktif +
role `superadmin`; total superadmin = 1; tabel `ftw_antrean_kesehatan` tetap 9 kolom.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20260925_2_predeploy\`: `AntreanKesehatanController.php`
(27.196), `2026-09-22_ftw_antrean_kesehatan.sql` (3.799), `index.html.frontend`,
`assets\index-BvGEaZpN.js`, `assets\index-CphYzDrB.css`.

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20260925_2_predeploy"
copy /Y "$B\AntreanKesehatanController.php" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\2026-09-22_ftw_antrean_kesehatan.sql" "$R\backend\migrations\"
copy /Y "$B\index.html.frontend" "$R\index.html"
copy /Y "$B\assets\index-BvGEaZpN.js" "$R\assets\"
# migrasi role bersifat perbaikan data; tidak perlu di-rollback (master sudah superadmin)
```

### Hasil verifikasi (2026-09-25)


| Uji                             | Hasil                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `/`, `/login`, `/api/health`    | 200                                                                                      |
| Login `PPKK`                    | OK                                                                                       |
| Search `ISS` @2026-09-22        | `total=3` (match via JOIN vendor)                                                        |
| Search `Process` / `ZZZNOMATCH` | 0 (benar)                                                                                |
| Payload list memuat field baru  | `nama_vendor`, `tipe_karyawan`, `nama_asal`, `asal_nama`, `vendor_nama`, `karyawan_tipe` |
| Login `master` password salah   | 401 (bukan 500)                                                                          |
| Migrasi 2026-09-23              | exit 0, master → superadmin, 1 superadmin                                                |
| Migrasi 2026-09-22 (idempoten)  | exit 0, tabel 9 kolom utuh                                                               |
| `index.html` referensi bundle   | `index-C0T-_8Rk.js`, HTTP 200 (420.927 byte)                                             |
| Apache error log                | hanya notice startup rutin, tanpa PHP error                                              |
| Data produksi                   | tidak terpolusi (0 baris probe deploy)                                                   |


## Deploy dev8 — 2026-10-06 (tanggal lahir + auto umur + input manual Excel)

Deploy commit `dadb6b0` (satu commit di atas `cb74616` yang sedang berjalan di
server). Server sebelumnya menjalankan bundle `index-BmwWDzCk.js` (deploy
2026-10-05, tanpa catatan backup).

### Perubahan yang di-deploy


| Area     | Perubahan                                                                                                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DB       | Kolom baru `ftw_pekerja.tanggal_lahir` (`date NULL`) — **wajib migrasi**                                                                                                                                                                                                          |
| Backend  | `PekerjaController::normalizeDate()` — normalisasi tanggal (serial Excel, `Y-m-d`, `d/m/Y`, dll.) + auto-hitung umur saat `umur` kosong                                                                                                                                           |
| Backend  | `PekerjaController` — `tanggal_lahir` ikut di list/create/update/import; template import jadi 5 kolom (`Nama Pekerja, Umur, Tanggal Lahir, Nama Vendor|Tipe Karyawan, Nama Safety`); vendor/karyawan/jenis pekerjaan tak dikenal di-*auto-create*; `resolveAsalIds` jadi `public` |
| Backend  | `AntreanKesehatanController` — template antrean 6 kolom (`Nama, Tanggal, Nama Pekerjaan, Deskripsi Pekerjaan, Area Kerja, Nama Safety`); pekerja tak ada di scope di-*auto-create*; update pekerjaan/area/safety pekerja yang sudah ada; normalisasi tanggal diperluas            |
| Backend  | `SimpleXlsx` — `createImportTemplate(Binary)` terima `$sheetTitle`; lebar kolom otomatis dari panjang header; dropdown `showErrorMessage="0"` agar boleh ketik manual                                                                                                             |
| Frontend | Form &amp; detail pekerja menampilkan `Tanggal Lahir`; auto-hitung `umur` dari input tanggal; Nama Safety jadi `datalist` (pilih/ketik manual); teks bantuan template diperbarui                                                                                                  |


### File yang di-deploy


| File                                                                    | Ukuran                 | MD5                                     |
| ----------------------------------------------------------------------- | ---------------------- | --------------------------------------- |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php`          | 33.746                 | `6A6B1FAB5650F345919724B3A6BBFB86`      |
| `backend/src/Modules/FitToWork/PekerjaController.php`                   | 32.859                 | `9506F946EE0856E2746D1CC970264AE1`      |
| `backend/src/Utils/SimpleXlsx.php`                                      | 47.011                 | `1C418F379EE9A7755A4E878DBE2691EC`      |
| `backend/migrations/2026-10-06_ftw_pekerja_tanggal_lahir.sql`           | 906                    | `E01862AEDE74E2B9E5BD001B2BBB929F`      |
| `index.html` + `assets/index-BtliUIpR.js` + `assets/index-jtkS5BQ0.css` | 557 / 424.934 / 89.498 | `2EB7EE0C…` / `3E10D0F1…` / `ECC11121…` |


Bundle lama `assets/index-BmwWDzCk.js` dihapus. `.env` server **tidak** disentuh
(`env_lastwrite` tetap 2026-09-21).

### Migrasi DB

`backend/migrations/2026-10-06_ftw_pekerja_tanggal_lahir.sql` (idempoten —
`IF COL_LENGTH(...) IS NULL ALTER TABLE`), dijalankan via `sqlcmd` sebagai
`fittowork_user`:

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
& 'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE' `
  -S localhost -U fittowork_user -P <password> -C -d fittowork_db `
  -i "$R\backend\migrations\2026-10-06_ftw_pekerja_tanggal_lahir.sql" -b
```

Hasil: `OK: kolom ftw_pekerja.tanggal_lahir ditambahkan.` exit 0; verifikasi
`COL_LENGTH` → `PRESENT`.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261006_predeploy\`:


| Backup                                                                                                    | Isi                 |
| --------------------------------------------------------------------------------------------------------- | ------------------- |
| `AntreanKesehatanController.php` (27.648)                                                                 | versi `cb74616`     |
| `PekerjaController.php` (29.693)                                                                          | versi `cb74616`     |
| `SimpleXlsx.php` (46.599)                                                                                 | versi `cb74616`     |
| `index.html.frontend` (557) + `assets\index-BmwWDzCk.js` (424.157) + `assets\index-jtkS5BQ0.css` (89.498) | frontend sebelumnya |


```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261006_predeploy"
copy /Y "$B\AntreanKesehatanController.php" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\PekerjaController.php"          "$R\backend\src\Modules\FitToWork\PekerjaController.php"
copy /Y "$B\SimpleXlsx.php"                 "$R\backend\src\Utils\SimpleXlsx.php"
copy /Y "$B\index.html.frontend"            "$R\index.html"
copy /Y "$B\assets\index-BmwWDzCk.js"       "$R\assets\"
# Hapus bundle baru index-BtliUIpR.js
```

Kolom `tanggal_lahir` bersifat *additive* (`NULL`) sehingga **tidak** perlu
di-rollback; kode lama mengabaikannya. Bila tetap ingin dibersihkan:

```sql
ALTER TABLE dbo.ftw_pekerja DROP COLUMN tanggal_lahir;
```

### Hasil verifikasi (2026-10-06)


| Uji                                                             | Hasil                                                                                                                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /`, `/login`, `/ftw/pekerja`                               | 200                                                                                                                                                       |
| Aset statis (logo, `icons.svg`)                                 | 200                                                                                                                                                       |
| Aset tidak ada (`/assets/nope.js`)                              | 404 (bukan HTML)                                                                                                                                          |
| `GET /api/health`, `/api/docs`                                  | 200                                                                                                                                                       |
| `index.html` referensi bundle                                   | `index-BtliUIpR.js` + `index-jtkS5BQ0.css` ✓                                                                                                              |
| Login `PPKK`                                                    | OK, `access_token` 280 char                                                                                                                               |
| Payload list pekerja                                            | memuat field `tanggal_lahir` ✓                                                                                                                            |
| Template Pekerja Vendor/Karyawan                                | sheet `Template Vendor` / `Template Karyawan`, header `Nama Pekerja | Umur | Tanggal Lahir | Nama Vendor|Tipe Karyawan | Nama Safety …`, 2 dataValidation |
| Template Antrean Vendor/Karyawan                                | sheet `Template Antrean`, 6 header, 4 dataValidation                                                                                                      |
| `POST /pekerja` dengan `tanggal_lahir=2000-05-15` (umur kosong) | `umur=26` otomatis ✓ (probe dihapus)                                                                                                                      |
| `PUT /pekerja` `tanggal_lahir=1990-12-01`                       | `umur=35` otomatis ✓ (probe dihapus)                                                                                                                      |
| `POST /pekerja/import` CSV header baru                          | `imported:1`, `tanggal_lahir=1995-03-20`, `umur=31`, vendor `ISS Indonesia` ✓ (probe dihapus)                                                             |
| Data produksi sebelum/sesudah                                   | `ftw_pekerja` 10 → 10, `ftw_antrean_kesehatan` 8 → 8; 0 baris probe                                                                                       |
| Apache `error_log`                                              | hanya notice startup rutin, tanpa PHP error                                                                                                               |


Tanpa restart Apache — opcache membaca perubahan PHP. Bila browser masih memuat
bundle lama, hard refresh (Ctrl+F5).

## Deploy dev8 — 2026-10-06 #2 (split kolom safety + area kerja dropdown)

Deploy commit `7fe304f` (satu commit di atas `dadb6b0` yang baru di-deploy).
Server sebelumnya menjalankan bundle `index-BtliUIpR.js`.

### Perubahan yang di-deploy


| Area     | Perubahan                                                                                                                                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DB       | Kolom baru `ftw_pekerja.nama_safety_vendor` (`nvarchar(150) NULL`) — **wajib migrasi**                                                                                                                                                                        |
| Backend  | `LookupController::getAreaKerja()` (**baru**) + rute `GET /api/fittowork/lookup/area`; `getAllLookups` menambah `area_kerja`                                                                                                                                  |
| Backend  | `PekerjaController` — `nama_safety_vendor` ikut list/create/update/import; template import jadi 8 kolom (vendor) / 7 kolom (karyawan) dengan `Nama Safety (EHFS)` + `Nama Safety Vendor`; `jenis pekerjaan` dihapus dari mapping; template lama tetap toleran |
| Backend  | `AntreanKesehatanController` — template antrean 7 kolom (`Nama Safety (EHFS)` + `Nama Safety Vendor`); dropdown `Nama Pekerjaan` dihapus; `nama_safety`/`nama_safety_vendor` ikut payload list + auto-create/update pekerja                                   |
| Backend  | `RekapController` — `nama_safety` + `nama_safety_vendor` ikut payload list &amp; export                                                                                                                                                                       |
| Frontend | `DataPekerjaPage` — kolom `SAFETY (EHFS)` + `SAFETY VENDOR`; form: Nama Pekerjaan (teks), Area Kerja (dropdown), Nama Safety EHFS (dropdown), Nama Safety Vendor (teks); `jenis pekerjaan`/`deskripsi` dihapus dari form                                      |
| Frontend | `DataKesehatanPage` — kolom `JENIS PEKERJAAN` → `NAMA PEKERJAAN`; `RekapPage` detail menampilkan Safety EHFS + Safety Vendor; `api.js` + `getAreaKerja()`                                                                                                     |


> `DataKesehatanPage` memakai `listPekerja` (bukan `/kesehatan`), sehingga field
> `nama_pekerjaan` tersedia di payload — tidak ada gap data.

### File yang di-deploy


| File                                                                    | Ukuran                 | MD5                                     |
| ----------------------------------------------------------------------- | ---------------------- | --------------------------------------- |
| `backend/public/index.php`                                              | 9.911                  | `C20827594E7CD2100431B7F859FF7292`      |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php`          | 34.294                 | `BB8452FCDD2DD792265729CFB9AD91F3`      |
| `backend/src/Modules/FitToWork/LookupController.php`                    | 8.364                  | `5E44135A04325B546808D014B1F14D0A`      |
| `backend/src/Modules/FitToWork/PekerjaController.php`                   | 33.829                 | `494C43637F0D3FBAD40D35F50C2A3F41`      |
| `backend/src/Modules/FitToWork/RekapController.php`                     | 21.353                 | `C27AE609259343FD664CA7270925A538`      |
| `backend/migrations/2026-10-06_split_safety_columns.sql`                | 669                    | `62AC4EE3FEA4FA7506877993F3B498B1`      |
| `index.html` + `assets/index-m4QHHsDp.js` + `assets/index-jtkS5BQ0.css` | 557 / 425.266 / 89.498 | `3512B972…` / `C8E3212F…` / `ECC11121…` |


Bundle lama `assets/index-BtliUIpR.js` dihapus. `.env` server tidak disentuh.

### Migrasi DB

`backend/migrations/2026-10-06_split_safety_columns.sql` (idempoten), dijalankan
via `sqlcmd` sebagai `fittowork_user`. Hasil: `Added nama_safety_vendor column to ftw_pekerja`, exit 0; re-run → `Column nama_safety_vendor already exists`, exit 0.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261006_2_predeploy\`: `index.php` (9.785),
`AntreanKesehatanController.php` (33.746), `LookupController.php` (7.040),
`PekerjaController.php` (32.859), `RekapController.php` (21.145),
`index.html.frontend`, `assets\index-BtliUIpR.js` (424.934),
`assets\index-jtkS5BQ0.css` (89.498).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261006_2_predeploy"
copy /Y "$B\index.php"                         "$R\backend\public\index.php"
copy /Y "$B\AntreanKesehatanController.php"    "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\LookupController.php"              "$R\backend\src\Modules\FitToWork\LookupController.php"
copy /Y "$B\PekerjaController.php"             "$R\backend\src\Modules\FitToWork\PekerjaController.php"
copy /Y "$B\RekapController.php"               "$R\backend\src\Modules\FitToWork\RekapController.php"
copy /Y "$B\index.html.frontend"               "$R\index.html"
copy /Y "$B\assets\index-BtliUIpR.js"          "$R\assets\"
# Hapus bundle baru index-m4QHHsDp.js
```

Kolom `nama_safety_vendor` bersifat *additive* (`NULL`) sehingga **tidak** perlu
di-rollback. Bila perlu dibersihkan: `ALTER TABLE dbo.ftw_pekerja DROP COLUMN nama_safety_vendor;`

### Hasil verifikasi (2026-10-06)


| Uji                                                           | Hasil                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET /`, `/login`, `/ftw/pekerja`, `/api/health`, `/api/docs` | 200                                                                                              |
| Aset baru 200; aset tidak ada → 404 (bukan HTML)              | ✓                                                                                                |
| `index.html` referensi bundle                                 | `index-m4QHHsDp.js` + `index-jtkS5BQ0.css` ✓                                                     |
| `GET /lookup/area` (rute baru)                                | 200, 16 opsi                                                                                     |
| `GET /lookup/all` memuat `area_kerja`                         | ✓ (16 opsi)                                                                                      |
| Payload pekerja                                               | memuat `nama_safety_vendor` ✓                                                                    |
| Template Pekerja Vendor                                       | 8 header termasuk `Nama Safety (EHFS) | Nama Safety Vendor`, sheet `Template Vendor`, 3 dropdown |
| Template Pekerja Karyawan                                     | 7 header, sheet `Template Karyawan`, 3 dropdown                                                  |
| Template Antrean                                              | 7 header (`Nama Safety (EHFS) | Nama Safety Vendor`), sheet `Template Antrean`, 3 dropdown       |
| `POST /pekerja` + `PUT` `nama_safety_vendor`                  | tersimpan &amp; ter-update ✓ (probe dihapus)                                                     |
| `GET /rekap`                                                  | payload + baris memuat `nama_safety` &amp; `nama_safety_vendor` ✓                                |
| `POST /pekerja/import` CSV 8 kolom                            | `imported:1`, pekerjaan/area/safety/safety\_vendor terisi ✓ (probe dihapus)                      |
| Data produksi                                                 | 0 baris probe; `ftw_pekerja` naik karena **penggunaan nyata** (bukan probe)                      |
| Apache `error_log`                                            | hanya notice startup rutin, tanpa PHP error                                                      |


## Deploy dev8 — 2026-10-06 #3 (restore jenis pekerjaan + free text)

Deploy commit `c5801dd` (di atas `7fe304f`). Server sebelumnya menjalankan bundle
`index-m4QHHsDp.js`.

### Perubahan yang di-deploy


| Area     | Perubahan                                                                                                                                                                                                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend  | `PekerjaController` — `createPekerja`/`updatePekerja` mengembalikan baris lengkap hasil JOIN (`jenis_pekerjaan`, `asal_nama`, `tipe_karyawan`, `vendor_nama`); template import Pekerja jadi 10 kolom (vendor) / 9 kolom (karyawan) dengan dropdown `Jenis Pekerjaan` (Lembur/Ketinggian/Ruang Terbatas) + `Nama Safety (EHFS)`; `Nama Pekerjaan`/`Area Kerja`/`Deskripsi` teks bebas |
| Backend  | `AntreanKesehatanController` — template antrean 8 kolom; dropdown `Nama Pekerja`, `Jenis Pekerjaan` (3 opsi), `Nama Safety (EHFS)`; import me-resolve `jenis_pekerjaan` → `pekerjaan_id` (exact + substring), ikut auto-create/update pekerja                                                                                                                                        |
| Backend  | `RekapController` — JOIN `ftw_pekerjaan`, tambah `jenis_pekerjaan` di list &amp; export; export Rekap 21 kolom (Jenis Pekerjaan, Safety EHFS, Safety Vendor)                                                                                                                                                                                                                         |
| Frontend | `DataPekerjaPage` — dropdown `JENIS PEKERJAAN` (3 opsi, fallback lokal), `NAMA PEKERJAAN` &amp; `AREA KERJA` jadi teks bebas, kolom &amp; detail menampilkan Jenis Pekerjaan                                                                                                                                                                                                         |
| Frontend | `DataKesehatanPage` — kolom `JENIS PEKERJAAN`; `RekapPage` detail menampilkan Jenis Pekerjaan                                                                                                                                                                                                                                                                                        |


> **Tanpa migrasi DB.** Tabel master `ftw_pekerjaan` sudah berisi tepat 3 baris
> (`Ketinggian`, `Ruang Terbatas`, `Lembur`); kolom `ftw_pekerja.pekerjaan_id`
> sudah ada. Tidak ada file `.sql` di commit ini.

### File yang di-deploy


| File                                                                    | Ukuran                 | MD5                                     |
| ----------------------------------------------------------------------- | ---------------------- | --------------------------------------- |
| `backend/src/Modules/FitToWork/PekerjaController.php`                   | 35.176                 | `1B9C62F50598E8FEEDF909D716252485`      |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php`          | 35.692                 | `F0488836760D553BFF2DD5346E716625`      |
| `backend/src/Modules/FitToWork/RekapController.php`                     | 22.024                 | `4797D752412BC4875BC21802474CFB8A`      |
| `index.html` + `assets/index-M11aAu7d.js` + `assets/index-jtkS5BQ0.css` | 557 / 426.983 / 89.498 | `4BF959BE…` / `AB6CDA66…` / `ECC11121…` |


Bundle lama `assets/index-m4QHHsDp.js` dihapus. `.env` server tidak disentuh.
`backend/test_all_apis.php` diubah di commit ini tetapi tidak di-deploy (bukan
bagian aplikasi; tidak web-exposed).

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261006_3_predeploy\`: `PekerjaController.php`
(33.829), `AntreanKesehatanController.php` (34.294), `RekapController.php`
(21.353), `index.html.frontend`, `assets\index-m4QHHsDp.js` (425.266),
`assets\index-jtkS5BQ0.css` (89.498).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261006_3_predeploy"
copy /Y "$B\PekerjaController.php"          "$R\backend\src\Modules\FitToWork\PekerjaController.php"
copy /Y "$B\AntreanKesehatanController.php" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\RekapController.php"            "$R\backend\src\Modules\FitToWork\RekapController.php"
copy /Y "$B\index.html.frontend"            "$R\index.html"
copy /Y "$B\assets\index-m4QHHsDp.js"       "$R\assets\"
# Hapus bundle baru index-M11aAu7d.js
```

### Hasil verifikasi (2026-10-06)


| Uji                                                              | Hasil                                                                                |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET /`, `/login`, `/ftw/pekerja`, `/api/health`                 | 200; aset baru 200; aset hilang → 404                                                |
| `index.html` referensi bundle                                    | `index-M11aAu7d.js` ✓                                                                |
| Template Pekerja Vendor                                          | 10 header + dropdown D (Vendor), E (Jenis Pekerjaan), I (Safety EHFS)                |
| Template Pekerja Karyawan                                        | 9 header + dropdown D, E, I                                                          |
| Template Antrean                                                 | 8 header + dropdown A (Nama), C (Jenis Pekerjaan), G (Safety EHFS)                   |
| Isi dropdown Jenis Pekerjaan                                     | `Lembur, Ketinggian, Ruang Terbatas` ✓                                               |
| Import pekerja CSV (Jenis Pekerjaan=Ketinggian, area teks bebas) | `imported:1`, `jenis=Ketinggian`, `pekerjaan_id=1` ✓ (probe dihapus)                 |
| Import antrean CSV (Jenis Pekerjaan=Lembur, scope vendor)        | `queued:1`, baris menampilkan `jenis=Lembur` ✓ (probe + antrean dihapus)             |
| Data produksi                                                    | 0 baris probe; `ftw_pekerja`=12, `ftw_antrean`=10, `ftw_pekerjaan`=3 (tidak berubah) |
| Apache `error_log`                                               | tanpa PHP warning/error                                                              |


## Deploy dev8 — 2026-10-07 #4 (refactor template pekerja 5 kolom + antrean 7 kolom)

Deploy commit `1368509` (di atas `c5801dd`). Server sebelumnya menjalankan bundle
`index-M11aAu7d.js`.

### Perubahan yang di-deploy


| Area     | Perubahan                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `PekerjaController` — template import Pekerja disederhanakan jadi **5 kolom**: `Nama`, `Tanggal Lahir (Cth Tanggal/Bulan/Tahun)`, `Umur`, `Nama Vendor`/`Tipe Karyawan`, `Nama Safety Vendor`; dropdown hanya di kolom D (Vendor/Tipe Karyawan); kolom safety EHFS &amp; jenis pekerjaan dihapus dari template                                                                                                                  |
| Backend  | `AntreanKesehatanController` — template antrean jadi **7 kolom**: `Nama`, `Tanggal Kerja (kosongin auto hari ini)`, `Jenis Pekerjaan`, `Nama Pekerjaan`, `Deskripsi Pekerjaan`, `Area Kerja`, `Nama Safety (EHFS)`; dropdown A (Nama), C (Jenis Pekerjaan), G (Safety EHFS); urutan jenis jadi `Ketinggian, Ruang Terbatas, Lembur`; opsi safety = `EHFS` (default) + akun safety DB; `nama_safety` otomatis `EHFS` bila kosong |
| Frontend | `DataPekerjaPage` — form &amp; tabel disederhanakan (tanggal lahir, umur, asal, vendor/tipe, safety vendor); payload create/update tidak lagi mengirim `pekerjaan_id`/`nama_pekerjaan`/`area_kerja`/`nama_safety`                                                                                                                                                                                                               |
| Frontend | `DataKesehatanPage` — teks bantuan template antrean diperbarui (7 kolom)                                                                                                                                                                                                                                                                                                                                                        |


> **Tanpa migrasi DB.** Tidak ada file `.sql` di commit ini.

### ⚠️ Bug ditemukan &amp; diperbaiki saat verifikasi

Commit `1368509` menghapus kolom `Nama Safety Vendor` dari template antrean, tetapi
jalur auto-create pekerja di `AntreanKesehatanController` masih membaca
`$data['nama_safety_vendor']` **tanpa guard `?? null`** (baris \~657). Akibatnya, saat
mengimpor antrean dengan **nama pekerja baru** (auto-create), PHP mengeluarkan
`Warning: Undefined array key "nama_safety_vendor"` yang tercetak **sebelum** body JSON,
sehingga `res.json()` di frontend gagal (`Unexpected token '<'`).

Perbaikan (dilakukan sebelum menyatakan deploy selesai):

```php
// sebelum (baris 652-657)               // sesudah
$data['nama_pekerjaan'] ?: null,         ($data['nama_pekerjaan'] ?? null) ?: null,
$data['deskripsi_pekerjaan'] ?: null,    ($data['deskripsi_pekerjaan'] ?? null) ?: null,
$data['area_kerja'] ?: null,             ($data['area_kerja'] ?? null) ?: null,
$data['nama_safety_vendor'] ?: null,     ($data['nama_safety_vendor'] ?? null) ?: null,
```

Hasil setelah perbaikan: respons import murni JSON (`{"success":true,"queued":1,...}`),
tanpa PHP warning. Perbaikan ini **belum di-commit ke git** (lihat catatan akhir).

### File yang di-deploy


| File                                                                    | Ukuran                 | MD5                                              |
| ----------------------------------------------------------------------- | ---------------------- | ------------------------------------------------ |
| `backend/src/Modules/FitToWork/PekerjaController.php`                   | 34.454                 | `31E4153DD4EC58BC15D2628BCE9B4013`               |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php`          | 36.718                 | `A7B1A87963246C19115179DEDC4B9378` (setelah fix) |
| `index.html` + `assets/index-DeAngdzX.js` + `assets/index-jtkS5BQ0.css` | 557 / 424.401 / 89.498 | `39F25425…` / `60A9D486…` / `ECC11121…`          |


Bundle lama `assets/index-M11aAu7d.js` dihapus. `.env` server tidak disentuh.
`RekapController.php` tidak berubah pada commit ini (tetap versi deploy #3).

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261007_predeploy\`:
`PekerjaController.php` (35.176), `AntreanKesehatanController.php` (35.692),
`index.html.frontend`, `assets\index-M11aAu7d.js` (426.983),
`assets\index-jtkS5BQ0.css` (89.498).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261007_predeploy"
copy /Y "$B\PekerjaController.php"          "$R\backend\src\Modules\FitToWork\PekerjaController.php"
copy /Y "$B\AntreanKesehatanController.php" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\index.html.frontend"            "$R\index.html"
copy /Y "$B\assets\index-M11aAu7d.js"       "$R\assets\"
# Hapus bundle baru index-DeAngdzX.js
```

> **Catatan rollback:** backup `AntreanKesehatanController.php` (35.692) adalah versi
> **lama yang belum diperbaiki**. Jika rollback dilakukan, bug `nama_safety_vendor`
> (yang ada di `c5801dd`) akan kembali. Untuk rollback bersih, ambil versi fix dari
> repo, bukan backup.

### Hasil verifikasi (2026-10-07)


| Uji                                                               | Hasil                                                                                                                       |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `GET /`, `/login`, `/ftw/pekerja`, `/api/health`                  | 200; aset baru 200; aset hilang → 404                                                                                       |
| `index.html` referensi bundle                                     | `index-DeAngdzX.js` ✓                                                                                                       |
| Template Pekerja Vendor                                           | 5 header (`Nama | Tanggal Lahir (Cth Tanggal/Bulan/Tahun) | Umur | Nama Vendor | Nama Safety Vendor`) + dropdown D (Vendor) |
| Template Pekerja Karyawan                                         | 5 header + dropdown D (Tipe Karyawan)                                                                                       |
| Template Antrean                                                  | 7 header + dropdown A (Nama), C (Jenis Pekerjaan), G (Safety EHFS)                                                          |
| Isi dropdown Jenis Pekerjaan                                      | `Ketinggian, Ruang Terbatas, Lembur` ✓                                                                                      |
| Dropdown Safety EHFS                                              | `EHFS` (default) + akun safety DB ✓                                                                                         |
| Import pekerja CSV 5-kolom (tgl lahir `15/03/1993`, umur kosong)  | `imported:1`, `tgl_lahir=1993-03-15`, `umur=33` (auto) ✓ (probe dihapus)                                                    |
| Import antrean CSV 7-kolom (safety kosong → `EHFS`; pekerja baru) | respons JSON bersih, `queued:1`, `safety=EHFS` ✓ (probe + antrean dihapus)                                                  |
| Data produksi                                                     | 0 baris probe; `ftw_pekerja`=12, `ftw_antrean`=10, `ftw_pekerjaan`=3 (tidak berubah)                                        |
| Apache `error_log`                                                | 0 warning setelah fix (1 warning pra-fix pada 08:17:28)                                                                     |


### Nasi gorengTindak lanjut

- Fix `nama_safety_vendor` **perlu di-commit** ke `dev8` agar tidak hilang saat
build/deploy berikutnya dari commit `1368509`.
- `DataPekerjaPage` payload tidak lagi mengirim `nama_safety` saat create; backend
memakai `$user['nama_lengkap']` sebagai fallback — perlu konfirmasi apakah ini
memang disengaja (fitur "safety = akun yang menginput").
- Sisa state `pekerjaanList`/`safetyUsersList`/`areaKerjaList` di `DataPekerjaPage`
tidak lagi dipakai untuk form (dead code ringan), tidak mengganggu.

## Deploy dev8 — 2026-10-07 #5 (Tambah Antrean: lengkapi data pekerja)

Fitur baru (bukan dari commit `dev8`): menyelaraskan modal **Tambah Antrian Pekerja**
dengan import Excel, agar data pekerja terpilih tidak lagi tidak lengkap.

### Perubahan


| Area     | Perubahan                                                                                                                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `AntreanKesehatanController::createAntrean` — menerima &amp; mewajibkan `jenis_pekerjaan`, `nama_pekerjaan`, `deskripsi_pekerjaan`, `area_kerja`, `nama_safety`; resolve `jenis_pekerjaan` → `pekerjaan_id` via master `ftw_pekerjaan` (pola sama dengan import); `UPDATE ftw_pekerja` + `INSERT ftw_antrean_kesehatan` dibungkus transaksi; cek duplikat antrean aktif dipertahankan |
| Frontend | `DataKesehatanPage` — modal Tambah Antrian menampilkan 5 field wajib (Jenis Pekerjaan select, Nama/Deskripsi/Area Kerja teks, Nama Safety (EHFS) select default `EHFS`), opsi dari `getAllLookups`, prefill dari pekerja terpilih, validasi klien, kirim 5 field di payload                                                                                                           |


> **Tanpa migrasi DB.** Kolom `ftw_pekerja.pekerjaan_id/nama_pekerjaan/deskripsi_pekerjaan/area_kerja/nama_safety` sudah ada.

### File yang di-deploy


| File                                                                    | Ukuran                 | MD5                                     |
| ----------------------------------------------------------------------- | ---------------------- | --------------------------------------- |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php`          | 39.017                 | `0B9130B11992FC43D4172611C43BF950`      |
| `index.html` + `assets/index-xgT3Bwwd.js` + `assets/index-jtkS5BQ0.css` | 557 / 428.207 / 89.498 | `8485E9AB…` / `19164D3B…` / `ECC11121…` |


Bundle lama `assets/index-DeAngdzX.js` dihapus. `php -l` pada server: **No syntax errors**.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261007_2_predeploy\`: `AntreanKesehatanController.php`
(36.718), `index.html.frontend`, `assets\index-DeAngdzX.js` (424.401),
`assets\index-jtkS5BQ0.css` (89.498).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261007_2_predeploy"
copy /Y "$B\AntreanKesehatanController.php" "$R\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "$B\index.html.frontend"            "$R\index.html"
copy /Y "$B\assets\index-DeAngdzX.js"       "$R\assets\"
# Hapus bundle baru index-xgT3Bwwd.js
```

### Hasil verifikasi (2026-10-07)


| Uji                                      | Hasil                                                                                                                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /`, `/ftw/kesehatan`, `/api/health` | 200; aset baru 200; aset hilang → 404; `index.html` → `index-xgT3Bwwd.js` ✓                                                                                                     |
| `php -l` server                          | No syntax errors ✓                                                                                                                                                              |
| Tambah Antrean tanpa 5 field             | `422` "Jenis Pekerjaan wajib diisi." ✓                                                                                                                                          |
| Tambah Antrean lengkap                   | `201`; `ftw_pekerja` ter-update: `pekerjaan_id=1`, `jenis=Ketinggian`, `nama_pekerjaan=Inspeksi Atap Uji`, `deskripsi=Deskripsi uji tambah`, `area=Boiler Uji`, `safety=EHFS` ✓ |
| Baris antrean hasil tambah               | `jenis=Ketinggian`, `nama_kerja=Inspeksi Atap Uji`, `area=Boiler Uji`, `safety=EHFS` ✓                                                                                          |
| Duplikat pekerja+tanggal sama            | `409` konflik ✓                                                                                                                                                                 |
| Jenis Pekerjaan tak dikenal              | `422` "…tidak dikenal." ✓                                                                                                                                                       |
| Data produksi                            | 0 baris probe (`probe_pekerja`/`probe_antrean`/`probe_master` = 0) ✓                                                                                                            |
| Apache `error_log`                       | tidak ada PHP error baru (hanya warning lama pra-fix 08:17:28) ✓                                                                                                                |


### Catatan

- `createAntrean` kini **mewajibkan** 5 field; pemanggil lama yang tidak mengirimnya
akan menerima `422`. Satu-satunya pemanggil adalah modal Tambah Antrian (sudah diperbarui).
- `ftw_pekerja` diperbarui untuk pekerja terpilih; ini disengaja agar data pekerja
yang tadinya kosong ikut terisi saat menambah antrean.

## Deploy dev8 — 2026-10-07 #6 (deteksi duplikat pekerja: Nama + Tanggal Lahir)

Fitur baru (commit `293673b`): tolak **data pekerja duplikat** dengan kunci
**Nama Pekerja + Tanggal Lahir** dalam **scope yang sama** (vendor/karyawan).

### Perubahan yang di-deploy


| Area    | Perubahan                                                                                                                                                                                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend | `PekerjaController::findDuplicatePekerja()` (**baru**) — cari pekerja duplikat: nama dinormalisasi `LOWER(LTRIM(RTRIM()))`, `tanggal_lahir` sama, scope prioritas `vendor_id` → `karyawan_id` → `asal_id` → tanpa scope; tanggal lahir kosong **tidak** dianggap duplikat |
| Backend | `importPekerja` — tiap baris dicek ke DB **dan** antar-baris dalam file (`$seenKeys`); baris duplikat ditolak dengan pesan error per baris, baris lain tetap masuk                                                                                                        |
| Backend | `createPekerja` — duplikat → `409 ERR_CONFLICT`                                                                                                                                                                                                                           |
| Backend | `updatePekerja` — cek duplikat bila nama/tanggal lahir/scope diubah (kecuali dirinya sendiri) → `409`                                                                                                                                                                     |


> **Tanpa migrasi DB.** Kolom `nama_pekerja`, `tanggal_lahir`, `vendor_id`,
> `karyawan_id`, `asal_id` sudah ada.

### File yang di-deploy


| File                                                  | Ukuran | MD5                                |
| ----------------------------------------------------- | ------ | ---------------------------------- |
| `backend/src/Modules/FitToWork/PekerjaController.php` | 40.133 | `96BF9BB0C56C6B16F362F9FA5F113F2E` |


Hanya 1 file backend; **tanpa** perubahan frontend. `.env` server tidak disentuh.
`php -l` pada server: **No syntax errors** (exit 0).

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261007_3_predeploy\`:
`PekerjaController.php` (34.454, MD5 `31E4153DD4EC58BC15D2628BCE9B4013` — versi deploy #4).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261007_3_predeploy"
copy /Y "$B\PekerjaController.php" "$R\backend\src\Modules\FitToWork\PekerjaController.php"
```

### Hasil verifikasi (2026-10-07)

Uji memakai data probe `ZZ_PROBE_*` (dihapus setelah uji; `probe_pekerja=0`).


| Uji                                  | Hasil                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Import baris baru                    | `imported:1` ✓                                                                                            |
| Import nama+DOB+scope sama           | `imported:0`, error "Duplikat - sudah ada pekerja dengan nama &amp; tanggal lahir sama pada scope ini." ✓ |
| Import nama sama, DOB beda           | `imported:1` ✓                                                                                            |
| Import nama sama, DOB **kosong**     | `imported:1` (tidak dianggap duplikat) ✓                                                                  |
| Import nama+DOB sama, **scope beda** | `imported:1` ✓                                                                                            |
| Import file berisi 2 baris identik   | `imported:1` + 1 error duplikat ✓                                                                         |
| `POST /pekerja` duplikat             | `409 ERR_CONFLICT` ✓                                                                                      |
| `POST /pekerja` DOB beda             | `201` ✓                                                                                                   |
| `PUT /pekerja` membuat bentrok       | `409 ERR_CONFLICT` ✓                                                                                      |
| Data produksi sebelum/sesudah        | `ftw_pekerja` 15 → 15; 0 baris probe ✓                                                                    |
| Apache `error_log`                   | tanpa PHP error baru (hanya warning lama pra-fix `08:17:28`) ✓                                            |


Tanpa restart Apache — opcache membaca perubahan PHP.

## Deploy dev8 — 2026-10-07 #7 (fix pesan error duplikat di input manual)

Perbaikan bug frontend: saat **input manual** pekerja duplikat, pop-up menampilkan
pesan generik ("Gagal menambah pekerja.") alih-alih pesan konflik dari server.

### Akar masalah

Backend mengirim envelope `{"success":false,"error":{"code":"ERR_CONFLICT","message":"..."}}`,
tetapi `api.js` membacanya sebagai `data.detail` — field `detail` **tidak pernah ada**
di backend (nol match `'detail'` di `backend/src`), sehingga selalu jatuh ke pesan
fallback generik.

### Perubahan


| Area     | Perubahan                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | `api.js` — `createPekerja`, `updatePekerja`, `deletePekerja` membaca `data?.error?.message` (pola sama dengan `importPekerja`/template/vendor/karyawan) |


> Tanpa perubahan backend, **tanpa migrasi DB**. Import Excel sudah menampilkan
> rincian error duplikat sejak deploy #6; perbaikan ini menyamakan jalur input manual.

### File yang di-deploy


| File                       | Ukuran  | MD5                                |
| -------------------------- | ------- | ---------------------------------- |
| `index.html`               | 557     | `DFF24CBFAEB257018252D051B14849BC` |
| `assets/index-CjVlVUXb.js` | 428.289 | `33C4C5A818C581F40C770C8B1820D0C7` |


CSS tidak berubah (`index-jtkS5BQ0.css`, `ECC11121...`, di-upload ulang tidak perlu).
Bundle lama `assets/index-xgT3Bwwd.js` dihapus. `.env` server tidak disentuh.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261007_4_predeploy\`: `index.html.frontend`
(557, `8485E9AB...`), `assets\index-xgT3Bwwd.js` (428.207, `19164D3B...`),
`assets\index-jtkS5BQ0.css` (89.498, `ECC11121...`).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261007_4_predeploy"
copy /Y "$B\index.html.frontend"            "$R\index.html"
copy /Y "$B\assets\index-xgT3Bwwd.js"       "$R\assets\"
copy /Y "$B\assets\index-jtkS5BQ0.css"      "$R\assets\"
# Hapus bundle baru index-CjVlVUXb.js
```

### Hasil verifikasi (2026-10-07)


| Uji                                    | Hasil                                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| `GET /`, `/ftw/pekerja`                | 200 ✓                                                       |
| `GET /assets/index-CjVlVUXb.js`        | 200 ✓                                                       |
| `GET /assets/index-xgT3Bwwd.js` (lama) | 404 ✓                                                       |
| `GET /assets/nope.js`                  | 404 (bukan HTML) ✓                                          |
| `GET /api/health`                      | 200 ✓                                                       |
| `index.html` yang disajikan            | mereferensikan `index-CjVlVUXb.js` + `index-jtkS5BQ0.css` ✓ |
| Bundle tersaji memuat pola fix         | `error?.message` ×17 ✓                                      |
| Apache `error_log`                     | tanpa PHP error baru (hanya warning lama `08:17:28`) ✓      |


Tanpa restart Apache. Bila browser masih memuat bundle lama, hard refresh (Ctrl+F5).

## Deploy dev8 — 2026-10-07 #8 (banner error inline di modal Tambah/Edit Pekerja)

Perbaikan UI/UX: notifikasi error saat submit **Tambah Pekerja Baru** tidak terlihat
jelas karena toast muncul di belakang kartu modal.

### Perubahan


| Area     | Perubahan                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | `DataPekerjaPage` — banner error **inline di dalam modal** (`role="alert"`) sebagai elemen pertama `.dp-modal-body`; muncul saat validasi gagal / API error (mis. duplikat), tetap terlihat sampai ditutup atau submit ulang; modal-body auto-scroll ke atas saat banner muncul |
| Frontend | `DataPekerjaPage.css` — style `.dp-form-error` (latar `#fef2f2`, aksen kiri `#dc2626`, ikon alert, tombol tutup) + varian mobile                                                                                                                                                |
| Frontend | Toast sudut tetap dipakai untuk aksi level halaman (muat/hapus/import/master-data)                                                                                                                                                                                              |


> Tanpa perubahan backend, **tanpa migrasi DB**. Pesan server (mis. konflik duplikat)
> kini tampil sebagai teks utama banner.

### File yang di-deploy


| File                        | Ukuran  | MD5                                |
| --------------------------- | ------- | ---------------------------------- |
| `index.html`                | 557     | `EE553B61C0F6602849154979EB5F9436` |
| `assets/index-Lc3dg6do.js`  | 429.314 | `986D511A146AA01CEA2CC6A8BD5F2996` |
| `assets/index-Cr_wuc2B.css` | 90.446  | `1B263066EF1A9B79DCF6AD297A110029` |


Bundle lama `index-CjVlVUXb.js` + `index-jtkS5BQ0.css` dihapus. `.env` server tidak disentuh.

### Backup &amp; rollback

Backup di `backend\deploy_backup\20261007_5_predeploy\`: `index.html.frontend`
(`DFF24CBF...`), `assets\index-CjVlVUXb.js` (`33C4C5A8...`), `assets\index-jtkS5BQ0.css` (`ECC11121...`).

```powershell
$R = "C:\server\Apache24\htdocs\ehfs\fittowork"
$B = "$R\backend\deploy_backup\20261007_5_predeploy"
copy /Y "$B\index.html.frontend"       "$R\index.html"
copy /Y "$B\assets\index-CjVlVUXb.js"  "$R\assets\"
copy /Y "$B\assets\index-jtkS5BQ0.css" "$R\assets\"
# Hapus bundle baru index-Lc3dg6do.js + index-Cr_wuc2B.css
```

### Hasil verifikasi (2026-10-07)


| Uji                                                              | Hasil                                                       |
| ---------------------------------------------------------------- | ----------------------------------------------------------- |
| `GET /`, `/ftw/pekerja`, bundle JS &amp; CSS baru, `/api/health` | 200 ✓                                                       |
| Bundle/aset lama &amp; aset tidak ada                            | 404 ✓                                                       |
| `index.html` disajikan                                           | mereferensikan `index-Lc3dg6do.js` + `index-Cr_wuc2B.css` ✓ |
| Bundle tersaji memuat banner inline                              | `dp-form-error` (css ×7, js ×3) ✓                           |
| Integritas file (MD5 lokal = server)                             | ✓                                                           |
| Apache `error_log`                                               | tanpa PHP error baru (hanya warning lama `08:17:28`) ✓      |


Tanpa restart Apache. Hard refresh (Ctrl+F5) bila browser masih memuat bundle lama.

### Catatan tindak lanjut

- `DataKesehatanPage` memakai pola serupa dengan masalah lebih berat: `.dk-toast`
`z-index:200` sedangkan `.dk-overlay` `z-index:1000`, sehingga toast di sana
sepenuhnya tertutup modal. Disarankan menerapkan banner inline yang sama.

## Deploy dev8 — 2026-10-12 #11 (restrukturisasi /ehfs/fittowork/ → /ehfs/)

Memindahkan akar aplikasi dari `/ehfs/fittowork/` ke `/ehfs/`, memindahkan
backend PHP ke `htdocs/ehfs/backend/`, memperbarui `httpd.conf`, dan menambah
halaman **Panduan** serta aset SVG. **Tanpa migrasi DB.** Ini deploy pertama
yang mengubah konfigurasi Apache + **restart Apache**.

### Perubahan yang di-deploy

| Area | Perubahan |
|---|---|
| Layout web | Frontend pindah ke `htdocs/ehfs/`; backend pindah dari `htdocs/ehfs/fittowork/backend/` ke `htdocs/ehfs/backend/`; folder `fittowork/` lama dihapus dari webroot |
| Apache | Blok Fit to Work di `httpd.conf` diganti: redirect `/`→`/ehfs/`, `/ehfs`→`/ehfs/`, legacy `/ehfs/fittowork/login` & `/select-module`; SPA `<Directory>` untuk `htdocs/ehfs` (`RewriteBase /ehfs/`); `Alias /ehfs/api` + legacy `Alias /ehfs/fittowork/api`; **blok proteksi `backend/` (`Require all denied`)**; LoadFile PHP dipertahankan (ICU 77) |
| Backend | `public/index.php` — strip base `/ehfs`/`/ehfs/fittowork`, route baru `/kesehatan/riwayat/{id}` + `/rekap/export/kartu`; `AntreanKesehatanController`/`PekerjaController`/`RekapController` — parsing tanggal DD/MM/YYYY & format Indonesia + normalisasi filter tanggal; `SimpleXlsx`; `.env` `APP_BASE_PATH=/ehfs` |
| Frontend | Vite `base: '/ehfs/'`; routing baru (`/select-module`, `/fittowork/*`, `/panduan`); halaman `PanduanPage` + `panduan_shots/`; aset dikonversi ke SVG; 401 redirect aman di `/login` |

### File yang di-deploy

| File | MD5 (server) |
|---|---|
| `index.html` | `05CD3C7A29AFFF0056C0A7D13EE31C22` |
| `assets/index-DsfgIdw0.js` | `B287CF051AFE185E3A46CC247E3B5DEA` |
| `assets/index-Q0n6z8gL.css` | `4AAF65968428ACB1586707CF78C73939` |
| `backend/public/index.php` | `F36F09E21EAD7130735721361A395DC3` |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | `6B38F801B41A6B7AABAF4AB1A1E71EFE` |
| `backend/src/Modules/FitToWork/PekerjaController.php` | `0A52FEDF85CFDF4BE2D166424A8A5793` |
| `backend/src/Modules/FitToWork/RekapController.php` | `CCB79DE65593F15C019399211D9D427B` |
| `backend/src/Utils/SimpleXlsx.php` | `2AF4A57D7FCB5A5B98706571E5DDDA2A` |
| `backend/.env` | `APP_BASE_PATH=/ehfs` (nilai lain tidak diubah) |

Plus seluruh aset `htdocs/ehfs/*.svg|*.png`, `panduan_shots/` (45 file).
`php -l` bersih untuk 5 file PHP yang diubah.

### Perubahan `httpd.conf`

Backup: `conf/httpd.conf.bak_20261012`. Validasi `httpd -t` **Syntax OK** sebelum
dan sesudah pemasangan. Perubahan inti:

- `<Directory "C:/server/Apache24/htdocs/ehfs">` menggantikan blok `.../fittowork`
  (SPA fallback + `RewriteBase /ehfs/`, `^api`/`^backend` dilewatkan, `^assets/` 404).
- `<Directory ".../htdocs/ehfs/backend">` → `Require all denied` (menutup paparan
  `.env`/`vendor` yang sebelumnya 200 OK).
- `Alias /ehfs/api` dan `Alias /ehfs/fittowork/api` → `htdocs/ehfs/backend/public`.

### Urutan eksekusi

1. Backup `htdocs/ehfs` → `C:\server\backup\ehfs_pre_20261012.tar.gz`; backup `httpd.conf`.
2. Pindah `backend/` ke `htdocs/ehfs/backend/`; update `.env` `APP_BASE_PATH=/ehfs`.
3. Upload 6 file backend + verifikasi MD5 + `php -l`.
4. Staging `dist/` → `htdocs/ehfs/`; pindahkan folder `fittowork/` lama ke staging.
5. Pasang `httpd.conf` baru (`httpd -t` OK) → **restart Apache**.
6. Verifikasi HTTP + E2E headless (login → select-module → semua halaman FTW).

### Hasil verifikasi

| Uji | Hasil |
|---|---|
| Redirect `/`→`/ehfs/` (302), `/ehfs`→`/ehfs/` (301) | ✓ |
| SPA + deep link `/ehfs/`, `/login`, `/select-module`, `/fittowork`, `/fittowork/pekerja`, `/fittowork/panduan` | 200 ✓ |
| API `/ehfs/api/health`, `/ehfs/fittowork/api/health`, `/ehfs/api/docs` | 200 ✓ |
| Aset SVG/PNG baru + `panduan_shots/` | 200 ✓ |
| **Proteksi backend** `/ehfs/backend/.env`, `vendor/autoload.php`, `src/...php` | **403** ✓ (sebelumnya 200) |
| Legacy `/ehfs/fittowork/login`, `/select-module` | 301 → `/ehfs/...` ✓ |
| SPA fallback (`/ehfs/some/deep/route`) vs aset hilang (`/ehfs/assets/missing.js`) | 200 vs 404 ✓ |
| Login + endpoint terautentikasi (`/auth/me`, `/fittowork/pekerja|kesehatan|rekap|lookup/all`) | 200 ✓ |
| Route baru `/kesehatan/riwayat/{id}`, `/rekap/export` (xlsx) | 200 ✓ |
| Filter tanggal DD/MM/YYYY (`?tanggal_dari=01/01/2026`) | 200 ✓ |
| E2E headless (login → select-module → pekerja/kesehatan/rekap/panduan) | tanpa console error, tanpa request gagal ✓ |
| Apache `error_log` | tanpa PHP warning/fatal ✓ |

### Bug ditemukan & diperbaiki saat verifikasi

Favicon memakai href **relatif** (`./sinarmas_icon.svg`). Setelah akar pindah ke
`/ehfs/`, route dalam (mis. `/ehfs/fittowork/pekerja`) me-resolve ke
`/ehfs/fittowork/sinarmas_icon.svg` → **404**. Diperbaiki memakai `%BASE_URL%`
(Vite) di `index.html` + `index.html.template`; hanya `index.html` yang berubah
(JS/CSS hash tetap), di-upload ulang dan diverifikasi. Commit `76ff0f4`.

### Rollback

File: pulihkan `C:\server\backup\ehfs_pre_20261012.tar.gz` ke `htdocs\` dan
`httpd.conf.bak_20261012` ke `conf\httpd.conf`, lalu restart Apache.

```cmd
cd /d C:\server\Apache24\htdocs
rmdir /S /Q ehfs
tar -xzf C:\server\backup\ehfs_pre_20261012.tar.gz
copy /Y C:\server\Apache24\conf\httpd.conf.bak_20261012 C:\server\Apache24\conf\httpd.conf
C:\server\Apache24\bin\httpd.exe -t
net stop Apache2.4 && net start Apache2.4
```

### Catatan tindak lanjut

- `C:\server\staging\` (dist + folder `fittowork_old`) dapat dihapus setelah
  masa observasi.
- Parser tanggal di `RekapController` hanya menangani serial Excel, DD/MM/YYYY,
  ISO, dan bulan teks (tidak ada `strtotime`); konsisten dengan controller lain.

## Deploy dev8 — 2026-10-13 #12 (perbaikan teks Panduan + label tombol + screenshot)

Deploy commit `b228acf` (di atas `2989a10`). Server sebelumnya menjalankan bundle
`index-DsfgIdw0.js` (deploy 2026-10-12). **Frontend-only — tanpa perubahan backend,
tanpa migrasi DB, tanpa restart Apache.**

> Catatan alamat server: dokumen ini lama memakai `10.168.241.78`; alamat aktif
> adalah **`10.251.90.78`** (lihat juga plan 2026-10-07). SSH memakai user
> `deploy` + password (dipegang operator; dijalankan via helper `SSH_ASKPASS`,
> helper lama `/tmp/opencode/pssh.py` sudah tidak ada).

### Perubahan yang di-deploy

| Area | Perubahan |
|---|---|
| Frontend | `PanduanPage.jsx` — teks akurasi: tombol aksi Data Kesehatan (`+ Input Baru` → `Input Kesehatan`), status setelah simpan (`Selesai` → `Sudah Cek` + badge FIT/UNFIT), istilah `Impor` → `Import`/`Import Antrean Kesehatan`, klaim dropdown template diperbaiki |
| Frontend | `DataKesehatanPage.jsx` — label tombol aksi kini mengikuti status entri **hari ini** (`isSelesai`), bukan riwayat pemeriksaan all-time; visibilitas tombol `Riwayat` tetap all-time (`hasHistory = checkCount > 0`) |
| Aset | 6 crop screenshot Panduan diregenerasi dari UI terkini |

### File yang di-deploy

| File | MD5 (lokal = server) |
|---|---|
| `index.html` | `ECF7351D6490F48D6BF99681732B43C5` |
| `assets/index-BcEMpPPp.js` | `1E1754FA45A03219D619EECF90BF9DF4` |
| `assets/index-CHO941wb.css` | `3E89C58E92FCA7DCEDFC5802E1035E41` |
| `panduan_shots/crop_ppk_antrean.png` | `EC0033EA947F14CB7C65EA0655019E3E` |
| `panduan_shots/crop_ppk_modal_skrining.png` | `73D7C71624EB6CC34714DA57D8072872` |
| `panduan_shots/crop_ehfs_rekap.png` | `4FFA38FB2A4FB6DC2111F260D049B46D` |
| `panduan_shots/crop_ehfs_modal_detail.png` | `FAAFE70E57C50F188A23C43A089E0D68` |
| `panduan_shots/crop_vendor_modal_pekerja.png` | `7C596054A88FB5E945B0EDCE8EAC6960` |
| `panduan_shots/crop_vendor_modal_antrean.png` | `B222E51ACFD180EB13F7614DB369C8F2` |

Bundle lama `assets/index-DsfgIdw0.js` + `assets/index-Q0n6z8gL.css` dihapus.
`.env` server tidak disentuh. `backend/public/index.php` tidak berubah
(MD5 `F36F09E21EAD7130735721361A395DC3` — sama dengan deploy 2026-10-12).

### Backup & rollback

Backup: `C:\server\backup\ehfs_pre_20261013.tar.gz` (4.818.837 byte) +
`backend\deploy_backup\20261013_predeploy\` (`index.html.frontend`,
`index-DsfgIdw0.js`, `index-Q0n6z8gL.css`, `crop_ehfs_rekap.png.old`,
`crop_ppk_antrean.png.old`).

```cmd
cd /d C:\server\Apache24\htdocs
rmdir /S /Q ehfs
tar -xzf C:\server\backup\ehfs_pre_20261013.tar.gz
```

### Hasil verifikasi (2026-10-13)

| Uji | Hasil |
|---|---|
| Integritas 9 file (MD5 lokal = server) | ✓ semua cocok |
| `GET /ehfs/`, `/login`, `/fittowork/panduan`, `/fittowork/pekerja` | 200 ✓ |
| `/ehfs/api/health` | 200 ✓ |
| Bundle baru JS/CSS | 200 ✓ |
| Bundle lama (`index-DsfgIdw0.js`) | 404 ✓ |
| Aset tidak ada (`/assets/nope.js`) | 404 (bukan HTML) ✓ |
| Proteksi backend `/ehfs/backend/.env` | 403 ✓ |
| `index.html` disajikan | mereferensikan `index-BcEMpPPp.js` + `index-CHO941wb.css` ✓ |
| Bundle tersaji memuat string fix | `Input Kesehatan`, `Sudah Cek`, `Import Antrean Kesehatan` ada; `Impor Antrian` & `+ Input Baru` tidak ada ✓ |
| Ternary label di bundle | `n?'Input Baru':'Input Kesehatan'` (mengikuti status) ✓ |
| Login `PPKK` | OK ✓ |
| Endpoint terautentikasi (`pekerja`, `kesehatan`, `rekap`, `antrean`, `lookup/all`, `auth/me`) | 200 ✓ |
| Tanpa token → `rekap` | 401 ✓ |
| Token via query `?token=` | 200 ✓ |
| Route `kesehatan/riwayat/1` | 200 ✓ |
| Export Rekap | 200, `Content-Type` xlsx ✓ |
| E2E headless — Panduan: 6 crop image (semua tab PPK/EHFS/Vendor) | loaded=true, dimensi benar ✓ |
| E2E headless — teks `Input Kesehatan` (PPK), `Import Antrean Kesehatan` (Vendor) | tampil ✓ |
| E2E headless — Data Kesehatan @2026-10-09 (`selesai`) | badge `2x Cek` → tombol `Input Baru` (konsisten) ✓ |
| E2E headless — console error / request gagal | 0 / 0 ✓ |
| Apache `error_log` | hanya notice rutin + 403 `.env` probe; tanpa PHP warning/error ✓ |

Catatan: Data Kesehatan default menampilkan **hari ini**; produksi belum memiliki
antrean untuk 2026-10-13 sehingga tabel kosong. Label diperiksa pada tanggal yang
punya data (2026-10-09).

Tanpa restart Apache — hanya aset statis yang berubah.

### Hotfix 2026-10-13: backend `2989a10` belum ter-deploy (filter tanggal Rekap mati)

**Gejala:** setelah deploy #12, sidebar filter tanggal di halaman **Rekap Kondisi
Pekerja** kosong dan klik tanggal tidak memfilter daftar.

**Akar masalah (bukan regresi deploy #12):** commit `2989a10` mengubah **backend**
(`RekapController.php` +107 baris, `public/index.php` +3 baris) tetapi timestamp
commit `2026-10-12 16:55`, sedangkan deploy terakhir saat itu (`#11`) berjalan
`2026-10-12 15:23`. Jadi backend `2989a10` **tidak pernah** ter-deploy. Frontend
baru (`b228acf`) memanggil `GET /api/fittowork/rekap/dates` (route + method baru
untuk sidebar) yang di server masih **404**, dan `listRekap` versi lama
**mengabaikan** `tanggal_dari`/`tanggal_sampai`.

Bukti: server `public/index.php` MD5 `F36F09E2…` (= deploy #11), server
`RekapController.php` MD5 `CCB79DE6…` (versi pra-`2989a10`); `GET /rekap/dates`
→ `404 ERR_NOT_FOUND`.

**Perbaikan:** upload 2 file backend dari commit `2989a10`.

| File | MD5 (lokal = server) |
|---|---|
| `backend/src/Modules/FitToWork/RekapController.php` | `9ABE58D467C240EF70DF84E6F4965513` |
| `backend/public/index.php` | `D8A2BB36AA59630AA59525DB2390CEAE` |

`php -l` bersih untuk keduanya. `Config/Database.php` **tidak** diubah (di server
berisi fallback nama DB berbeda; `.env` yang dipakai).

**Verifikasi:**

| Uji | Hasil |
|---|---|
| `GET /rekap/dates` (sebelumnya 404) | 200 — 11 bucket, jumlah total 26 = total tanpa filter ✓ |
| `GET /rekap` tanpa filter | total 26 ✓ |
| `GET /rekap?tanggal_dari=…&tanggal_sampai=…` (09/10) | total 1 ✓ |
| `GET /rekap` (13/10) | total 4 ✓ |
| `GET /rekap` (rentang Oktober) | total 19 ✓ |
| Export + `export/kartu` dengan filter tanggal | 200, ukuran file berubah sesuai filter ✓ |
| E2E headless halaman Rekap | sidebar 12 tombol (All + 11 tanggal); klik "9 Oktober 2026" → aktif & hanya menampilkan data tanggal itu; "All" → 26; 0 console error / 0 request gagal ✓ |

Rollback hotfix (kembalikan 2 file dari `deploy_backup\20261013_predeploy\backend\`):

```cmd
copy /Y "...\20261013_predeploy\backend\src\Modules\FitToWork\RekapController.php" "...\backend\src\Modules\FitToWork\RekapController.php"
copy /Y "...\20261013_predeploy\backend\public\index.php" "...\backend\public\index.php"
```

**Pelajaran:** deploy frontend-only harus disertai pengecekan drift backend
(`md5sum` lokal vs `certutil` server) — commit yang sama (`2989a10`) mengubah
frontend **dan** backend, jadi hanya men-deploy `dist/` meninggalkan API tertinggal.

## Deploy dev8 — 2026-10-13 #13 (status UNFIT saat Penyakit Sekarang & Riwayat Penyakit kosong)

**Commit:** `81063e3` (branch `dev8`) · **Jenis:** frontend-only · **Server:** `deploy@10.251.90.78`

### Perubahan

Pada input pemeriksaan kesehatan, jika **Penyakit Sekarang** dan **Riwayat
Penyakit Dahulu** sama-sama benar-benar kosong (tidak diisi), pemeriksaan
dianggap tidak lengkap → status **UNFIT**, dengan penyebab
*"Penyakit Sekarang & Riwayat Penyakit kosong"* pada banner.

- `frontend/src/pages/fittowork/unfitReasons.js` — aturan 8 + helper `isEmptyStrict`.
  Hanya `''`/whitespace yang dihitung kosong; `'-'`, `'Tidak ada'`, `'nihil'`,
  `'n/a'` tetap dianggap **terisi**.
- `frontend/src/pages/fittowork/DataKesehatanPage.jsx` — label banner baru.
- `frontend/scripts/test-unfit-reasons.mjs` — regresi 19 kasus.
- Tidak mengubah ambang batas vital, aturan lama (rule 6 & 7), maupun backend.

### Artefak

| File | MD5 |
|---|---|
| `index.html` | `69e4f25d2b69fb994b79d1877d6ee71d` |
| `assets/index-6Cgy5M_R.js` | `34ed36d17c49621a084fe3b8008df1ce` |
| `assets/index-CHO941wb.css` | `3e89c58e92fca7dcedfc5802e1035e41` (tidak berubah) |

Bundle lama `index-BcEMpPPp.js` dihapus dari server.

### Hasil verifikasi

| Uji | Hasil |
|---|---|
| MD5 `index.html` + JS + CSS lokal vs server (`certutil`) | identik ✓ |
| Drift backend (`RekapController.php`, `public/index.php`) | identik ✓ |
| `GET /ehfs/` | 200 ✓ |
| `GET /ehfs/assets/index-6Cgy5M_R.js` | 200, 450287 B ✓ |
| `GET /ehfs/assets/index-BcEMpPPp.js` (lama) | 404 ✓ |
| `GET /ehfs/backend/.env` | 403 ✓ |
| Label baru ada di bundle yang disajikan | ✓ |
| E2E produksi: normal + kedua kosong | UNFIT "Penyakit Sekarang & Riwayat Penyakit kosong" ✓ |
| E2E produksi: kedua `'-'` | FIT ✓ |
| E2E produksi: TD 170/110 + kedua kosong | UNFIT "Tekanan Darah, Penyakit Sekarang & Riwayat Penyakit kosong" ✓ |
| E2E produksi: hanya satu kosong | FIT ✓ |
| Error console/request saat E2E | 0 ✓ |

### Rollback

```cmd
del "C:\server\Apache24\htdocs\ehfs\assets\index-6Cgy5M_R.js"
copy /Y "C:\server\Apache24\htdocs\ehfs\deploy_backup\20261013_2\index.html" "C:\server\Apache24\htdocs\ehfs\index.html"
copy /Y "C:\server\Apache24\htdocs\ehfs\deploy_backup\20261013_2\index-BcEMpPPp.js" "C:\server\Apache24\htdocs\ehfs\assets\index-BcEMpPPp.js"
copy /Y "C:\server\Apache24\htdocs\ehfs\deploy_backup\20261013_2\index-CHO941wb.css" "C:\server\Apache24\htdocs\ehfs\assets\index-CHO941wb.css"
```

## Deploy dev8 — 2026-10-22 #14 (sinkronisasi backend WIB + konsolidasi DB/docker)

**Commit:** `3ba434e` (branch `dev8`, merge `e3f5d3f`) · **Jenis:** backend-only
· **Server:** `deploy@10.126.237.78` · **Docker:** stack lokal `projek_1`

### Perubahan yang di-deploy

| Area | Perubahan |
|---|---|
| Backend | `public/index.php` — `date_default_timezone_set(Constants::APP_TIMEZONE)` (`Asia/Jakarta`) di bootstrap |
| Backend | `AntreanKesehatanController`, `PekerjaController` — `created_at`/`submitted_at` ditulis `SWITCHOFFSET(SYSDATETIMEOFFSET(), '+07:00')` agar konsisten WIB |
| Backend | `RekapController` — parsing `kesehatan_submitted_at`/`tanggal_lahir` via `DateTime` + `setTimezone(Asia/Jakarta)`, bukan `strtotime` (menghormati offset DB) |
| DB / Docker | `docker-compose.yml` — mount `02_set_owner_fittowork.sql` dihapus (file sudah tidak ada); `deploy/init-db.sh` — setup login/user `DB_USER` + `ALTER AUTHORIZATION` inline |
| Docs | Migrasi konsolidasi `2026-10-08_*` ikut disinkronkan ke server |

> **Tanpa migrasi DB wajib** — skema server sudah di level `2026-10-08`
> (kolom snapshot antrean + `tanggal_lahir` + `nama_safety_vendor` terverifikasi
> via `sys.columns`). Tidak ada perubahan frontend; bundle tetap
> `index-6Cgy5M_R.js` / `index-CHO941wb.css`.

### File backend yang di-deploy

| File | MD5 (lokal = server) |
|---|---|
| `backend/public/index.php` | `fc6397289a8196834a91ac554f3ae824` |
| `backend/src/Modules/FitToWork/RekapController.php` | `63923396f3670fab28dd1bceaf0c73fe` |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | `3b73d631880333f29002ff85afb2d288` |
| `backend/src/Modules/FitToWork/PekerjaController.php` | `0cfa500950d9b76b50427f5e6d2cf429` |

Plus `backend/migrations/2026-10-08_backup_pra_migrasi.sql` &
`2026-10-08_konsolidasi_migrasi_no_master.sql`. `.env` server tidak disentuh
(`APP_BASE_PATH=/ehfs` dipertahankan). Tanpa restart Apache — opcache membaca
perubahan PHP.

### Backup & rollback

Backup di `C:\server\Apache24\htdocs\ehfs\backend\deploy_backup\20261022_predeploy\`:
`index.php` (10.302), `RekapController.php` (31.023), `AntreanKesehatanController.php`
(39.600), `PekerjaController.php` (37.826) — semuanya versi deploy #13/`81063e3`.

```cmd
set R=C:\server\Apache24\htdocs\ehfs
set B=%R%\backend\deploy_backup\20261022_predeploy
copy /Y "%B%\index.php" "%R%\backend\public\index.php"
copy /Y "%B%\RekapController.php" "%R%\backend\src\Modules\FitToWork\RekapController.php"
copy /Y "%B%\AntreanKesehatanController.php" "%R%\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "%B%\PekerjaController.php" "%R%\backend\src\Modules\FitToWork\PekerjaController.php"
```

### Hasil verifikasi

| Uji | Hasil |
|---|---|
| MD5 4 file backend lokal vs server (`certutil`) | identik ✓ |
| `php -l` server untuk 4 file | No syntax errors ✓ |
| `GET /ehfs/api/health`, `/ehfs/api/docs`, `/ehfs/` | 200 ✓ |
| SPA deep link `/ehfs/fittowork/pekerja`; aset baru; aset hilang | 200 / 200 / 404 ✓ |
| `/ehfs/backend/.env` | 403 ✓ |
| Login `PPKK` | OK, token 280 char ✓ |
| Endpoint `auth/me`, `pekerja`, `kesehatan`, `rekap`, `lookup/all`, `antrean` | 200 ✓ |
| `GET /rekap/export` | `Rekap_Kondisi_Pekerja_2026-10-22_0857.xlsx`, 26 baris data, 25 kolom ✓ |
| Offset waktu di DB (`DATEPART(TZOFFSET)`) | `+07:00` untuk `ftw_kesehatan` (7), `ftw_pekerja` (24), `ftw_antrean` (19) ✓ |
| Waktu WIB baru (`POST /pekerja` probe) | `submitted_at = ... +07:00`, jam server 08:58 WIB ✓ |
| Format tanggal export (kolom W) | `15/10/2026 08:20` WIB ✓ |
| Data produksi sebelum/sesudah | `ftw_pekerja` 24 → 24, `ftw_antrean` 19 → 19; 0 baris probe ✓ |
| Apache `error_log` | hanya notice startup + 1 `AH01630` (probe proteksi backend) ✓ |

### Docker lokal (`docker compose`)

| Item | Hasil |
|---|---|
| `docker compose up -d` dengan `docker-compose.yml` baru | OK — mount `set_owner_fittowork.sql` hilang tidak lagi memblokir ✓ |
| `sinarmas_db` | healthy; `init-db.sh` versi baru jalan tanpa error ✓ |
| `sinarmas_backend` | rebuilt + recreated, `php -l` 4 file OK, bind-mount `./backend:/app` ✓ |
| `sinarmas_frontend` | butuh `frontend/ssl/{cert,key}.pem` (gitignored) → dibuat via `deploy/generate-ssl.sh`; lalu `Up` (8080/443) ✓ |
| Smoke lokal | `/api/health`, `/api/docs`, `auth/me`, `pekerja`, `kesehatan`, `rekap`, `lookup/all`, `antrean` → 200 ✓ |
| Frontend via nginx | `https://localhost/ehfs/` 200, `/ehfs/api/health` 200, `/` 302 → `/ehfs/` ✓ |
| Uji waktu lokal (probe lalu dihapus) | `submitted_at +07:00`, 0 baris probe tersisa ✓ |

### Catatan

- Perbedaan `backend/src/Config/Database.php` lokal vs server adalah **intentional
  drift** (default `fittowork_db`/`fittowork_user` vs `sinarmas_integrated`/`sqladmin`);
  file ini tidak di-deploy.
- `frontend/ssl/*.pem` gitignored — setiap clone baru perlu `deploy/generate-ssl.sh`
  sebelum `docker compose up`.
- Migrasi `2026-10-08_konsolidasi_*` **tidak dijalankan** di server (skema sudah
  setara; dijalankan hanya bila menyiapkan server baru).

## Referensi

- Desain: `docs/superpowers/specs/2026-09-22-antrean-kesehatan-design.md`
- Rencana: `docs/superpowers/plans/2026-09-22-antrean-kesehatan.md`
- Migrasi: `backend/migrations/2026-09-22_ftw_antrean_kesehatan.sql`
- Migrasi role: `backend/migrations/2026-09-23_restore_master_superadmin.sql`
- Migrasi tanggal lahir: `backend/migrations/2026-10-06_ftw_pekerja_tanggal_lahir.sql`
- Migrasi split safety: `backend/migrations/2026-10-06_split_safety_columns.sql`


## Deploy dev8 — 2026-10-26 #15 (filter jenis pekerjaan rekap + safety vendor antrean)

**Commit:** `221116e` (branch `dev8`) · fitur `43e121b` · **Jenis:** backend + frontend
· **Server:** `deploy@10.126.237.78`

### Perubahan yang di-deploy

| Area | Perubahan |
|---|---|
| Backend | `RekapController` — filter `jenis_pekerjaan` di `listRekap`, `summary`, `export`; tambah `LEFT JOIN ftw_pekerjaan pk/pk2` + `COALESCE(pk.jenis_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN pk2.jenis_pekerjaan END)` |
| Backend | `AntreanKesehatanController` — template import: kolom `Nama Safety (EHFS)` (dropdown) → `Nama Safety Vendor` (manual); `nama_safety_vendor` wajib (422 bila kosong), `nama_safety` default `'EHFS'` |
| Backend | `test_comprehensive_e2e.php` — uji validasi 422 + penyimpanan `nama_safety_vendor`/`nama_safety` |
| Frontend | Build baru `index-OutAJr3U.js` + `index-BxEpzgsC.css`; Rekap (filter jenis pekerjaan, stat card interaktif), Data Kesehatan, Panduan |

> **Tanpa migrasi DB** — `ftw_antrean_kesehatan.nama_safety_vendor`/`pekerjaan_id`
> dan master `ftw_pekerjaan` (3 baris) sudah ada di server.

### File yang di-deploy

| File | MD5 (lokal = server) |
|---|---|
| `backend/src/Modules/FitToWork/RekapController.php` | `a08d6796e3c5a68fd501c636451988e0` |
| `backend/src/Modules/FitToWork/AntreanKesehatanController.php` | `854a88fa8479d5927de2ef94713598d7` |
| `backend/test_comprehensive_e2e.php` | `772f89e19e4e84d2da14a7c60db7a4cb` |
| `index.html` | `10a67bc142562fc149083b15c4731184` |
| `assets/index-OutAJr3U.js` | `1c63f36c263f91171e6ba9c39082a86c` |
| `assets/index-BxEpzgsC.css` | `b0affbc656821f14d4b9dcd3606d7b64` |

Bundle lama `index-6Cgy5M_R.js` + `index-CHO941wb.css` dihapus. `.env` server
tidak disentuh (`APP_BASE_PATH=/ehfs` dipertahankan). Tanpa restart Apache
(opcache `validate_timestamps=1`, `revalidate_freq=2`).

### Backup & rollback

Backup di `backend\deploy_backup\20261026_predeploy\`: `index.html`,
`index-6Cgy5M_R.js`, `index-CHO941wb.css`, `RekapController.php`,
`AntreanKesehatanController.php`, `test_comprehensive_e2e.php`.

```cmd
set R=C:\server\Apache24\htdocs\ehfs
set B=%R%\backend\deploy_backup\20261026_predeploy
copy /Y "%B%\index.html" "%R%\index.html"
copy /Y "%B%\index-6Cgy5M_R.js" "%R%\assets\index-6Cgy5M_R.js"
copy /Y "%B%\index-CHO941wb.css" "%R%\assets\index-CHO941wb.css"
del /Q "%R%\assets\index-OutAJr3U.js" "%R%\assets\index-BxEpzgsC.css"
copy /Y "%B%\RekapController.php" "%R%\backend\src\Modules\FitToWork\RekapController.php"
copy /Y "%B%\AntreanKesehatanController.php" "%R%\backend\src\Modules\FitToWork\AntreanKesehatanController.php"
copy /Y "%B%\test_comprehensive_e2e.php" "%R%\backend\test_comprehensive_e2e.php"
```

### Hasil verifikasi

| Uji | Hasil |
|---|---|
| MD5 3 file backend + 3 aset frontend lokal vs server (`certutil`) | identik ✓ |
| `php -l` 3 file backend di server | No syntax errors ✓ |
| Bundle lama & aset tak ada | 404 ✓ |
| `/ehfs/`, deep link (login, select-module, fittowork, pekerja, kesehatan, rekap, panduan) | 200 ✓ |
| `/ehfs/api/health`, `/ehfs/api/docs`, gambar | 200 ✓ |
| `/ehfs/backend/.env` | 403 ✓ |
| Login `PPKK` (token 280 char) + 6 endpoint terautentikasi | 200 ✓ |
| `GET /rekap?jenis_pekerjaan=Ketinggian` / `=Lembur` | 200 (2.019 B / 5.968 B) — filter aktif ✓ |
| `GET /rekap` | 26 baris, `jenis_pekerjaan` + `nama_safety_vendor` terisi ✓ |
| `GET /rekap/export` | 200, magic `PK` (xlsx valid) ✓ |
| `GET /antrean/template?scope_type=vendor&scope_id=11` | 200, 12.456 B; kolom G = `Nama Safety Vendor`, tanpa dropdown safety lama ✓ |
| `POST /antrean` tanpa `nama_safety_vendor` | 422 ✓ |
| Data produksi | 24 pekerja / 20 antrean, 0 baris probe ✓ |
| Apache `error_log` | hanya notice restart + 1 `AH01630` (probe `.env`) ✓ |

### Snapshot Ventoy

`/run/media/dika/Ventoy/ehfs/` disinkronkan dengan kondisi server: 76 file
identik, sisa perbedaan hanya `backend/src/Config/Database.php` dan
`backend/Dockerfile` (drift yang disengaja, lihat `UPDATE-2026-10-26.md`).

## Deploy dev8 — 2026-10-26 #16 (hapus Nama Safety Vendor dari template import Pekerja)

**Jenis:** backend + frontend · **Server:** `deploy@10.126.237.78`

### Perubahan

| Area | Perubahan |
|---|---|
| Backend | `PekerjaController::downloadTemplate` — template **Vendor** dari 4 kolom → **3 kolom** (`Nama`, `Tanggal Lahir (Cth Tanggal/Bulan/Tahun, 17/02/2004)`, `Nama Vendor`); header `Nama Safety Vendor` dihapus. Template Karyawan tetap 3 kolom |
| Frontend | `DataPekerjaPage` — keterangan format import jadi "Vendor (3 kolom)"; `PanduanPage` — meta tab & judul tabel jadi "3 Kolom", baris kolom D (`Nama Safety Vendor`) dihapus |
| Test | `test_comprehensive_e2e.php` — komentar `4.1 Template Vendor (3 columns)` |

> Mapping header `Nama Safety Vendor` di `importPekerja` **dipertahankan** agar file
> lama 4 kolom tetap bisa diimpor (kompatibilitas mundur).

### File yang di-deploy

| File | MD5 (lokal = server) |
|---|---|
| `backend/src/Modules/FitToWork/PekerjaController.php` | `98ed279fefdd072a9ffa1d3467060d7d` |
| `backend/test_comprehensive_e2e.php` | `35caed3c5720bcc5467382893b4b5ce2` |
| `index.html` | `a89fc49080569639769906f92d15a9a7` |
| `assets/index-3w-lSpLk.js` | `43b659412d69f094c487b57d80976fc0` |

`assets/index-BxEpzgsC.css` tidak berubah. Bundle lama `index-OutAJr3U.js` dihapus.
Tanpa migrasi DB, tanpa restart Apache.

### Backup & rollback

Backup di `backend\deploy_backup\20261026_2_predeploy\`: `index.html`,
`index-OutAJr3U.js`, `PekerjaController.php`, `test_comprehensive_e2e.php`.

```cmd
set R=C:\server\Apache24\htdocs\ehfs
set B=%R%\backend\deploy_backup\20261026_2_predeploy
copy /Y "%B%\index.html" "%R%\index.html"
copy /Y "%B%\index-OutAJr3U.js" "%R%\assets\index-OutAJr3U.js"
del /Q "%R%\assets\index-3w-lSpLk.js"
copy /Y "%B%\PekerjaController.php" "%R%\backend\src\Modules\FitToWork\PekerjaController.php"
copy /Y "%B%\test_comprehensive_e2e.php" "%R%\backend\test_comprehensive_e2e.php"
```

### Hasil verifikasi

| Uji | Hasil |
|---|---|
| MD5 2 file backend + `index.html` + bundle JS lokal vs server (`certutil`) | identik ✓ |
| `php -l` 2 file backend di server | No syntax errors ✓ |
| `GET /pekerja/template?tipe=vendor` | 200, 8.561 B; header = `Nama` / `Tanggal Lahir (...) ` / `Nama Vendor` — tanpa `Nama Safety Vendor` ✓ |
| `GET /pekerja/template?tipe=karyawan` | 200, 8.526 B, 3 kolom tetap ✓ |
| Import file 3 kolom (probe) | `imported:1`, `nama_safety_vendor` = NULL; baris probe dihapus → total pekerja 24 ✓ |
| `/ehfs/`, deep link (login, select-module, fittowork, pekerja, kesehatan, rekap, panduan) | 200 ✓ |
| `/ehfs/api/health`, `/ehfs/api/docs`, 6 endpoint terautentikasi | 200 ✓ |
| `assets/index-OutAJr3U.js`, `assets/nope.js` | 404 ✓ |
| `/ehfs/backend/.env` | 403 ✓ |
| Bundle JS memuat "Vendor (3 kolom)", tidak lagi "Vendor (4 kolom)" | ✓ |
| Apache `error_log` | tanpa PHP warning/fatal ✓ |

### Snapshot Ventoy

`/run/media/dika/Ventoy/ehfs/` disinkronkan ulang — 76 file identik dengan server,
sisa drift tetap hanya `Database.php` dan `Dockerfile`.

## Deploy dev8 — 2026-10-28 #17 (perbaikan auth login/profil + sinkron PHP 8.5.12)

**Commit:** `e79fc1d` (merge `76add88`, `d496f9b`, `8979d5f`) · **Jenis:** backend + frontend
· **Server:** `deploy@10.126.237.78` · PHP server sudah **8.5.12**

### Perubahan yang di-deploy

| Area | Perubahan |
|---|---|
| Backend | `AuthController::login` — `(string)` cast pada `nama_lengkap`/`password`, alias `username`, `$user['password'] ?? ''` |
| Backend | `AuthController::updateProfile` — dua jalur `UPDATE`; tanpa password tidak menyentuh kolom `password` (memperbaiki 500 `Undefined array key "password"`) |
| Backend | `composer.json` — deskripsi → PHP 8.5 |
| Frontend | `LoginPage` — pesan error dari `error.message` (fallback `detail`) |
| Test | `test_comprehensive_e2e.php` — assertion email profil jadi `master@sinarmas.test` |

> Tidak ada perubahan skema DB dan tidak ada perubahan modul Fit to Work.

### File yang di-deploy

| File | MD5 (lokal = server) |
|---|---|
| `backend/src/Modules/Shared/AuthController.php` | `450fffef0145e933fdfb2ee5b96c0882` |
| `backend/test_comprehensive_e2e.php` | `af83c70ab9cb609ce9e50d9dbbf256e4` |
| `backend/composer.json` | `b1bde9af6f31529721a52ae565abc196` |
| `index.html` | `d108b1720d913977e7cf082cf4c1b110` |
| `assets/index-XCBkP8Kj.js` | `b6d302a16ef372411e8a189ff33422cd` |

`assets/index-BxEpzgsC.css` tidak berubah. Bundle lama `index-3w-lSpLk.js` dihapus.
Tanpa restart Apache (opcache revalidate 2 s).

### Backup & rollback

Backup di `backend\deploy_backup\20261028_predeploy\`: `index.html`,
`index-3w-lSpLk.js`, `AuthController.php`, `test_comprehensive_e2e.php`, `composer.json`.

```cmd
set R=C:\server\Apache24\htdocs\ehfs
set B=%R%\backend\deploy_backup\20261028_predeploy
copy /Y "%B%\index.html" "%R%\index.html"
copy /Y "%B%\index-3w-lSpLk.js" "%R%\assets\index-3w-lSpLk.js"
del /Q "%R%\assets\index-XCBkP8Kj.js"
copy /Y "%B%\AuthController.php" "%R%\backend\src\Modules\Shared\AuthController.php"
copy /Y "%B%\test_comprehensive_e2e.php" "%R%\backend\test_comprehensive_e2e.php"
copy /Y "%B%\composer.json" "%R%\backend\composer.json"
```

### Hasil verifikasi

| Uji | Hasil |
|---|---|
| MD5 3 file backend + `index.html` + bundle JS lokal vs server (`certutil`) | identik ✓ |
| `php -l` 2 file backend di server | No syntax errors ✓ |
| Header `Server` | `Apache/2.4.68 (Win64) PHP/8.5.12` ✓ |
| `/ehfs/`, deep link (login, select-module, fittowork, pekerja, kesehatan, rekap, panduan) | 200 ✓ |
| `/ehfs/api/health`, `/ehfs/api/docs` | 200 ✓ |
| `assets/index-3w-lSpLk.js`, `assets/nope.js` | 404 ✓ |
| `/ehfs/backend/.env` | 403 ✓ |
| Login `PPKK` (token 280 char) + 6 endpoint terautentikasi | 200 ✓ |
| `PUT /api/auth/profile` tanpa password | **200** — bug lama 500 hilang ✓ |
| Re-login setelah update profil | 200, token 280 char ✓ |
| `GET /pekerja/template?tipe=vendor` | 200, 8.561 B, 3 kolom ✓ |
| Apache `error_log` | tanpa PHP warning/fatal/notice ✓ |

### Snapshot USB

Snapshot source code terbaru dibuat di **`/run/media/dika/DC78-8938/ehfs/`**
(7,3 MB, 186 file termasuk `backend/vendor/`): 76 file identik dengan server,
`.env` disalin dari server, drift tetap hanya `Database.php` dan `Dockerfile`.
Catatan snapshot: `UPDATE-2026-10-28.md`.
