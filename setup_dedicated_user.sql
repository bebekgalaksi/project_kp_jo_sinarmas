-- ============================================================================
-- SCRIPT SETUP USER KHUSUS UNTUK APLIKASI SINARMAS EHFS (MSSQL)
-- Ganti 'sinarmas_integrated' dengan nama database Anda yang sudah ada
-- Ganti 'EhfsPass2026!Strong' dengan password yang Anda inginkan
-- ============================================================================

USE [master];
GO

-- 1. Buat Login di Level Server (Bukan SA)
IF NOT EXISTS (SELECT * FROM sys.server_principals WHERE name = N'ehfs_app')
BEGIN
    CREATE LOGIN [ehfs_app] WITH PASSWORD = N'EhfsPass2026!Strong', CHECK_POLICY = OFF;
    PRINT 'Login [ehfs_app] berhasil dibuat di server.';
END
ELSE
BEGIN
    PRINT 'Login [ehfs_app] sudah ada.';
END
GO

-- 2. Pindah ke Database Aplikasi Anda
-- Ganti [sinarmas_integrated] jika nama database Anda berbeda
USE [sinarmas_integrated];
GO

-- 3. Buat User Database yang dipetakan ke Login di atas
IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = N'ehfs_app')
BEGIN
    CREATE USER [ehfs_app] FOR LOGIN [ehfs_app];
    PRINT 'User [ehfs_app] berhasil dibuat di database.';
END
ELSE
BEGIN
    PRINT 'User [ehfs_app] sudah ada di database.';
END
GO

-- 4. Berikan Hak Akses Khusus (Least Privilege - Tidak Memiliki Hak Akses SA / Sysadmin)
-- db_datareader: membaca seluruh data (SELECT)
-- db_datawriter: menambah, memperbarui, dan menghapus data (INSERT, UPDATE, DELETE)
-- db_ddladmin: membuat tabel & indeks baru jika belum ada
ALTER ROLE [db_datareader] ADD MEMBER [ehfs_app];
ALTER ROLE [db_datawriter] ADD MEMBER [ehfs_app];
ALTER ROLE [db_ddladmin] ADD MEMBER [ehfs_app];
PRINT 'Hak akses db_datareader, db_datawriter, dan db_ddladmin berhasil diberikan ke [ehfs_app].';
GO
