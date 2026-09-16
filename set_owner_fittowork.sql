-- =============================================================================
-- SETUP OWNER DATABASE: fittowork_db
-- Database ini hanya boleh dimiliki & dikelola oleh fittowork_user (bukan SA).
--
-- Jalankan SETELAH dump.sql (database fittowork_db sudah dibuat).
--   sqlcmd -S <server> -U sa -P <password> -C -i set_owner_fittowork.sql
--
-- Catatan penting:
--   * Login/user fittowork_user dibuat bila belum ada.
--   * OWNER database diubah ke fittowork_user dan sa dihapus dari pemilik
--     (drop dari membership / role database), sehingga database sepenuhnya
--     milik fittowork_user.
--   * Untuk membuat database milik user NON-SA, user pembuat harus merupakan
--     sysadmin (dijalankan sebagai sa) agar perintah ALTER AUTHORIZATION
--     diizinkan.
-- =============================================================================

SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- ---------------------------------------------------------------------------
-- 1. Pastikan login server fittowork_user tersedia
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'fittowork_user')
BEGIN
    -- GANTI PASSWORD di bawah ini dengan password produksi yang aman.
    CREATE LOGIN [fittowork_user]
        WITH PASSWORD = N'ehfsjayajaya',
             CHECK_POLICY = OFF,
             CHECK_EXPIRATION = OFF,
             DEFAULT_DATABASE = [fittowork_db];
END
ELSE
BEGIN
    ALTER LOGIN [fittowork_user] WITH DEFAULT_DATABASE = [fittowork_db];
    -- Aktifkan baris berikut bila ingin menyinkronkan password:
    -- ALTER LOGIN [fittowork_user] WITH PASSWORD = N'ehfsjayajaya';
END
GO

-- ---------------------------------------------------------------------------
-- 2. Pindahkan ownership database fittowork_db ke fittowork_user
--    (mengganti pemilik sebelumnya, yaitu sa)
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM sys.databases WHERE name = N'fittowork_db')
BEGIN
    RAISERROR('Database fittowork_db belum ada. Jalankan dump.sql terlebih dahulu.', 16, 1);
END
ELSE
BEGIN
    ALTER AUTHORIZATION ON DATABASE::[fittowork_db] TO [fittowork_user];
    PRINT 'Ownership fittowork_db dipindahkan ke fittowork_user.';
END
GO

USE [fittowork_db];
GO

-- ---------------------------------------------------------------------------
-- 3. Pastikan database principal fittowork_user ada di dalam fittowork_db
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'fittowork_user')
BEGIN
    CREATE USER [fittowork_user] FOR LOGIN [fittowork_user];
END
GO

-- ---------------------------------------------------------------------------
-- 4. Berikan hak penuh atas database ini ke fittowork_user
-- ---------------------------------------------------------------------------
ALTER ROLE [db_owner] ADD MEMBER [fittowork_user];
GO

-- ---------------------------------------------------------------------------
-- 5. Lepaskan sa dari database ini agar fittowork_db hanya milik fittowork_user
--    sa tetap sysadmin di level server, tetapi bukan lagi pemilik/pengguna
--    database fittowork_db.
-- ---------------------------------------------------------------------------
-- 5a. Pindahkan ownership schema & objek yang mungkin masih dimiliki sa
--     ke fittowork_user agar DROP USER [sa] tidak gagal.
DECLARE @schemaName sysname, @sql nvarchar(max);

DECLARE schema_cursor CURSOR LOCAL FAST_FORWARD FOR
    SELECT s.name
    FROM sys.schemas s
    JOIN sys.database_principals p ON s.principal_id = p.principal_id
    WHERE p.name = N'sa' AND s.name NOT IN (N'sys', N'INFORMATION_SCHEMA', N'guest');

OPEN schema_cursor;
FETCH NEXT FROM schema_cursor INTO @schemaName;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @sql = N'ALTER AUTHORIZATION ON SCHEMA::' + QUOTENAME(@schemaName) + N' TO [fittowork_user];';
    EXEC sp_executesql @sql;
    FETCH NEXT FROM schema_cursor INTO @schemaName;
END
CLOSE schema_cursor;
DEALLOCATE schema_cursor;
GO

-- 5b. Hapus sa dari role db_owner pada fittowork_db.
IF EXISTS (
    SELECT 1
    FROM sys.database_role_members drm
    JOIN sys.database_principals rp ON drm.role_principal_id = rp.principal_id
    JOIN sys.database_principals mp ON drm.member_principal_id = mp.principal_id
    WHERE rp.name = N'db_owner' AND mp.name = N'sa'
)
BEGIN
    ALTER ROLE [db_owner] DROP MEMBER [sa];
    PRINT 'User sa dihapus dari role db_owner pada fittowork_db.';
END
GO

-- 5c. Hapus user database sa dari fittowork_db.
IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'sa' AND type IN ('S', 'U'))
BEGIN
    DROP USER [sa];
    PRINT 'User sa dihapus dari database fittowork_db.';
END
GO

-- ---------------------------------------------------------------------------
-- 6. Verifikasi
-- ---------------------------------------------------------------------------
USE [master];
GO
SELECT
    d.name                     AS database_name,
    SUSER_SNAME(d.owner_sid)   AS database_owner
FROM sys.databases d
WHERE d.name = N'fittowork_db';
GO

PRINT 'Selesai: fittowork_db kini dimiliki sepenuhnya oleh fittowork_user.';
GO
