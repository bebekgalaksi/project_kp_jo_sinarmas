USE [fittowork_db];
GO
SET NOCOUNT ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
SET ANSI_NULLS ON;
GO
-- 1a. Tambah kolom snapshot ke ftw_antrean_kesehatan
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
-- 1b. Backfill best-effort baris antrean lama (idempoten: hanya bila snapshot masih NULL
--     dan kolom sumber di ftw_pekerja masih ada). Dynamic SQL agar batch tetap valid
--     ketika kolom sumber sudah dihapus pada run sebelumnya.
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
-- 1c. Hapus kolom penugasan dari ftw_pekerja (KECUALI nama_safety_vendor)
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ftw_pekerja_pekerjaan_id')
    ALTER TABLE dbo.ftw_pekerja DROP CONSTRAINT FK_ftw_pekerja_pekerjaan_id;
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
-- Verifikasi
SELECT
  CASE WHEN COL_LENGTH('dbo.ftw_pekerja','area_kerja') IS NULL THEN 'OK' ELSE 'FAIL' END AS drop_pekerja_area,
  CASE WHEN COL_LENGTH('dbo.ftw_antrean_kesehatan','area_kerja') IS NOT NULL THEN 'OK' ELSE 'FAIL' END AS add_antrean_area,
  CASE WHEN COL_LENGTH('dbo.ftw_pekerja','nama_safety_vendor') IS NOT NULL THEN 'OK' ELSE 'FAIL' END AS keep_safety_vendor;
GO
