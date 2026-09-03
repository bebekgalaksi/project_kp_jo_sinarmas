#!/usr/bin/env bash
# ==============================================================================
# SINARMAS EHFS: 1-SCRIPT LOCAL INITIALIZER (WINDOWS / LOCAL)
# Port Frontend: 8821
# Database: MSSQL Lokal (Non-SA User)
# ==============================================================================
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${BOLD}${CYAN}==================================================================${NC}"
echo -e "${BOLD}${CYAN}     SINARMAS EHFS: 1-SCRIPT LOCAL INITIALIZER (PORT 8821)       ${NC}"
echo -e "${BOLD}${CYAN}==================================================================${NC}"

PROJECT_DIR="$(pwd)"
ENV_FILE="${PROJECT_DIR}/.env"

# 1. Konfigurasi Kredensial Database MSSQL Lokal (Non-SA)
echo -e "\n${BOLD}${BLUE}[1/3] Konfigurasi Database MSSQL Lokal (Non-SA User):${NC}"

# Nilai default
DEFAULT_DB_HOST="127.0.0.1"
DEFAULT_DB_PORT="1433"
DEFAULT_DB_NAME="sinarmas_integrated"
DEFAULT_DB_USER="ehfs_app"
DEFAULT_DB_PASS="EhfsPass2026!Strong"
FRONTEND_PORT="8821"

# Baca dari file .env yang ada jika sudah pernah diset
if [ -f "$ENV_FILE" ]; then
    CURRENT_DB_HOST=$(grep "^DB_HOST=" "$ENV_FILE" | cut -d '=' -f2- || echo "$DEFAULT_DB_HOST")
    CURRENT_DB_NAME=$(grep "^DB_NAME=" "$ENV_FILE" | cut -d '=' -f2- || echo "$DEFAULT_DB_NAME")
    CURRENT_DB_USER=$(grep "^DB_USER=" "$ENV_FILE" | cut -d '=' -f2- || echo "$DEFAULT_DB_USER")
    CURRENT_DB_PASS=$(grep "^DB_PASSWORD=" "$ENV_FILE" | cut -d '=' -f2- || echo "$DEFAULT_DB_PASS")
else
    CURRENT_DB_HOST="$DEFAULT_DB_HOST"
    CURRENT_DB_NAME="$DEFAULT_DB_NAME"
    CURRENT_DB_USER="$DEFAULT_DB_USER"
    CURRENT_DB_PASS="$DEFAULT_DB_PASS"
fi

# Tulis file .env untuk local
cat << EOF > "$ENV_FILE"
# ==============================================================================
# Environment Configuration (Local Setup)
# ==============================================================================
DB_HOST=${CURRENT_DB_HOST}
DB_PORT=${DEFAULT_DB_PORT}
DB_NAME=${CURRENT_DB_NAME}
DB_USER=${CURRENT_DB_USER}
DB_PASSWORD=${CURRENT_DB_PASS}

# JWT Secret Key
SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated
JWT_SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated

# Ports
FRONTEND_PORT=${FRONTEND_PORT}
EOF

echo -e "${GREEN}✓ File .env tersimpan:${NC}"
echo -e "  - Host Database : ${BOLD}${CURRENT_DB_HOST}:${DEFAULT_DB_PORT}${NC}"
echo -e "  - Database Name : ${BOLD}${CURRENT_DB_NAME}${NC}"
echo -e "  - User (Non-SA) : ${BOLD}${CURRENT_DB_USER}${NC}"
echo -e "  - Port Frontend : ${BOLD}${FRONTEND_PORT}${NC}"

# 2. Pilihan Mode Menjalankan Aplikasi
echo -e "\n${BOLD}${BLUE}[2/3] Pilih Cara Menjalankan Sistem:${NC}"
echo -e "  ${BOLD}1)${NC} ${GREEN}Docker (Sangat Direkomendasikan)${NC} -> Praktis 1-klik, tidak perlu install driver/Apache manual di Windows."
echo -e "  ${BOLD}2)${NC} ${YELLOW}Apache (XAMPP di Windows / Linux)${NC} -> Deploy langsung ke folder htdocs Apache."
echo ""
read -r -p "Pilihan Anda [1 atau 2, default 1]: " RUN_MODE
RUN_MODE=${RUN_MODE:-1}

