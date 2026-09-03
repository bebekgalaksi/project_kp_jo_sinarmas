#!/usr/bin/env bash
# ==============================================================================
# SINARMAS EHFS: 1-SCRIPT APACHE STANDALONE INITIALIZER (WINDOWS / PORT 8821)
# 100% Native Lokal - Bebas Docker - Bebas XAMPP
# Database: MSSQL Server Lokal (User Non-SA)
# ==============================================================================
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${BOLD}${CYAN}==================================================================${NC}"
echo -e "${BOLD}${CYAN}  SINARMAS EHFS: APACHE STANDALONE WINDOWS INITIALIZER (PORT 8821) ${NC}"
echo -e "${BOLD}${CYAN}  100% Native Lokal - Database MSSQL Lokal (Non-SA User)          ${NC}"
echo -e "${BOLD}${CYAN}==================================================================${NC}"

PROJECT_DIR="$(pwd)"
OUTPUT_DIR="${PROJECT_DIR}/apache_ehfs"
TARGET_PORT="8821"

# 1. Konfigurasi Database Lokal (Non-SA User)
echo -e "\n${BOLD}${BLUE}[1/4] Menyiapkan Konfigurasi Database MSSQL Lokal (.env)...${NC}"
DEFAULT_DB_HOST="127.0.0.1"
DEFAULT_DB_PORT="1433"
DEFAULT_DB_NAME="sinarmas_integrated"
DEFAULT_DB_USER="ehfs_app"
DEFAULT_DB_PASS="EhfsPass2026!Strong"

# Tulis file backend/.env
mkdir -p "${PROJECT_DIR}/backend"
cat << EOF > "${PROJECT_DIR}/backend/.env"
# ==============================================================================
# Konfigurasi Database MSSQL Lokal (Native Windows)
# ==============================================================================
DB_HOST=${DEFAULT_DB_HOST}
DB_PORT=${DEFAULT_DB_PORT}
DB_NAME=${DEFAULT_DB_NAME}
DB_USER=${DEFAULT_DB_USER}
DB_PASSWORD=${DEFAULT_DB_PASS}

# JWT Secret Key
SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated
JWT_SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated
JWT_SECRET=sinarmas_super_secret_jwt_key_2026_integrated

# Port
PORT=${TARGET_PORT}
FRONTEND_PORT=${TARGET_PORT}
EOF

# Sinkronkan ke root .env
cp "${PROJECT_DIR}/backend/.env" "${PROJECT_DIR}/.env"

echo -e "${GREEN}✓ Konfigurasi database tersimpan di backend/.env:${NC}"
echo -e "  - Host MSSQL : ${BOLD}${DEFAULT_DB_HOST}:${DEFAULT_DB_PORT}${NC}"
echo -e "  - Database   : ${BOLD}${DEFAULT_DB_NAME}${NC}"
echo -e "  - User Non-SA: ${BOLD}${DEFAULT_DB_USER}${NC}"

# 2. Build Frontend
echo -e "\n${BOLD}${BLUE}[2/4] Memeriksa Bundel Frontend (React + Vite)...${NC}"
if command -v npm &> /dev/null; then
    echo "Menjalankan npm run build..."
    (cd "${PROJECT_DIR}/frontend" && npm run build)
elif [ -d "${PROJECT_DIR}/frontend/dist" ]; then
    echo -e "${GREEN}✓ Menggunakan bundel produksi yang sudah siap di frontend/dist.${NC}"
fi

# 3. Mengemas Paket Siap Drag-and-Drop untuk Apache Standalone
echo -e "\n${BOLD}${BLUE}[3/4] Mengemas Folder Aplikasi Siap Pakai (${OUTPUT_DIR})...${NC}"
rm -rf "$OUTPUT_DIR"
mkdir -p "$OUTPUT_DIR"

# Salin frontend build & .htaccess
cp -r "${PROJECT_DIR}/frontend/dist/"* "$OUTPUT_DIR/"
if [ -f "${PROJECT_DIR}/frontend/public/.htaccess" ]; then
    cp "${PROJECT_DIR}/frontend/public/.htaccess" "$OUTPUT_DIR/.htaccess"
fi

# Salin backend PHP & file .env
mkdir -p "$OUTPUT_DIR/backend"
cp -r "${PROJECT_DIR}/backend/src" "$OUTPUT_DIR/backend/"
cp -r "${PROJECT_DIR}/backend/vendor" "$OUTPUT_DIR/backend/"
cp -r "${PROJECT_DIR}/backend/public" "$OUTPUT_DIR/backend/"
cp "${PROJECT_DIR}/backend/composer.json" "$OUTPUT_DIR/backend/"
cp "${PROJECT_DIR}/backend/composer.lock" "$OUTPUT_DIR/backend/"
cp "${PROJECT_DIR}/backend/.env" "$OUTPUT_DIR/backend/.env"

