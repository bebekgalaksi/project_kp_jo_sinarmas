#!/bin/bash
set -e

echo "========================================================="
echo " Packaging Sinarmas EHFS for Apache Web Server (htdocs) "
echo "========================================================="

# 1. Build frontend dist with Docker
echo "[1/3] Building frontend assets..."
docker run --rm -v "$(pwd)/frontend:/app" -w /app node:22-alpine npm run build

# 2. Prepare apache_deploy folder
echo "[2/3] Assembling Apache bundle..."
rm -rf apache_deploy
mkdir -p apache_deploy

# Copy built frontend (index.html, assets, .htaccess, webp images)
cp -r frontend/dist/* apache_deploy/
cp frontend/dist/.htaccess apache_deploy/

# Copy backend
mkdir -p apache_deploy/backend
cp -r backend/src apache_deploy/backend/
cp -r backend/vendor apache_deploy/backend/
cp -r backend/public apache_deploy/backend/
cp backend/composer.json apache_deploy/backend/
cp backend/composer.lock apache_deploy/backend/

# Copy .env if available
if [ -f .env ]; then
    cp .env apache_deploy/backend/.env
fi

echo "[3/3] Paket selesai dibuat di folder 'apache_deploy'!"
echo "Anda tinggal menyalin/drag seluruh isi folder 'apache_deploy' ke dalam folder 'htdocs' Apache Anda."
echo "========================================================="
