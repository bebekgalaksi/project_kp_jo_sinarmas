-- =============================================================================
-- 2026-10-06 — Tambah kolom tanggal_lahir pada ftw_pekerja
--
-- Fitur: input/import tanggal lahir pekerja + auto-hitung umur.
-- Kolom umur tetap dipertahankan; bila umur kosong dan tanggal_lahir diisi,
-- backend menghitung umur otomatis.
--
-- Idempoten: aman dijalankan berulang kali.
-- =============================================================================
SET NOCOUNT ON;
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

-- Verifikasi
SELECT
    CASE WHEN COL_LENGTH('dbo.ftw_pekerja', 'tanggal_lahir') IS NULL
         THEN 'ABSENT' ELSE 'PRESENT' END AS tanggal_lahir_status;
GO
