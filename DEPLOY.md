# Panduan Deploy — Fit to Work (EHFS Sinarmas)

Panduan lengkap untuk mendeploy aplikasi **Fit to Work** ke server produksi
(Windows + Apache + PHP 8.3 + SQL Server).

> Ringkasan arsitektur: React SPA di-serve Apache dari `/ehfs/`, backend
> PHP di-serve lewat alias `/ehfs/api/` (serta `/ehfs/fittowork/api/` untuk kompatibilitas).
> Database SQL Server bernama `fittowork_db`, dimiliki user `fittowork_user` (bukan `sa`).

---

## 1. Prasyarat Server

| Komponen | Versi / Catatan |
|---|---|
| Windows Server | — |
| Apache | 2.4.x (Win64) |
| PHP | **8.3, Thread-Safe (TS), x64** — wajib TS karena dipakai sebagai modul Apache |
| SQL Server | 2019 / 2022 |
| Node.js | 20+ — **hanya untuk build**, tidak perlu di server produksi |

### Ekstensi PHP yang wajib aktif
`sqlsrv`, `pdo_sqlsrv`, `curl`, `openssl`, `mbstring`, `fileinfo`, `zip`

### ODBC Driver
`ODBC Driver 17 / 18 for SQL Server` (dipakai fallback koneksi).

---

## 2. Struktur Direktori Target

```
C:\server\
├── Apache24\
│   └── htdocs\
│       └── ehfs\                   <- hasil build frontend (dist/)
│           ├── index.html
│           ├── assets\
│           ├── *.png / *.svg
│           └── backend\            <- source PHP
│               ├── .env
│               ├── public\         (index.php, .htaccess)
│               ├── src\
│               └── vendor\
└── php\                            <- PHP 8.3 TS x64
```

> **PENTING:** saat menyalin hasil build frontend, **JANGAN hapus folder `backend\`**.

---

## 3. Database

1. Jalankan `dump.sql` (membuat database `fittowork_db` + tabel + seed data).
2. Jalankan `set_owner_fittowork.sql` (membuat login `fittowork_user` dan
   menjadikannya pemilik database; melepas `sa`).
3. **Ganti password** `fittowork_user` untuk produksi.

```cmd
sqlcmd -S localhost -E -C -i dump.sql
sqlcmd -S localhost -E -C -i set_owner_fittowork.sql
```

---

## 4. Konfigurasi `backend/.env`

Salin `backend/.env.example` menjadi `.env`, lalu isi nilai produksi:

```ini
DB_HOST=localhost
DB_PORT=1433
DB_NAME=fittowork_db
DB_USER=fittowork_user
DB_PASSWORD=<password_kuat>

JWT_SECRET_KEY=<string_random_panjang>
JWT_ALGORITHM=HS256
JWT_ACCESS_EXPIRE_MINUTES=480

CORS_ALLOWED_ORIGINS=http://domain-perusahaan.example

# Served at http://host/ehfs/fittowork/  -> APP_BASE_PATH=/ehfs/fittowork
# Served at http://host/            -> APP_BASE_PATH=   (kosongkan)
APP_BASE_PATH=/ehfs/fittowork

UPLOAD_DIR=inspeksi_temuan
```

---

## 5. Konfigurasi Apache

Tambahkan blok dari `deploy/apache-fittowork.conf` ke
`C:\server\Apache24\conf\httpd.conf` (atau include sebagai `conf/extra/`).

Yang penting di blok tersebut:
- **`LoadFile` dependensi PHP** — mencegah `php_curl.dll` gagal load di Windows.
- **HTTP Redirect (Tanpa SSL)** — root `/` dan `/fittowork` otomatis di-redirect ke `http://<host>/ehfs/fittowork/` (menggunakan HTTP biasa, tidak perlu sertifikat SSL).
- **`Alias /ehfs/fittowork/api`** → `backend/public` dengan **`AllowOverride All`**.
- **SPA fallback** — deep link frontend tetap memuat `index.html`, tapi asset
  yang tidak ada tetap **404** (bukan disajikan sebagai HTML).

---

