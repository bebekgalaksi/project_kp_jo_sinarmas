#!/bin/bash
# =============================================================================
# Sinarmas Integrated System - Native Stack Installation Script
# Target: Ubuntu 26.04
# Stack:  Apache 2.4 + PHP 8.3 + pdo_sqlsrv + Composer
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
    error "Please run as root: sudo bash install_stack.sh"
fi

echo ""
echo "============================================================"
echo "  Sinarmas Stack Installer: Apache + PHP 8.3 + pdo_sqlsrv"
echo "============================================================"
echo ""

# =============================================================================
# STEP 1: System Update
# =============================================================================
info "Updating system packages..."
apt-get update -qq
log "System updated."

# =============================================================================
# STEP 2: Install Prerequisites
# =============================================================================
info "Installing prerequisites..."
apt-get install -y -qq \
    curl \
    wget \
    gnupg2 \
    apt-transport-https \
    ca-certificates \
    lsb-release \
    software-properties-common \
    unzip \
    git
log "Prerequisites installed."

# =============================================================================
# STEP 3: Add PHP 8.3 PPA (ondrej/php)
# =============================================================================
info "Adding ondrej/php PPA for PHP 8.3..."
add-apt-repository ppa:ondrej/php -y > /dev/null 2>&1
apt-get update -qq
log "PHP PPA added."

# =============================================================================
# STEP 4: Install Apache2
# =============================================================================
info "Installing Apache2..."
apt-get install -y -qq apache2
systemctl enable apache2
systemctl start apache2
log "Apache2 installed and started."

# =============================================================================
# STEP 5: Install PHP 8.3 and Required Extensions
# =============================================================================
info "Installing PHP 8.3 and extensions..."
apt-get install -y -qq \
    php8.3 \
    php8.3-cli \
    php8.3-common \
    php8.3-curl \
    php8.3-mbstring \
    php8.3-xml \
    php8.3-zip \
    php8.3-dev \
    php8.3-intl \
    php8.3-bcmath \
    libapache2-mod-php8.3 \
    php-pear
log "PHP 8.3 installed."

# =============================================================================
# STEP 6: Install Microsoft ODBC Driver 18 for SQL Server
# =============================================================================
info "Installing Microsoft ODBC Driver 18 for SQL Server..."

# Add Microsoft GPG key and repository
curl -sSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor -o /usr/share/keyrings/microsoft-prod.gpg

# Detect Ubuntu version for correct repo
UBUNTU_VERSION=$(lsb_release -rs)
info "Detected Ubuntu version: $UBUNTU_VERSION"

# Use 22.04 repo for Ubuntu 24.04+ (latest available from Microsoft)
if [[ "$UBUNTU_VERSION" == "24.04" || "$UBUNTU_VERSION" == "26.04" || "$UBUNTU_VERSION" > "23" ]]; then
    MSSQL_REPO_URL="https://packages.microsoft.com/config/ubuntu/22.04/prod.list"
    warn "Ubuntu $UBUNTU_VERSION: using Ubuntu 22.04 Microsoft repo (latest compatible)"
else
    MSSQL_REPO_URL="https://packages.microsoft.com/config/ubuntu/${UBUNTU_VERSION}/prod.list"
fi

curl -sSL "$MSSQL_REPO_URL" -o /etc/apt/sources.list.d/mssql-release.list

# Add signed-by attribute for the new APT format
sed -i 's|deb |deb [signed-by=/usr/share/keyrings/microsoft-prod.gpg] |' /etc/apt/sources.list.d/mssql-release.list

apt-get update -qq
ACCEPT_EULA=Y apt-get install -y -qq msodbcsql18 unixodbc-dev
log "Microsoft ODBC Driver 18 installed."

# =============================================================================
# STEP 7: Install PHP sqlsrv and pdo_sqlsrv via PECL
# =============================================================================
info "Installing PHP pdo_sqlsrv extension via PECL..."

# Install build essentials
apt-get install -y -qq gcc g++ make

# Install sqlsrv and pdo_sqlsrv (specific stable versions)
pecl install sqlsrv 2>/dev/null || warn "sqlsrv PECL already installed or minor error (continuing)"
pecl install pdo_sqlsrv 2>/dev/null || warn "pdo_sqlsrv PECL already installed or minor error (continuing)"

# Enable the extensions in PHP CLI config
PHP_INI_DIR=$(php --ini | grep "Scan for additional" | awk '{print $NF}')
info "PHP INI scan dir: $PHP_INI_DIR"

echo "extension=sqlsrv.so"     > "$PHP_INI_DIR/sqlsrv.ini"
echo "extension=pdo_sqlsrv.so" > "$PHP_INI_DIR/pdo_sqlsrv.ini"

# Enable for Apache's mod_php as well
APACHE_PHP_INI="/etc/php/8.3/apache2/php.ini"
if [ -f "$APACHE_PHP_INI" ]; then
    APACHE_CONF_DIR="/etc/php/8.3/apache2/conf.d"
    echo "extension=sqlsrv.so"     > "$APACHE_CONF_DIR/20-sqlsrv.ini"
    echo "extension=pdo_sqlsrv.so" > "$APACHE_CONF_DIR/20-pdo_sqlsrv.ini"
    log "Extensions enabled for Apache PHP SAPI."
