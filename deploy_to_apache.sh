#!/usr/bin/env bash
# ==============================================================================
# Script Otomatis Deploy Sinarmas EHFS ke Apache di CachyOS / Arch Linux
# ==============================================================================
set -e

# Warna terminal
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m' # No Color

echo -e "${BOLD}${BLUE}==================================================================${NC}"
echo -e "${BOLD}${BLUE}   DEVOPS AUTOMATION: DEPLOY SINARMAS EHFS TO APACHE (CACHYOS)   ${NC}"
echo -e "${BOLD}${BLUE}==================================================================${NC}"

# 1. Pastikan script dijalankan sebagai root / sudo
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}[ERROR] Script ini membutuhkan hak akses root untuk mengonfigurasi Apache & PHP.${NC}"
    echo -e "${YELLOW}Silakan jalankan kembali dengan: sudo ./deploy_to_apache.sh${NC}"
    exit 1
fi

PROJECT_DIR="$(pwd)"
HTTPD_CONF="/etc/httpd/conf/httpd.conf"
PHP_INI="/etc/php/php.ini"
TARGET_DIR="/srv/http"

# 2. Pastikan paket yang dibutuhkan terinstall
echo -e "\n${BLUE}[1/6] Memeriksa & menginstall paket pendukung di CachyOS...${NC}"
pacman -S --needed --noconfirm php-dblib apache php-apache

# 3. Konfigurasi /etc/php/php.ini (Aktifkan PDO DBLIB)
echo -e "\n${BLUE}[2/6] Mengonfigurasi driver database di ${PHP_INI}...${NC}"
if grep -q ";extension=pdo_dblib" "$PHP_INI"; then
    sed -i 's/;extension=pdo_dblib/extension=pdo_dblib/' "$PHP_INI"
    echo -e "${GREEN}✓ Ekstensi pdo_dblib berhasil diaktifkan.${NC}"
elif ! grep -q "extension=pdo_dblib" "$PHP_INI"; then
    echo "extension=pdo_dblib" >> "$PHP_INI"
    echo -e "${GREEN}✓ Ekstensi pdo_dblib ditambahkan ke php.ini.${NC}"
else
    echo -e "${GREEN}✓ Ekstensi pdo_dblib sudah aktif.${NC}"
fi

# 4. Konfigurasi /etc/httpd/conf/httpd.conf (mod_rewrite, AllowOverride, mod_php)
echo -e "\n${BLUE}[3/6] Mengonfigurasi Apache HTTPD (${HTTPD_CONF})...${NC}"

# Backup httpd.conf jika belum ada backup
if [ ! -f "${HTTPD_CONF}.orig" ]; then
    cp "$HTTPD_CONF" "${HTTPD_CONF}.orig"
fi

# 1. Switch MPM to prefork (wajib untuk mod_php non-threadsafe di CachyOS/Arch)
sed -i 's/^LoadModule mpm_event_module/#LoadModule mpm_event_module/' "$HTTPD_CONF"
sed -i 's/^#LoadModule mpm_prefork_module/LoadModule mpm_prefork_module/' "$HTTPD_CONF"

# 2. Set ServerName localhost agar tidak warning
if ! grep -q "^ServerName" "$HTTPD_CONF"; then
    sed -i 's/#ServerName www.example.com:80/ServerName localhost:80/' "$HTTPD_CONF"
fi

# 3. Aktifkan mod_rewrite
sed -i 's/#LoadModule rewrite_module modules\/mod_rewrite.so/LoadModule rewrite_module modules\/mod_rewrite.so/' "$HTTPD_CONF"

# Ubah AllowOverride None menjadi AllowOverride All di dalam blok /srv/http
awk '
/<Directory "\/srv\/http">/ { in_dir=1 }
in_dir && /AllowOverride None/ { sub("AllowOverride None", "AllowOverride All"); in_dir=0 }
/<\/Directory>/ { in_dir=0 }
{ print }
' "$HTTPD_CONF" > "${HTTPD_CONF}.tmp" && mv "${HTTPD_CONF}.tmp" "$HTTPD_CONF"

# Pastikan DirectoryIndex membaca index.php
if grep -q "DirectoryIndex index.html" "$HTTPD_CONF" && ! grep -q "DirectoryIndex index.html index.php" "$HTTPD_CONF"; then
    sed -i 's/DirectoryIndex index.html/DirectoryIndex index.html index.php/' "$HTTPD_CONF"
fi

# Tambahkan modul PHP jika belum ada
if ! grep -q "LoadModule php_module modules/libphp.so" "$HTTPD_CONF"; then
    cat << 'EOF' >> "$HTTPD_CONF"

