-- =============================================================================
-- Migration: Add nama_safety_vendor to ftw_pekerja
-- =============================================================================

USE [fittowork_db];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (
    SELECT * FROM sys.columns 
    WHERE object_id = OBJECT_ID(N'dbo.ftw_pekerja') 
      AND name = 'nama_safety_vendor'
)
BEGIN
    ALTER TABLE [dbo].[ftw_pekerja] ADD [nama_safety_vendor] nvarchar(150) NULL;
    PRINT 'Added nama_safety_vendor column to ftw_pekerja';
END
ELSE
BEGIN
    PRINT 'Column nama_safety_vendor already exists in ftw_pekerja';
END
GO
