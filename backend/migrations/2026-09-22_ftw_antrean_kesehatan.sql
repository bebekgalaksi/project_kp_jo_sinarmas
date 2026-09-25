-- =============================================================================
-- Migration: Antrean Pemeriksaan Kesehatan Pekerja (ftw_antrean_kesehatan)
-- =============================================================================

USE [fittowork_db];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- ---------------------------------------------------------------------------
-- Table: ftw_antrean_kesehatan
-- ---------------------------------------------------------------------------
IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_antrean_kesehatan] (
        [antrean_id] int IDENTITY(1,1) NOT NULL,
        [pekerja_id] int NOT NULL,
        [tanggal_antrean] date NOT NULL,
        [status_antrean] nvarchar(20) NOT NULL,
        [kesehatan_id] int NULL,
        [catatan] nvarchar(255) NULL,
        [created_at] datetimeoffset NOT NULL DEFAULT (sysdatetimeoffset()),
        [created_by] nvarchar(150) NULL,
        [completed_at] datetimeoffset NULL,
        CONSTRAINT [PK_ftw_antrean_kesehatan] PRIMARY KEY CLUSTERED ([antrean_id])
    );
    PRINT 'Created table ftw_antrean_kesehatan';
END
GO

-- ---------------------------------------------------------------------------
-- Foreign Key Constraints
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_pekerja_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_pekerja_id] FOREIGN KEY ([pekerja_id]) REFERENCES [dbo].[ftw_pekerja] ([pekerja_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_kesehatan_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_kesehatan_id] FOREIGN KEY ([kesehatan_id]) REFERENCES [dbo].[ftw_kesehatan] ([kesehatan_id]);
GO

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UX_ftw_antrean_active' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE UNIQUE NONCLUSTERED INDEX [UX_ftw_antrean_active] ON [dbo].[ftw_antrean_kesehatan] ([pekerja_id], [tanggal_antrean]) WHERE [status_antrean] = N'menunggu';
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_antrean_tanggal_status' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_antrean_tanggal_status] ON [dbo].[ftw_antrean_kesehatan] ([tanggal_antrean], [status_antrean]);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_antrean_pekerja_id' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_antrean_pekerja_id] ON [dbo].[ftw_antrean_kesehatan] ([pekerja_id]) INCLUDE ([status_antrean]);
GO



-- ---------------------------------------------------------------------------
-- Restore 'master' user
-- ---------------------------------------------------------------------------

BEGIN TRY
    BEGIN TRANSACTION;

    -- Pastikan akun aktif (agar bisa login).
    UPDATE [dbo].[users]
    SET [is_active] = 1,
        [updated_at] = SYSDATETIMEOFFSET()
    WHERE [user_id] = 1 AND [is_active] = 0;

    -- Pasang role superadmin bila belum ada.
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

    -- Hapus role NON-superadmin yang tidak sengaja terpasang pada master.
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
