# Plan: Migrasi Deployment ke Windows Native (Apache + PHP + MSSQL)

> **Untuk eksekusi:** gunakan superpowers:executing-plans. Checklist `- [ ]` untuk tracking.

**Goal:** Memindahkan aplikasi Sinarmas Integrated dari Docker/Linux ke Windows 10/11 native, dengan Apache, PHP 8.3 (mod_php), dan MSSQL Server berjalan sebagai Windows services.

**Architecture:** Satu instance Apache 2.4 melayani frontend (static build React) sebagai DocumentRoot dan backend PHP via `Alias` + mod_rewrite. Database MSSQL 2022 Express lokal (localhost:1433), diakses via `pdo_sqlsrv` + ODBC Driver 18. Tidak ada cloudflared — akses LAN/internal saja.

**Tech Stack:** Apache 2.4 (Apache Lounge, VC++ 2015-2022), PHP 8.3 Thread-Safe x64, MSSQL Server 2022 Express, ODBC Driver 18, Node.js (untuk build frontend), Composer.

**Spec:** docker-compose.yml, backend/Dockerfile, frontend/httpd.conf, backend/public/index.php (semua perilaku saat ini = acuan).

## Global Constraints

- Windows 10/11 x64 standar
- PHP Thread-Safe + mod_php (`php8apache2_4.dll`)
- Database fresh dari `dump.sql` (715 baris, full schema), bukan migrasi data
- Akses LAN/internal saja, tanpa Cloudflare Tunnel
- Versi yang dipakai di Docker saat ini: PHP 8.3, MSSQL 2022, Apache 2.4, Node 22 — harus dipertahankan

---

### Task 1: Prasyarat Windows

- [ ] Install **Visual C++ Redistributable 2015-2022 x64** (`vc_redist.x64.exe`) — wajib untuk Apache Lounge & PHP
- [ ] Buat struktur folder:
  ```
  C:\Apache24\          → Apache
  C:\php\               → PHP 8.3 TS
  C:\apps\backend\      → kode backend
  C:\apps\frontend\     → dist frontend
  ```
- [ ] Aktifkan fitur: `Get-WindowsCapability -Online | ? Name -like '*OpenSSH*'` (opsional, untuk remote akses)
- [ ] Commit: tidak ada (setup OS)

### Task 2: Install MSSQL Server 2022 Express + ODBC Driver

- [ ] Download & install **SQL Server 2022 Express** (mode: default instance `MSSQLSERVER`, Mixed Mode authentication, set password `sa`)
- [ ] Install **Microsoft ODBC Driver 18 for SQL Server** (wajib untuk `pdo_sqlsrv`; connection string kode sudah pakai `TrustServerCertificate=1;Encrypt=0` jadi aman)
- [ ] Install **SSMS** (opsional tapi disarankan)
- [ ] Verifikasi service jalan: `Get-Service MSSQLSERVER` → Status `Running`; test koneksi: `sqlcmd -S localhost -U sa -P <password> -Q "SELECT @@VERSION"`
- [ ] Cek TCP/IP enabled di SQL Server Configuration Manager (port 1433)

### Task 3: Restore Database dari dump.sql

- [ ] Copy `dump.sql` ke server, lalu:
  ```powershell
  sqlcmd -S localhost -U sa -P <password> -i C:\apps\dump.sql
  ```
- [ ] Buat login aplikasi (jangan pakai `sa`):
  ```sql
  CREATE LOGIN sqladmin WITH PASSWORD = '<password-app>';
  USE sinarmas_integrated;
  CREATE USER sqladmin FOR LOGIN sqladmin;
  EXEC sp_addrolemember 'db_owner', 'sqladmin';
  ```
- [ ] Verifikasi: `sqlcmd -S localhost -U sqladmin -P ... -d sinarmas_integrated -Q "SELECT name FROM sys.tables"` → daftar tabel muncul

### Task 4: Install PHP 8.3 Thread-Safe