echo -e "${GREEN}✓ Folder paket siap pakai '${OUTPUT_DIR}' berhasil dibuat.${NC}"

# 4. Deteksi Apache Standalone (C:\Apache24)
echo -e "\n${BOLD}${BLUE}[4/4] Pengaturan Apache Standalone Windows...${NC}"
APACHE_WIN_DEFAULT="/c/Apache24"
APACHE_HTDOCS="${APACHE_WIN_DEFAULT}/htdocs"
APACHE_CONF="${APACHE_WIN_DEFAULT}/conf/httpd.conf"

# Buat file konfigurasi port 8821 otomatis
cat << 'EOF' > "${PROJECT_DIR}/httpd-ehfs-port8821.conf"
# ==============================================================================
# Konfigurasi Apache Standalone Port 8821 untuk Sinarmas EHFS
# ==============================================================================
Listen 8821

<VirtualHost *:8821>
    ServerName localhost
    DocumentRoot "C:/Apache24/htdocs"

    <Directory "C:/Apache24/htdocs">
        Options Indexes FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
EOF
echo -e "${GREEN}✓ File konfigurasi '${PROJECT_DIR}/httpd-ehfs-port8821.conf' berhasil dibuat.${NC}"

# Cek apakah C:\Apache24 terdeteksi di Windows
if [ -d "$APACHE_HTDOCS" ]; then
    echo -e "${CYAN}Deteksi: Apache Standalone ditemukan di C:\\\\Apache24!${NC}"
    read -r -p "Salin otomatis isi aplikasi ke C:\\Apache24\\htdocs ? [y/N]: " CONFIRM_COPY
    if [[ "$CONFIRM_COPY" =~ ^[Yy]$ ]]; then
        cp -r "${OUTPUT_DIR}/"* "${APACHE_HTDOCS}/"
        echo -e "${GREEN}✓ Seluruh file aplikasi berhasil disalin ke C:\\\\Apache24\\\\htdocs\\\\${NC}"
    fi

    if [ -f "$APACHE_CONF" ]; then
        if ! grep -q "Listen ${TARGET_PORT}" "$APACHE_CONF"; then
            echo -e "\n# Sinarmas EHFS Port\nListen ${TARGET_PORT}" >> "$APACHE_CONF"
            echo -e "${GREEN}✓ 'Listen ${TARGET_PORT}' ditambahkan ke C:\\\\Apache24\\\\conf\\\\httpd.conf${NC}"
        fi
        # Pastikan mod_rewrite aktif
        sed -i 's/^#LoadModule rewrite_module/LoadModule rewrite_module/' "$APACHE_CONF" 2>/dev/null || true
    fi
fi

echo -e "\n${BOLD}${GREEN}==================================================================${NC}"
echo -e "${BOLD}${GREEN}      🚀 PAKET APACHE STANDALONE SIAP DIGUNAKAN!                ${NC}"
echo -e "${BOLD}${GREEN}==================================================================${NC}"
echo -e "Folder aplikasi siap pakai berada di:"
echo -e "${BOLD}${YELLOW}${OUTPUT_DIR}/${NC}"
echo -e "\n${BOLD}Cara Menjalankan di Apache Standalone Windows (C:\\\\Apache24):${NC}"
echo -e "1. Salin/drag seluruh isi folder ${BOLD}apache_ehfs/${NC} ke dalam ${BOLD}C:\\\\Apache24\\\\htdocs\\\\${NC}."
echo -e "2. Buka file ${BOLD}C:\\\\Apache24\\\\conf\\\\httpd.conf${NC}, pastikan baris berikut ada:"
echo -e "   ${CYAN}Listen ${TARGET_PORT}${NC}"
echo -e "   ${CYAN}LoadModule rewrite_module modules/mod_rewrite.so${NC}"
echo -e "   Di bagian <Directory \"C:/Apache24/htdocs\">, ubah menjadi: ${CYAN}AllowOverride All${NC}"
echo -e "3. Jalankan Apache Standalone (di CMD Administrator):"
echo -e "   ${YELLOW}C:\\\\Apache24\\\\bin\\\\httpd.exe${NC}"
echo -e "4. Buka browser Anda di:"
echo -e "   ${BOLD}${CYAN}👉 http://localhost:${TARGET_PORT}/${NC}"
echo -e "==================================================================\n"