if [ "$RUN_MODE" = "1" ]; then
    # Mode Docker
    echo -e "\n${BLUE}[3/3] Memulai layanan menggunakan Docker (Port ${FRONTEND_PORT})...${NC}"
    
    # Jika database berada di localhost Windows/mesin lokal, ganti DB_HOST menjadi host.docker.internal untuk container
    if [ "$CURRENT_DB_HOST" = "127.0.0.1" ] || [ "$CURRENT_DB_HOST" = "localhost" ]; then
        sed -i 's/^DB_HOST=.*/DB_HOST=host.docker.internal/' "$ENV_FILE"
    fi

    # Build dan jalankan frontend + backend
    docker compose up -d --build backend frontend

    echo -e "\n${BOLD}${GREEN}==================================================================${NC}"
    echo -e "${BOLD}${GREEN}  🚀 SINARMAS EHFS BERHASIL DIJALANKAN DI PORT ${FRONTEND_PORT}!       ${NC}"
    echo -e "${BOLD}${GREEN}==================================================================${NC}"
    echo -e "Buka aplikasi di browser Anda:"
    echo -e "${BOLD}${CYAN}👉 http://localhost:${FRONTEND_PORT}/${NC}"
    echo -e "\nBackend API & Swagger Docs:"
    echo -e "👉 http://localhost:8000/docs"
    echo -e "==================================================================\n"

elif [ "$RUN_MODE" = "2" ]; then
    # Mode Apache (XAMPP)
    echo -e "\n${BLUE}[3/3] Menyiapkan paket untuk Apache (Port ${FRONTEND_PORT})...${NC}"

    # Jalankan bundling apache
    ./make_apache_bundle.sh

    # Cek direktori XAMPP jika di Windows
    XAMPP_HTDOCS="/c/xampp/htdocs"
    LINUX_HTDOCS="/srv/http"

    TARGET_APACHE=""
    if [ -d "$XAMPP_HTDOCS" ]; then
        TARGET_APACHE="$XAMPP_HTDOCS"
    elif [ -d "$LINUX_HTDOCS" ]; then
        TARGET_APACHE="$LINUX_HTDOCS"
    fi

    echo -e "\n${YELLOW}Folder bundel siap pakai berada di:${NC} ${BOLD}${PROJECT_DIR}/apache_deploy/${NC}"
    if [ -n "$TARGET_APACHE" ]; then
        read -r -p "Salin otomatis ke folder Apache (${TARGET_APACHE})? [y/N]: " CONFIRM_COPY
        if [[ "$CONFIRM_COPY" =~ ^[Yy]$ ]]; then
            cp -r "${PROJECT_DIR}/apache_deploy/"* "${TARGET_APACHE}/"
            echo -e "${GREEN}✓ Berhasil disalin ke ${TARGET_APACHE}.${NC}"
        fi
    fi

    echo -e "\n${BOLD}${GREEN}==================================================================${NC}"
    echo -e "${BOLD}${GREEN}  🚀 PAKET APACHE BERHASIL DISIAPKAN!                           ${NC}"
    echo -e "${BOLD}${GREEN}==================================================================${NC}"
    echo -e "1. Salin seluruh isi folder ${BOLD}apache_deploy/${NC} ke ${BOLD}C:\\xampp\\htdocs\\${NC}."
    echo -e "2. Pada file ${BOLD}C:\\xampp\\apache\\conf\\httpd.conf${NC}, ubah baris Listen menjadi:"
    echo -e "   ${BOLD}Listen ${FRONTEND_PORT}${NC}"
    echo -e "3. Akses di browser: ${BOLD}${CYAN}http://localhost:${FRONTEND_PORT}/${NC}"
    echo -e "==================================================================\n"
fi
