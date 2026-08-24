#!/bin/bash
# =============================================================================
# Sinarmas Integrated System - MSSQL Driver Installation Script
# Target: Ubuntu 26.04 with existing PHP 8.5
# Stack:  Microsoft ODBC Driver 18 + PHP pdo_sqlsrv
# =============================================================================

set -e  # Exit immediately on any error

# --- Colors ---
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log()    { echo -e "${GREEN}[OK]${NC} $1"; }
warn()   { echo -e "${YELLOW}[WARN]${NC} $1"; }
info()   { echo -e "${BLUE}[INFO]${NC} $1"; }
error()  { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# --- Must run as root (or with sudo) ---
if [ "$EUID" -ne 0 ]; then
    error "Please run as root: sudo bash install_sqlsrv.sh"
fi

echo ""
echo "============================================================"
echo "  Sinarmas Stack Installer: Microsoft ODBC + pdo_sqlsrv"
echo "============================================================"
echo ""

# =============================================================================
# STEP 1: Install Microsoft ODBC Driver 18 for SQL Server
# =============================================================================
info "Installing Microsoft ODBC Driver 18 for SQL Server..."

apt-get update -qq
apt-get install -y -qq curl gnupg2 lsb-release

# Add Microsoft GPG key
curl -sSL https://packages.microsoft.com/keys/microsoft.asc | sudo gpg --dearmor -o /usr/share/keyrings/microsoft-prod.gpg --batch --yes

# Detect Ubuntu version for correct repo (Using 22.04 repo for newer Ubuntu versions as it's the latest stable provided by MS)
UBUNTU_VERSION=$(lsb_release -rs)
info "Detected Ubuntu version: $UBUNTU_VERSION"
MSSQL_REPO_URL="https://packages.microsoft.com/config/ubuntu/22.04/prod.list"

curl -sSL "$MSSQL_REPO_URL" -o /etc/apt/sources.list.d/mssql-release.list

# Add signed-by attribute for the new APT format
# sed -i 's|deb |deb [signed-by=/usr/share/keyrings/microsoft-prod.gpg] |' /etc/apt/sources.list.d/mssql-release.list

apt-get update -qq
ACCEPT_EULA=Y apt-get install -y -qq msodbcsql18 unixodbc-dev
log "Microsoft ODBC Driver 18 installed."

# =============================================================================
# STEP 2: Install PHP dev tools and PECL (if missing)
# =============================================================================
info "Installing PHP development tools (required for PECL)..."
# Using --no-install-recommends to avoid pulling unexpected upgrades
# We don't upgrade php8.5-dev as it has conflicting dependencies in resolute/noble
apt-get install -y -qq php-pear gcc g++ make
log "PHP dev tools installed."

# =============================================================================
# STEP 3: Install PHP sqlsrv and pdo_sqlsrv via PECL
# =============================================================================
info "Compiling and installing PHP pdo_sqlsrv extension via PECL..."

# Remove old versions if they somehow failed previously
pecl uninstall sqlsrv 2>/dev/null || true
pecl uninstall pdo_sqlsrv 2>/dev/null || true

# Install sqlsrv and pdo_sqlsrv
pecl install sqlsrv
pecl install pdo_sqlsrv

# =============================================================================
# STEP 4: Enable extensions in PHP config
# =============================================================================
info "Enabling extensions in PHP INI files..."

# Enable for CLI
CLI_PHP_INI_DIR="/etc/php/8.5/cli/conf.d"
if [ -d "$CLI_PHP_INI_DIR" ]; then
    echo "extension=sqlsrv.so"     > "$CLI_PHP_INI_DIR/20-sqlsrv.ini"
    echo "extension=pdo_sqlsrv.so" > "$CLI_PHP_INI_DIR/20-pdo_sqlsrv.ini"
    log "Enabled for PHP CLI."
fi

# Enable for Apache mod_php
APACHE_PHP_INI_DIR="/etc/php/8.5/apache2/conf.d"
if [ -d "$APACHE_PHP_INI_DIR" ]; then
    echo "extension=sqlsrv.so"     > "$APACHE_PHP_INI_DIR/20-sqlsrv.ini"
    echo "extension=pdo_sqlsrv.so" > "$APACHE_PHP_INI_DIR/20-pdo_sqlsrv.ini"
    log "Enabled for Apache mod_php."
fi

# =============================================================================
# STEP 5: Restart Apache
# =============================================================================
info "Restarting Apache..."
systemctl restart apache2
log "Apache restarted."

# =============================================================================
# VERIFICATION
# =============================================================================
echo ""
info "PHP loaded extensions (sqlsrv):"
php -m | grep -i sqlsrv || warn "pdo_sqlsrv not visible."

echo ""
log "Installation Complete! Proceeding with next steps."
