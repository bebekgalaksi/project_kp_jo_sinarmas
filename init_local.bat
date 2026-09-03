@echo off
REM ==============================================================================
REM SINARMAS EHFS: WINDOWS 1-CLICK INITIALIZER (PORT 8821)
REM ==============================================================================
echo ==================================================================
echo      SINARMAS EHFS: WINDOWS LOCAL INITIALIZER (PORT 8821)
echo ==================================================================
echo.

if not exist .env (
    echo [1/2] Membuat file .env untuk local Windows...
    echo DB_HOST=host.docker.internal> .env
    echo DB_PORT=1433>> .env
    echo DB_NAME=sinarmas_integrated>> .env
    echo DB_USER=ehfs_app>> .env
    echo DB_PASSWORD=EhfsPass2026!Strong>> .env
    echo SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated>> .env
    echo JWT_SECRET_KEY=sinarmas_super_secret_jwt_key_2026_integrated>> .env
    echo FRONTEND_PORT=8821>> .env
) else (
    echo [1/2] File .env ditemukan.
)

echo.
echo [2/2] Menjalankan frontend (Port 8821) dan backend...
docker compose up -d --build backend frontend

echo.
echo ==================================================================
echo   Sukses! Buka browser di: http://localhost:8821/
echo ==================================================================
echo.
pause