## 6. Konfigurasi PHP

Terapkan directive dari `deploy/php.ini.directives` ke `C:\server\php\php.ini`.

Poin krusial: urutan ekstensi — **`extension=php_openssl.dll` harus sebelum
`extension=php_curl.dll`**, dan jangan biarkan `extension=curl` telanjang di
baris awal (gagal resolve di Windows Apache).

---

## 7. Build & Deploy Frontend

### 7a. Build (di mesin build)
```bash
cd frontend
npm ci
npm run build          # menghasilkan frontend/dist/
```

### 7b. Deploy
Salin isi `frontend/dist/` ke `C:\server\Apache24\htdocs\ehfs\fittowork\`
(pertahankan folder `backend/`). Buang folder `assets/` lama agar bundle usang
tidak tertinggal.

```cmd
rmdir /S /Q C:\server\Apache24\htdocs\ehfs\fittowork\assets
xcopy frontend\dist\* C:\server\Apache24\htdocs\ehfs\fittowork\ /E /I /Y
```

### 7c. Restart Apache
```cmd
C:\server\Apache24\bin\httpd.exe -t
net stop Apache2.4 && net start Apache2.4
```

---

## 8. Verifikasi Pasca-Deploy

```cmd
:: Frontend
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/login
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/select-module
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/fittowork

:: Gambar (harus 200, bukan 404)
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/Logo_Sinarmas_Agribusiness_Food.png

:: API
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/api/health
curl -s -o NUL -w "%{http_code}" http://localhost/ehfs/docs
curl -s -X POST http://localhost/ehfs/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"nama_lengkap\":\"superadmin\",\"password\":\"password\"}"
```

Checklist:
- [ ] `/ehfs/` dan deep link (`/ehfs/login`, `/ehfs/select-module`, `/ehfs/fittowork`) → 200
- [ ] Semua gambar ter-load (logo, ikon menu)
- [ ] `/ehfs/api/health` → 200 `{"status":"ok"}`
- [ ] `/ehfs/docs` menampilkan Swagger UI lengkap
- [ ] Login mengarahkan ke `/ehfs/select-module` dan memilih modul ke `/ehfs/fittowork`
- [ ] Data Rekap / Pekerja tampil
- [ ] Tombol **Export** mengunduh Excel sesuai filter
- [ ] `logs/error_log` bersih dari warning PHP

---

## 9. Troubleshooting (masalah yang pernah terjadi)

| Gejala | Penyebab | Solusi |
|---|---|---|
| Startup log: `Unable to load dynamic library 'php_curl.dll'` | `libssh2.dll` dll tidak ada di `Apache24\bin` | Tambah `LoadFile "C:/server/php/libssh2.dll"` (lihat `apache-fittowork.conf`) |
| Halaman blank / routing 404 saat refresh | SPA fallback belum ada | Tambah blok `RewriteRule` SPA |
| Gambar tidak muncul | Path `src="/img.png"` root-absolute padahal app di subpath | Gunakan `` `${import.meta.env.BASE_URL}img.png` `` |
| `/api/docs` blank / spec gagal dimuat | Path spec root-absolute | Backend hitung base dari `APP_BASE_PATH` |
| `SQLSTATE[08001] ... target machine actively refused` | SQL Server belum selesai start | Tunggu service `MSSQLSERVER` siap |
| `Ah01630: client denied` | `AllowOverride` salah / permission | Pastikan `AllowOverride All` pada `backend/public` |
| Bundle lama masih ter-load | Browser cache | Hard refresh (Ctrl+F5); pastikan `assets/` lama dihapus |

---

## 10. Catatan Penting

- **Jangan commit `.env` asli** — sudah ada di `.gitignore`. Gunakan `.env.example`.
- **Ganti `JWT_SECRET_KEY`** di produksi (nilai dev di contoh **tidak aman**).
- **Ganti password `fittowork_user`** di produksi.
- `sa` masih sysadmin di level server (tidak bisa dicabut dari level database),
  tetapi `fittowork_db` **dimiliki `fittowork_user`** dan aplikasi tidak memakai `sa`.