# --- PHP Module Support ---
LoadModule php_module modules/libphp.so
AddHandler php-script .php
Include conf/extra/php_module.conf
EOF
    echo -e "${GREEN}✓ Modul PHP berhasil ditambahkan ke httpd.conf.${NC}"
fi

# Uji sintaks Apache
apachectl configtest || true

# 5. Build Frontend React menggunakan Docker Node
echo -e "\n${BLUE}[4/6] Mengompilasi frontend React (Vite build)...${NC}"
docker run --rm -v "${PROJECT_DIR}/frontend:/app" -w /app node:22-alpine npm run build

# 6. Salin File ke /srv/http/
echo -e "\n${BLUE}[5/6] Menyalin seluruh file aplikasi ke ${TARGET_DIR}...${NC}"
mkdir -p "$TARGET_DIR"

# Salin frontend (dist + .htaccess)
cp -r frontend/dist/* "$TARGET_DIR/"
cp frontend/dist/.htaccess "$TARGET_DIR/"

# Salin backend
mkdir -p "$TARGET_DIR/backend"
cp -r backend/src "$TARGET_DIR/backend/"
cp -r backend/vendor "$TARGET_DIR/backend/"
cp -r backend/public "$TARGET_DIR/backend/"
cp backend/composer.json "$TARGET_DIR/backend/"
cp backend/composer.lock "$TARGET_DIR/backend/"

# Setup file .env di backend
if [ ! -f "$TARGET_DIR/backend/.env" ]; then
    if [ -f "${PROJECT_DIR}/.env" ]; then
        cp "${PROJECT_DIR}/.env" "$TARGET_DIR/backend/.env"
    else
        cat << 'EOF' > "$TARGET_DIR/backend/.env"
DB_HOST=127.0.0.1
DB_PORT=1433
DB_NAME=sinarmas_integrated
DB_USER=ehfs_app
DB_PASSWORD=EhfsPass2026!Strong
JWT_SECRET=rahasia_ehfs_2026_super_secure
EOF
    fi
    echo -e "${GREEN}✓ File konfigurasi .env dibuat di ${TARGET_DIR}/backend/.env.${NC}"
else
    echo -e "${YELLOW}ℹ File ${TARGET_DIR}/backend/.env sudah ada (tidak ditimpa agar konfigurasi DB aman).${NC}"
fi

# Pastikan DB_HOST menggunakan 127.0.0.1 bukan 'db' (karena Apache berjalan di host OS, bukan docker container)
if grep -q "^DB_HOST=db" "$TARGET_DIR/backend/.env" 2>/dev/null; then
    sed -i 's/^DB_HOST=db/DB_HOST=127.0.0.1/' "$TARGET_DIR/backend/.env"
    echo -e "${GREEN}✓ DB_HOST otomatis disesuaikan ke 127.0.0.1.${NC}"
fi

# Atur hak akses agar user http (Apache) bisa membaca & mengeksekusi
chown -R http:http "$TARGET_DIR"
chmod -R 755 "$TARGET_DIR"
chmod 600 "$TARGET_DIR/backend/.env"

# 7. Restart Apache Service
echo -e "\n${BLUE}[6/6] Menjalankan & me-restart layanan Apache (httpd)...${NC}"
systemctl enable httpd
systemctl restart httpd

# Verifikasi service aktif
if systemctl is-active --quiet httpd; then
    echo -e "${GREEN}✓ Apache httpd aktif dan berjalan normal!${NC}"
else
    echo -e "${RED}✗ Apache httpd gagal berjalan. Cek log dengan: journalctl -u httpd -n 20${NC}"
    exit 1
fi

echo -e "\n${BOLD}${GREEN}==================================================================${NC}"
echo -e "${BOLD}${GREEN}        🚀 DEPLOYMENT KE APACHE BERHASIL SEPENUHNYA!             ${NC}"
echo -e "${BOLD}${GREEN}==================================================================${NC}"
echo -e "Aplikasi Sinarmas EHFS kini dapat diakses di browser Anda:"
echo -e "${BOLD}${YELLOW}👉 http://localhost/${NC}"
echo -e "\n${BOLD}Informasi Konfigurasi Database:${NC}"
echo -e "File konfigurasi database tersimpan di: ${BOLD}${TARGET_DIR}/backend/.env${NC}"
echo -e "Untuk mengubah user MSSQL (non-SA) atau password, edit file tersebut:"
echo -e "  ${YELLOW}sudo nano ${TARGET_DIR}/backend/.env${NC}"
echo -e "Lalu restart Apache jika ada perubahan konfigurasi:"
echo -e "  ${YELLOW}sudo systemctl restart httpd${NC}"
echo -e "==================================================================\n"
