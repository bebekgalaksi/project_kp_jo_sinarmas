-- =============================================================================
-- Migration: Antrean Pemeriksaan Kesehatan Pekerja (ftw_antrean_kesehatan)
-- Tanggal: 2026-09-22
-- Compatible: MSSQL 2019, 2022, 2025 & Azure SQL
--
-- Tujuan:
--   * Menyimpan antrean pekerja yang HARUS dilakukan Input Data Kesehatan.
--   * Pekerja masuk antrean hanya lewat Import Excel (ber-scope Karyawan/Vendor).
--   * Reset harian murni berbasis kolom tanggal_antrean (tanpa cron/hapus).
--     Tampilan "hari ini" = WHERE tanggal_antrean = CAST(today AS date).
--   * Status: menunggu / selesai / dibatalkan.
--
-- Jalankan pada database fittowork_db yang sudah berjalan (dump.sql lama).
--   sqlcmd -S <server> -U <user> -P <password> -C -d fittowork_db -i 2026-09-22_ftw_antrean_kesehatan.sql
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
--   * UX_ftw_antrean_active : filtered unique -> 1 entri aktif per pekerja/hari.
--   * IX_ftw_antrean_tanggal_status : filter tanggal + status.
--   * IX_ftw_antrean_pekerja_id : lookup antrean per pekerja.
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

PRINT 'Selesai: ftw_antrean_kesehatan siap digunakan.';
GO
