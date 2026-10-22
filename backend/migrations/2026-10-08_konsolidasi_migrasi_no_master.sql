-- =============================================================================
-- MIGRASI KONSOLIDASI — Fit to Work (EHFS Sinarmas)
-- Tanggal   : 2026-10-08
-- Database  : fittowork_db (MSSQL 2019 / 2022 / 2025)
-- Sifat     : IDEMPOTEN — aman dijalankan berulang kali.
--
-- Tujuan:
--   Menyatukan SELURUH migrasi yang belum ada pada basis deploy lama ke dalam
--   satu berkas, sehingga server mana pun dapat dinaikkan ke skema terkini
--   hanya dengan menjalankan berkas ini satu kali.
--
-- Urutan internal (WAJIB, jangan diubah):
--   1. Tabel ftw_antrean_kesehatan + FK + index          (2026-09-22)
--   2. Kolom ftw_pekerja.tanggal_lahir                   (2026-10-06)
--   3. Kolom ftw_pekerja.nama_safety_vendor              (2026-10-06)
--   4. Snapshot penugasan pada ftw_antrean_kesehatan     (2026-10-07)
--      + drop kolom penugasan dari ftw_pekerja (KECUALI nama_safety_vendor)
-- =============================================================================

USE [fittowork_db];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
GO

PRINT '=============================================================';
PRINT ' 1/4  Tabel ftw_antrean_kesehatan + FK + index';
PRINT '=============================================================';
GO

-- ---------------------------------------------------------------------------
-- 1. Tabel: ftw_antrean_kesehatan (skema dasar)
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
ELSE
BEGIN
    PRINT 'SKIP: tabel ftw_antrean_kesehatan sudah ada.';
END
GO

IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_pekerja_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_pekerja_id] FOREIGN KEY ([pekerja_id]) REFERENCES [dbo].[ftw_pekerja] ([pekerja_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_kesehatan_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_kesehatan_id] FOREIGN KEY ([kesehatan_id]) REFERENCES [dbo].[ftw_kesehatan] ([kesehatan_id]);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UX_ftw_antrean_active' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE UNIQUE NONCLUSTERED INDEX [UX_ftw_antrean_active] ON [dbo].[ftw_antrean_kesehatan] ([pekerja_id], [tanggal_antrean]) WHERE [status_antrean] = N'menunggu';
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_antrean_tanggal_status' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_antrean_tanggal_status] ON [dbo].[ftw_antrean_kesehatan] ([tanggal_antrean], [status_antrean]);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_antrean_pekerja_id' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_antrean_pekerja_id] ON [dbo].[ftw_antrean_kesehatan] ([pekerja_id]) INCLUDE ([status_antrean]);
GO

PRINT '=============================================================';
PRINT ' 2/4  Kolom ftw_pekerja.tanggal_lahir';
PRINT '=============================================================';
GO

IF COL_LENGTH('dbo.ftw_pekerja', 'tanggal_lahir') IS NULL
BEGIN
    ALTER TABLE dbo.ftw_pekerja ADD tanggal_lahir date NULL;
    PRINT 'OK: kolom ftw_pekerja.tanggal_lahir ditambahkan.';
END
ELSE
BEGIN
    PRINT 'SKIP: kolom ftw_pekerja.tanggal_lahir sudah ada.';
END
GO

PRINT '=============================================================';
PRINT ' 3/4  Kolom ftw_pekerja.nama_safety_vendor';
PRINT '=============================================================';
GO

IF NOT EXISTS (
    SELECT * FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.ftw_pekerja')
      AND name = 'nama_safety_vendor'
)
BEGIN
    ALTER TABLE [dbo].[ftw_pekerja] ADD [nama_safety_vendor] nvarchar(150) NULL;
    PRINT 'OK: kolom ftw_pekerja.nama_safety_vendor ditambahkan.';
END
ELSE
BEGIN
    PRINT 'SKIP: kolom ftw_pekerja.nama_safety_vendor sudah ada.';
