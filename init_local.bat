@echo off
REM ==============================================================================
REM SINARMAS EHFS: WINDOWS 1-CLICK NATIVE LOCAL INITIALIZER (PORT 8821)
REM 100% Native - Tanpa Docker
REM ==============================================================================
echo ==================================================================
echo      SINARMAS EHFS: WINDOWS NATIVE APACHE INITIALIZER (PORT 8821)
echo ==================================================================
echo.

set TARGET_PORT=8821
set OUTPUT_DIR=apache_ehfs

echo [1/3] Menyiapkan file konfigurasi database backend\.env...
if not exist backend\.env (
    echo DB_HOST=127.0.0.1> backend\.env
    echo DB_PORT=1433>> backend\.env
    echo DB_NAME=sinarmas_integrated>> backend\.env
    echo DB_USER=ehfs_app>> backend\.env
    echo DB_PASSWORD=EhfsPass2026!Strong>> backend\.env
    echo SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated>> backend\.env
    echo JWT_SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated>> backend\.env
    echo JWT_SECRET=sinarmas_super_secret_jwt_key_2026_integrated>> backend\.env
    echo PORT=%TARGET_PORT%>> backend\.env
    echo FRONTEND_PORT=%TARGET_PORT%>> backend\.env
)

echo [2/3] Mengemas folder aplikasi siap pakai %OUTPUT_DIR%...
if exist %OUTPUT_DIR% rd /s /q %OUTPUT_DIR%
mkdir %OUTPUT_DIR%

xcopy /E /I /Y frontend\dist\* %OUTPUT_DIR%\
if exist frontend\public\.htaccess copy /Y frontend\public\.htaccess %OUTPUT_DIR%\.htaccess

mkdir %OUTPUT_DIR%\backend
xcopy /E /I /Y backend\src %OUTPUT_DIR%\backend\src\
xcopy /E /I /Y backend\vendor %OUTPUT_DIR%\backend\vendor\
xcopy /E /I /Y backend\public %OUTPUT_DIR%\backend\public\
copy /Y backend\composer.json %OUTPUT_DIR%\backend\composer.json
copy /Y backend\composer.lock %OUTPUT_DIR%\backend\composer.lock
copy /Y backend\.env %OUTPUT_DIR%\backend\.env

echo.
echo [3/3] Folder %OUTPUT_DIR% selesai dibuat!
echo.
echo ==================================================================
echo   CARA JALANKAN DI APACHE XAMPP:
echo ==================================================================
echo 1. Salin/drag folder "%OUTPUT_DIR%" ke "C:\xampp\htdocs\"
echo 2. Di file "C:\xampp\apache\conf\httpd.conf", tambahkan baris:
echo       Listen %TARGET_PORT%
echo 3. Start Apache di XAMPP Control Panel.
echo 4. Buka browser di: http://localhost:%TARGET_PORT%/
echo ==================================================================
echo.
pause