- [ ] Download **PHP 8.3 x64 Thread-Safe (zip)** dari windows.php.net, extract ke `C:\php`
- [ ] Copy `php.ini-development` → `php.ini`, lalu set:
  ```ini
  extension_dir = "ext"
  extension=php_sqlsrv_83_ts_x64.dll
  extension=php_pdo_sqlsrv_83_ts_x64.dll
  extension=php_fileinfo.dll        ; untuk mime_content_type() di index.php
  extension=php_mbstring.dll
  extension=php_openssl.dll
  upload_max_filesize = 60M         ; setara client_max_body_size 50M + margin
  post_max_size = 60M
  max_execution_time = 120
  date.timezone = "Asia/Jakarta"
  ```
- [ ] Verifikasi:
  ```powershell
  C:\php\php.exe -v
  C:\php\php.exe -m | findstr /i "sqlsrv fileinfo"
  ```

### Task 5: Install Apache 2.4 + Daftarkan sebagai Windows Service

- [ ] Download **Apache 2.4 x64 VS17 (Apache Lounge)**, extract ke `C:\Apache24`
- [ ] Edit `C:\Apache24\conf\httpd.conf`: pastikan `ServerRoot "C:/Apache24"`, `Listen 80`, `ServerName localhost:80`, dan module `mod_rewrite`, `mod_alias`, `mod_headers`, `mod_deflate` aktif (hilangkan `#`)
- [ ] Daftarkan service & jalankan:
  ```powershell
  C:\Apache24\bin\httpd.exe -k install -n "Apache2.4"
  C:\Apache24\bin\httpd.exe -k start -n "Apache2.4"
  ```
- [ ] Set service **Automatic** startup: `Set-Service Apache2.4 -StartupType Automatic`
- [ ] Verifikasi: buka `http://localhost` → halaman default Apache muncul

### Task 6: Deploy Kode Backend

- [ ] Copy isi folder `backend/` (src/, public/, composer.json — tanpa vendor) ke `C:\apps\backend`
- [ ] Install dependency (install Composer dulu dari getcomposer.org jika belum):
  ```powershell
  cd C:\apps\backend
  composer install --no-dev --optimize-autoloader
  ```
- [ ] Buat `C:\apps\backend\.env` (kode sudah load via phpdotenv dari `backend/.env` — tidak perlu SetEnv Apache):
  ```env
  DB_HOST=127.0.0.1
  DB_PORT=1433
  DB_NAME=sinarmas_integrated
  DB_USER=sqladmin
  DB_PASSWORD=<password-app>
  JWT_SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated
  JWT_ALGORITHM=HS256
  JWT_ACCESS_EXPIRE_MINUTES=480
  UPLOAD_DIR=inspeksi_temuan
  ```
- [ ] Buat folder upload & copy file statis bawaan (logo dll) dari `backend/inspeksi_temuan/`:
  ```powershell
  mkdir C:\apps\backend\inspeksi_temuan -Force
  # copy isi backend/inspeksi_temuan dari repo
  ```
- [ ] Beri write permission folder `inspeksi_temuan` untuk user service Apache (biasanya `NT AUTHORITY\SYSTEM` atau account service): `icacls C:\apps\backend\inspeksi_temuan /grant "NT AUTHORITY\SYSTEM:(OI)(CI)M" /T`
- [ ] Smoke test via PHP CLI: `C:\php\php.exe -r "require 'C:/apps/backend/vendor/autoload.php'; echo App\Config\Database::class . \" OK\";"`
- [ ] Commit: `-` (kode tidak berubah; hanya deployment)

### Task 7: Deploy Frontend & Konfigurasi Apache Vhost

- [ ] Build frontend (di mesin ini atau mesin dev):
  ```bash
  cd frontend && npm ci && npm run build   # hasilkan dist/
  ```
