#!/usr/bin/env bash
# ==============================================================================
# SINARMAS EHFS: 1-SCRIPT NATIVE LOCAL INITIALIZER (WINDOWS / APACHE)
# Port: 8821
# Database: MSSQL Server Lokal (Non-SA User)
# 100% Native - Bebas Docker
# ==============================================================================
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${BOLD}${CYAN}==================================================================${NC}"
echo -e "${BOLD}${CYAN}     SINARMAS EHFS: LOCAL APACHE SETUP (PORT 8821)               ${NC}"
echo -e "${BOLD}${CYAN}     100% Native (Tanpa Docker) - Database MSSQL Lokal          ${NC}"
echo -e "${BOLD}${CYAN}==================================================================${NC}"

PROJECT_DIR="$(pwd)"
OUTPUT_DIR="${PROJECT_DIR}/apache_ehfs"
TARGET_PORT="8821"

# 1. Konfigurasi Database Lokal (Non-SA User)
echo -e "\n${BOLD}${BLUE}[1/4] Menyiapkan Konfigurasi Database Lokal (.env)...${NC}"
DEFAULT_DB_HOST="127.0.0.1"
DEFAULT_DB_PORT="1433"
DEFAULT_DB_NAME="sinarmas_integrated"
DEFAULT_DB_USER="ehfs_app"
DEFAULT_DB_PASS="EhfsPass2026!Strong"

# Tulis backend/.env
mkdir -p "${PROJECT_DIR}/backend"
cat << EOF > "${PROJECT_DIR}/backend/.env"
# ==============================================================================
# Konfigurasi Database MSSQL Lokal (Native Host)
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

# Juga buat file .env di root
cp "${PROJECT_DIR}/backend/.env" "${PROJECT_DIR}/.env"

echo -e "${GREEN}✓ Konfigurasi database tersimpan di backend/.env:${NC}"
echo -e "  - Host MSSQL : ${BOLD}${DEFAULT_DB_HOST}:${DEFAULT_DB_PORT}${NC}"
echo -e "  - Database   : ${BOLD}${DEFAULT_DB_NAME}${NC}"
echo -e "  - User Non-SA: ${BOLD}${DEFAULT_DB_USER}${NC}"

# 2. Build Frontend
echo -e "\n${BOLD}${BLUE}[2/4] Menyiapkan File Frontend (React + Vite)...${NC}"
if command -v npm &> /dev/null; then
    echo "Menjalankan npm run build..."
    (cd "${PROJECT_DIR}/frontend" && npm run build)
elif [ -d "${PROJECT_DIR}/frontend/dist" ]; then
    echo -e "${YELLOW}npm tidak terdeteksi di shell ini, menggunakan bundel produksi yang sudah tersedia di frontend/dist.${NC}"
else
    echo -e "${YELLOW}Menyiapkan file statis frontend...${NC}"
fi

# 3. Assembling Paket Lengkap Apache (Port 8821)
echo -e "\n${BOLD}${BLUE}[3/4] Mengemas Folder Siap Pakai untuk Apache (${OUTPUT_DIR})...${NC}"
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

echo -e "${GREEN}✓ Folder '${OUTPUT_DIR}' berhasil dibuat.${NC}"

# 4. Deteksi XAMPP di Windows jika ada
echo -e "\n${BOLD}${BLUE}[4/4] Pengaturan Apache Port ${TARGET_PORT}...${NC}"
XAMPP_HTDOCS="/c/xampp/htdocs"
XAMPP_CONF="/c/xampp/apache/conf/httpd.conf"

if [ -d "$XAMPP_HTDOCS" ]; then
    echo -e "${CYAN}Deteksi: XAMPP Windows ditemukan di C:\\xampp!${NC}"
    read -r -p "Salin otomatis ke C:\\xampp\\htdocs\\ehfs ? [y/N]: " CONFIRM_XAMPP
    if [[ "$CONFIRM_XAMPP" =~ ^[Yy]$ ]]; then
        mkdir -p "${XAMPP_HTDOCS}/ehfs"
        cp -r "${OUTPUT_DIR}/"* "${XAMPP_HTDOCS}/ehfs/"
        echo -e "${GREEN}✓ Aplikasi disalin ke C:\\xampp\\htdocs\\ehfs${NC}"
    fi

    if [ -f "$XAMPP_CONF" ]; then
        if ! grep -q "Listen ${TARGET_PORT}" "$XAMPP_CONF"; then
            echo -e "\n${YELLOW}Menambahkan port ${TARGET_PORT} ke C:\\xampp\\apache\\conf\\httpd.conf...${NC}"
            echo -e "\n# Sinarmas EHFS Port\nListen ${TARGET_PORT}" >> "$XAMPP_CONF"
            echo -e "${GREEN}✓ 'Listen ${TARGET_PORT}' berhasil ditambahkan ke httpd.conf XAMPP.${NC}"
        fi
    fi
fi

echo -e "\n${BOLD}${GREEN}==================================================================${NC}"
echo -e "${BOLD}${GREEN}        🚀 PAKET NATIVE LOKAL BERHASIL DISIAPKAN!                ${NC}"
echo -e "${BOLD}${GREEN}==================================================================${NC}"
echo -e "Seluruh file aplikasi siap dijalankan di folder:"
echo -e "${BOLD}${YELLOW}${OUTPUT_DIR}/${NC}"
echo -e "\n${BOLD}Cara Menjalankan di Apache Windows (XAMPP):${NC}"
echo -e "1. Salin/drag folder ${BOLD}apache_ehfs${NC} ke dalam ${BOLD}C:\\\\xampp\\\\htdocs\\\\${NC} (atau drag seluruh isinya langsung ke htdocs)."
echo -e "2. Pada file ${BOLD}C:\\\\xampp\\\\apache\\\\conf\\\\httpd.conf${NC}, tambahkan baris:"
echo -e "   ${BOLD}Listen ${TARGET_PORT}${NC}"
echo -e "3. Nyalakan modul Apache di XAMPP Control Panel."
echo -e "4. Buka browser Anda di:"
echo -e "   ${BOLD}${CYAN}👉 http://localhost:${TARGET_PORT}/${NC}"
echo -e "\n${BOLD}Database MSSQL Lokal:${NC}"
echo -e "Pastikan Anda sudah menjalankan script ${BOLD}setup_dedicated_user.sql${NC} di MSSQL Anda."
echo -e "Koneksi backend tersambung ke MSSQL di 127.0.0.1:1433 dengan user non-SA [ehfs_app]."
echo -e "==================================================================\n"