END
GO

PRINT '=============================================================';
PRINT ' 4/4  Snapshot penugasan pada ftw_antrean_kesehatan';
PRINT '      + drop kolom penugasan dari ftw_pekerja';
PRINT '=============================================================';
GO

-- 4a. Tambah kolom snapshot ke ftw_antrean_kesehatan
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','pekerjaan_id') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD pekerjaan_id int NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','nama_pekerjaan') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD nama_pekerjaan nvarchar(150) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','deskripsi_pekerjaan') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD deskripsi_pekerjaan nvarchar(500) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','area_kerja') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD area_kerja nvarchar(150) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','nama_safety') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD nama_safety nvarchar(150) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','nama_safety_vendor') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD nama_safety_vendor nvarchar(150) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_pekerjaan_id')
    ALTER TABLE dbo.ftw_antrean_kesehatan
    ADD CONSTRAINT FK_ftw_antrean_pekerjaan_id
    FOREIGN KEY (pekerjaan_id) REFERENCES dbo.ftw_pekerjaan(pekerjaan_id);
GO

-- 4b. Backfill best-effort baris antrean lama (idempoten: hanya bila snapshot
--     masih NULL dan kolom sumber di ftw_pekerja masih ada). Dynamic SQL agar
--     batch tetap valid ketika kolom sumber sudah dihapus pada run sebelumnya.
IF COL_LENGTH('dbo.ftw_pekerja','nama_pekerjaan') IS NOT NULL
BEGIN
    EXEC sp_executesql N'
    UPDATE ar
    SET ar.pekerjaan_id = p.pekerjaan_id,
        ar.nama_pekerjaan = p.nama_pekerjaan,
        ar.deskripsi_pekerjaan = p.deskripsi_pekerjaan,
        ar.area_kerja = p.area_kerja,
        ar.nama_safety = p.nama_safety,
        ar.nama_safety_vendor = p.nama_safety_vendor
    FROM dbo.ftw_antrean_kesehatan ar
    JOIN dbo.ftw_pekerja p ON p.pekerja_id = ar.pekerja_id
    WHERE ar.area_kerja IS NULL AND ar.nama_pekerjaan IS NULL AND ar.nama_safety IS NULL;';
END
GO

-- 4c. Hapus kolom penugasan dari ftw_pekerja (KECUALI nama_safety_vendor)
--     Drop FK apa pun pada ftw_pekerja yang memakai kolom pekerjaan_id,
--     apa pun nama constraint-nya (tahan terhadap basis DB legacy).
DECLARE @fk sysname, @sql nvarchar(400);
SELECT TOP 1 @fk = fk.name
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id = fk.object_id
JOIN sys.columns c ON c.object_id = fkc.parent_object_id AND c.column_id = fkc.parent_column_id
WHERE fk.parent_object_id = OBJECT_ID('dbo.ftw_pekerja')
  AND c.name = 'pekerjaan_id';
IF @fk IS NOT NULL
BEGIN
    SET @sql = N'ALTER TABLE dbo.ftw_pekerja DROP CONSTRAINT ' + QUOTENAME(@fk);
    EXEC sp_executesql @sql;
    PRINT 'Dropped FK on ftw_pekerja.pekerjaan_id: ' + @fk;
END
GO
IF COL_LENGTH('dbo.ftw_pekerja','pekerjaan_id') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN pekerjaan_id;
IF COL_LENGTH('dbo.ftw_pekerja','nama_pekerjaan') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN nama_pekerjaan;
IF COL_LENGTH('dbo.ftw_pekerja','deskripsi_pekerjaan') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN deskripsi_pekerjaan;
IF COL_LENGTH('dbo.ftw_pekerja','area_kerja') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN area_kerja;
IF COL_LENGTH('dbo.ftw_pekerja','nama_safety') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN nama_safety;
GO

PRINT 'Selesai: migrasi konsolidasi diterapkan (tanpa pemulihan akun master).';
GO