- [ ] Copy isi `dist/` ke `C:\apps\frontend\`
- [ ] Buat `C:\Apache24\conf\extra\httpd-sinarmas.conf` — **satu vhost untuk frontend + backend** (menggantikan proxy nginx/httpd.conf lama):
  (Config ada di file deploy/windows/httpd-sinarmas.conf)
- [ ] Include di `httpd.conf`: `Include conf/extra/httpd-sinarmas.conf`
- [ ] **Catatan penting:** `REQUEST_URI` di Apache tetap `/api/...` saat Alias+rewrite — router `index.php` (yang match `$uri === '/api/...'`) bekerja tanpa perubahan kode. Ini sudah dianalisis dari backend/public/index.php:41-45.
- [ ] Restart Apache: `C:\Apache24\bin\httpd.exe -k restart -n "Apache2.4"`

### Task 8: Windows Firewall

- [ ] Buka port 80 untuk LAN:
  ```powershell
  New-NetFirewallRule -DisplayName "Sinarmas HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
  ```
- [ ] **Jangan** buka port 1433 ke luar (DB lokal saja)
- [ ] Verifikasi akses dari PC lain di LAN: `http://<ip-windows>/`

### Task 9: Verifikasi End-to-End

- [ ] Health check: `curl http://localhost/api/health` → `{"status":"ok",...}`
- [ ] SPA route: buka `http://localhost/` → aplikasi React jalan; refresh di deep-link → tetap 200 (FallbackResource)
- [ ] Login: POST `/api/auth/login` dari UI → token JWT diterima
- [ ] CRUD: buat/ubah/hapus data inspeksi & fit-to-work dari UI
- [ ] Upload gambar temuan/maintenance → file muncul di `C:\apps\backend\inspeksi_temuan\` dan bisa diakses via `/static/inspeksi_temuan/<nama>`
- [ ] CORS: tidak lagi relevan (frontend & API satu origin) — tidak ada error konsol
- [ ] Reboot Windows → semua service (MSSQL, Apache2.4) hidup otomatis, aplikasi langsung jalan

### Task 10: Operasional & Hardening (Opsional tapi Disarankan)

- [ ] Backup otomatis DB: SQL script backup + Task Scheduler harian:
  ```powershell
  # Task Scheduler: sqlcmd -S localhost -U sa -P ... -Q "BACKUP DATABASE sinarmas_integrated TO DISK='C:\backups\sinarmas.bak' WITH INIT"
  ```
- [ ] Log rotasi: Apache error/access log di `C:\Apache24\logs` — konfigurasi `rotatelogs` atau rotasi mingguan
- [ ] Pindahkan `display_errors` PHP ke `Off` (production)
- [ ] Dokumentasikan: runbook berisi lokasi folder, kredensial (di password manager), dan prosedur restart service
- [ ] Hapus/tandai `docker-compose.yml`, `Dockerfile`, `frontend/nginx.conf`, `frontend/httpd.conf` sebagai deprecated (jangan dihapus dulu, agar rollback ke Docker masih bisa)

## Risiko & Catatan

| Risiko                                                   | Mitigasi                                                                                                                                              |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pdo_sqlsrv` gagal load (ODBC Driver belum terinstall) | Task 2 install ODBC Driver 18**sebelum** test koneksi; kode sudah fallback ke ODBC 18/17 (Database.php:36-60)                                   |
| Path Linux vs Windows (`/` vs `\`) di kode PHP       | PHP di Windows menerima`__DIR__` relatif dengan `\` otomatis; sudah dicek — kode pakai `__DIR__ . '/../inspeksi_temuan/'` yang aman di Windows |
| Apache service tidak bisa write folder upload            | Task 6 langkah`icacls`                                                                                                                              |
| Port 80 bentrok (IIS/WDS bawaan Windows)                 | Cek`netstat -ano \| findstr :80`, stop service IIS jika ada                                                                                          |
| `dump.sql` mengandung `CREATE DATABASE`?             | Cek isi dulu; jika tidak ada, buat DB manual sebelum restore                                                                                          |
