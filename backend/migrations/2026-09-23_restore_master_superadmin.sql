-- =============================================================================
-- Migration: Restore akun 'master' sebagai superadmin
-- Tanggal: 2026-09-23
-- Compatible: MSSQL 2019, 2022, 2025 & Azure SQL
--
-- LATAR BELAKANG
--   Akun 'master' (user_id = 1) sempat tidak sengaja diubah menjadi role user
--   biasa, sehingga tidak ada user dengan role superadmin di sistem. Migrasi
--   ini mengembalikan akun 'master' sebagai superadmin.
--
-- RUANG LINGKUP (lihat catatan penting di bagian CARA PAKAI)
--   * HANYA memperbaiki role pada akun 'master'. Password, email, dan
--     nama_lengkap TIDAK diubah bila akun sudah ada.
--   * Bila akun 'master' benar-benar hilang, script TIDAK membuat akun baru
--     secara otomatis (menghindari password default untuk superadmin).
--     Script hanya melaporkan agar akun dibuat dulu via aplikasi, lalu
--     migrasi dijalankan ulang.
--   * is_active akun 'master' dipaksa 1 agar role superadmin benar-benar bisa
--     dipakai login. (Bila akun sengaja dinonaktifkan, lewati baris ini.)
--
-- SIFAT MIGRASI
--   * Idempoten — aman dijalankan berulang.
--   * Perubahan role dibungkus satu transaksi: tidak akan pernah berakhir
--     dengan akun tanpa role (delete + insert atomik).
--
-- CARA PAKAI (manual, JANGAN dijalankan otomatis):
--   sqlcmd -S <server> -U <user> -P <password> -C -d fittowork_db \
--     -i 2026-09-23_restore_master_superadmin.sql
--
-- CATATAN: script ini TIDAK membuat tabel. Pastikan tabel users / roles /
--   user_roles sudah ada (dari dump.sql) sebelum menjalankan.
-- =============================================================================

USE [fittowork_db];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
GO

-- ---------------------------------------------------------------------------
-- 0. Pastikan baris role 'superadmin' tersedia di tabel roles.
--    (Tabel `roles` sendiri harus sudah ada — lihat CATATAN di atas.)
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_name] = N'superadmin')
BEGIN
    INSERT INTO [dbo].[roles] ([role_name], [module], [description])
    VALUES (N'superadmin', N'shared', N'Super Administrator: akses penuh ke semua fitur FTW dan pengguna');
    PRINT 'Baris role superadmin dibuat.';
END
ELSE
BEGIN
    PRINT 'Baris role superadmin sudah ada.';
END
GO

-- ---------------------------------------------------------------------------
-- 1. Akun 'master' harus ada. Bila tidak ada, hentikan dengan pesan jelas
--    (tidak membuat superadmin berpassword default).
--    RAISERROR dengan severity 20 memutus koneksi sqlcmd sehingga batch
--    berikutnya TIDAK ikut dijalankan — mencegah kegagalan yang membingungkan.
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 1)
BEGIN
    PRINT 'BERHENTI: Akun master (user_id = 1) tidak ditemukan.';
    PRINT 'Buat akun master terlebih dahulu melalui aplikasi, lalu jalankan migrasi ini ulang.';
    RAISERROR('Migrasi dihentikan: akun master tidak ditemukan.', 20, 1) WITH LOG;
END
GO

-- ---------------------------------------------------------------------------
-- 2. Pulihkan role 'master' dalam SATU transaksi.
--    Urutan: pastikan superadmin terpasang DULU, baru hapus role lain,
--    sehingga tidak mungkin berakhir tanpa role.
-- ---------------------------------------------------------------------------
BEGIN TRY
    BEGIN TRANSACTION;

    -- 2a. Pastikan akun aktif (agar bisa login).
    UPDATE [dbo].[users]
    SET [is_active] = 1,
        [updated_at] = SYSDATETIMEOFFSET()
    WHERE [user_id] = 1 AND [is_active] = 0;

    -- 2b. Pasang role superadmin bila belum ada.
    IF NOT EXISTS (
        SELECT 1
        FROM [dbo].[user_roles] ur
        JOIN [dbo].[roles] r ON r.role_id = ur.role_id
        WHERE ur.[user_id] = 1 AND r.role_name = N'superadmin'
    )
    BEGIN
        INSERT INTO [dbo].[user_roles] ([user_id], [role_id], [assigned_at])
        SELECT 1, r.role_id, SYSDATETIMEOFFSET()
        FROM [dbo].[roles] r
        WHERE r.role_name = N'superadmin';

        IF @@ROWCOUNT = 0
            THROW 51000, 'Gagal memasang role superadmin (baris role tidak ditemukan).', 1;
    END

    -- 2c. Hapus role NON-superadmin yang tidak sengaja terpasang pada master.
    DELETE ur
    FROM [dbo].[user_roles] ur
    JOIN [dbo].[roles] r ON r.role_id = ur.role_id
    WHERE ur.[user_id] = 1
      AND r.role_name <> N'superadmin';

    COMMIT TRANSACTION;
    PRINT 'Role akun master berhasil dipulihkan menjadi superadmin.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO

-- ---------------------------------------------------------------------------
-- 3. Verifikasi: role master + jumlah superadmin total.
-- ---------------------------------------------------------------------------
SELECT u.user_id, u.nama_lengkap, u.is_active,
       ISNULL(r.role_name, '(NO ROLE)') AS role_name
FROM [dbo].[users] u
LEFT JOIN [dbo].[user_roles] ur ON ur.user_id = u.user_id
LEFT JOIN [dbo].[roles] r ON r.role_id = ur.role_id
WHERE u.user_id = 1;
GO

SELECT COUNT(*) AS jumlah_superadmin
FROM [dbo].[user_roles] ur
JOIN [dbo].[roles] r ON r.role_id = ur.role_id
WHERE r.role_name = N'superadmin';
GO

PRINT 'Selesai: akun master dipastikan memiliki role superadmin.';
GO