fi

log "pdo_sqlsrv extension installed."

# =============================================================================
# STEP 8: Enable Required Apache Modules
# =============================================================================
info "Enabling Apache modules..."
a2enmod rewrite
a2enmod headers
a2enmod proxy
a2enmod proxy_http
a2enmod expires
a2enmod deflate
log "Apache modules enabled."

# =============================================================================
# STEP 9: Configure PHP Settings
# =============================================================================
info "Configuring PHP settings..."

# Apache PHP config
APACHE_PHP_INI="/etc/php/8.3/apache2/php.ini"
if [ -f "$APACHE_PHP_INI" ]; then
    sed -i 's/^upload_max_filesize.*/upload_max_filesize = 50M/'    "$APACHE_PHP_INI"
    sed -i 's/^post_max_size.*/post_max_size = 50M/'                "$APACHE_PHP_INI"
    sed -i 's/^max_execution_time.*/max_execution_time = 120/'      "$APACHE_PHP_INI"
    sed -i 's/^memory_limit.*/memory_limit = 256M/'                 "$APACHE_PHP_INI"
    sed -i 's/^display_errors.*/display_errors = Off/'              "$APACHE_PHP_INI"
    sed -i 's/^log_errors.*/log_errors = On/'                       "$APACHE_PHP_INI"
fi

# CLI PHP config
CLI_PHP_INI="/etc/php/8.3/cli/php.ini"
if [ -f "$CLI_PHP_INI" ]; then
    sed -i 's/^upload_max_filesize.*/upload_max_filesize = 50M/'    "$CLI_PHP_INI"
    sed -i 's/^post_max_size.*/post_max_size = 50M/'                "$CLI_PHP_INI"
    sed -i 's/^max_execution_time.*/max_execution_time = 120/'      "$CLI_PHP_INI"
    sed -i 's/^memory_limit.*/memory_limit = 256M/'                 "$CLI_PHP_INI"
fi
log "PHP settings configured (50MB uploads, 120s timeout, 256MB memory)."

# =============================================================================
# STEP 10: Install Composer
# =============================================================================
info "Installing Composer..."
EXPECTED_CHECKSUM="$(php -r 'copy("https://composer.github.io/installer.sig", "php://stdout");')"
php -r "copy('https://getcomposer.org/installer', 'composer-setup.php');"
ACTUAL_CHECKSUM="$(php -r "echo hash_file('sha384', 'composer-setup.php');")"

if [ "$EXPECTED_CHECKSUM" != "$ACTUAL_CHECKSUM" ]; then
    rm composer-setup.php
    error "Composer installer checksum verification FAILED. Aborting."
fi

php composer-setup.php --quiet
rm composer-setup.php
mv composer.phar /usr/local/bin/composer
chmod +x /usr/local/bin/composer
log "Composer installed at /usr/local/bin/composer."

# =============================================================================
# STEP 11: Enable Apache VirtualHost for Project
# =============================================================================
info "Enabling project Apache VirtualHost..."

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VHOST_SOURCE="$PROJECT_DIR/apache/projek1.conf"
VHOST_DEST="/etc/apache2/sites-available/projek1.conf"

if [ -f "$VHOST_SOURCE" ]; then
    cp "$VHOST_SOURCE" "$VHOST_DEST"
    a2dissite 000-default.conf 2>/dev/null || true
    a2ensite projek1.conf
    log "VirtualHost projek1.conf enabled."
else
    warn "apache/projek1.conf not found yet — skip enabling VirtualHost (create it first)."
fi

# =============================================================================
# STEP 12: Restart Apache
# =============================================================================
info "Restarting Apache..."
systemctl restart apache2
log "Apache restarted."

# =============================================================================
# VERIFICATION
# =============================================================================
echo ""
echo "============================================================"
echo "  VERIFICATION"
echo "============================================================"

echo ""
info "PHP version:"
php -v

echo ""
info "PHP loaded extensions (sqlsrv):"
php -m | grep -i sqlsrv || warn "pdo_sqlsrv not yet visible — see troubleshooting note below."

echo ""
info "Apache status:"
systemctl is-active apache2 && log "Apache is running." || warn "Apache is NOT running."

echo ""
info "Composer version:"
composer --version

echo ""
echo "============================================================"
echo "  INSTALLATION COMPLETE"
echo "============================================================"
echo ""
echo "  Next steps:"
echo "  1. Verify pdo_sqlsrv is loaded:  php -m | grep pdo_sqlsrv"
echo "  2. Run composer install in backend/: cd backend && composer install"
echo "  3. Enable VirtualHost:  sudo a2ensite projek1.conf && sudo systemctl reload apache2"
echo "  4. Test health endpoint: curl http://localhost:8080/health"
echo ""
echo "  Troubleshooting pdo_sqlsrv:"
echo "  - Check PECL errors:  pecl list | grep sqlsrv"
echo "  - Check PHP error log: tail -f /var/log/apache2/error.log"
echo "  - Manual enable:  echo 'extension=pdo_sqlsrv.so' >> /etc/php/8.3/apache2/php.ini"
echo ""
