-- =============================================================================
-- BACKUP PRA-MIGRASI — Fit to Work (EHFS Sinarmas)
-- Database  : fittowork_db
-- Sifat     : AMAN & IDEMPOTEN — tidak mengubah tabel asli.
--
-- Jalankan berkas ini SEBELUM 2026-10-08_konsolidasi_migrasi_no_master.sql.
--
-- Yang dibuat:
--   dbo.ftw_pekerja_bak_pramigrasi            (salinan penuh + data)
--   dbo.ftw_antrean_kesehatan_bak_pramigrasi  (salinan penuh + data, bila tabel ada)
--
-- Bila tabel backup SUDAH ada, berkas ini TIDAK menimpanya (agar salinan
-- paling awal — yang paling berharga — tetap utuh). Hapus/rename dulu bila
-- memang ingin membuat backup baru.
--
-- Cara pakai (manual, di server):
--   "C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\180\Tools\Binn\SQLCMD.EXE" ^
--     -S localhost -U fittowork_user -P <password> -C -d fittowork_db ^
--     -i 2026-10-08_backup_pra_migrasi.sql
--
-- CARA RESTORE (bila migrasi bermasalah):
--   Kolom penugasan yang dihapus migrasi ada di tabel backup. Contoh
--   mengembalikan satu kolom:
--     UPDATE p
--     SET p.area_kerja = b.area_kerja
--     FROM dbo.ftw_pekerja p
--     JOIN dbo.ftw_pekerja_bak_pramigrasi b ON b.pekerja_id = p.pekerja_id;
--   Untuk mengembalikan SELURUH kolom sekaligus, tambahkan kolomnya kembali
--   lewat ALTER TABLE, lalu jalankan UPDATE seperti di atas per kolom.
-- =============================================================================

USE [fittowork_db];
GO

SET NOCOUNT ON;
GO

PRINT '=============================================================';
PRINT ' BACKUP PRA-MIGRASI';
PRINT '=============================================================';
GO

-- 1. Backup ftw_pekerja (menyimpan kolom penugasan yang akan dihapus migrasi).
IF OBJECT_ID(N'dbo.ftw_pekerja_bak_pramigrasi', N'U') IS NULL
BEGIN
    SELECT * INTO dbo.ftw_pekerja_bak_pramigrasi FROM dbo.ftw_pekerja;
    PRINT 'OK: dbo.ftw_pekerja_bak_pramigrasi dibuat.';
END
ELSE
BEGIN
    PRINT 'SKIP: dbo.ftw_pekerja_bak_pramigrasi sudah ada (tidak ditimpa).';
END
GO

-- 2. Backup ftw_antrean_kesehatan (bila tabelnya sudah ada).
IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan', N'U') IS NOT NULL
BEGIN
    IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan_bak_pramigrasi', N'U') IS NULL
    BEGIN
        SELECT * INTO dbo.ftw_antrean_kesehatan_bak_pramigrasi FROM dbo.ftw_antrean_kesehatan;
        PRINT 'OK: dbo.ftw_antrean_kesehatan_bak_pramigrasi dibuat.';
    END
    ELSE
    BEGIN
        PRINT 'SKIP: dbo.ftw_antrean_kesehatan_bak_pramigrasi sudah ada (tidak ditimpa).';
    END
END
ELSE
BEGIN
    PRINT 'SKIP: tabel ftw_antrean_kesehatan belum ada, tidak ada yang dibackup.';
END
GO

-- 3. Laporan jumlah baris (untuk pembanding setelah migrasi).
PRINT '-------------------------------------------------------------';
PRINT ' JUMLAH BARIS';
PRINT '-------------------------------------------------------------';
SELECT 'ftw_pekerja' AS tabel, COUNT(*) AS jumlah FROM dbo.ftw_pekerja;
IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan', N'U') IS NOT NULL
    SELECT 'ftw_antrean_kesehatan' AS tabel, COUNT(*) AS jumlah FROM dbo.ftw_antrean_kesehatan;
GO

PRINT 'Selesai: backup pra-migrasi siap.';
GO
