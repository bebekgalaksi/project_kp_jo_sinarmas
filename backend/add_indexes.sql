-- =============================================================================
-- Migration: Add Performance Indexes for Fit to Work & User Roles
-- Compatible with Microsoft SQL Server 2019, 2022, 2025 & Azure SQL
-- =============================================================================

USE [sinarmas_integrated];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Index on ftw_kesehatan(pekerja_id) with INCLUDE columns
-- Speeds up JOINs and latest health record queries drastically
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_kesehatan_pekerja_id' AND object_id = OBJECT_ID('dbo.ftw_kesehatan'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_ftw_kesehatan_pekerja_id] 
    ON [dbo].[ftw_kesehatan] ([pekerja_id])
    INCLUDE ([status_kondisi], [submitted_at]);
    PRINT 'Created index IX_ftw_kesehatan_pekerja_id';
END
GO

-- 2. Index on ftw_kesehatan(status_kondisi)
-- Speeds up rekap & status condition filtering
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_kesehatan_status_kondisi' AND object_id = OBJECT_ID('dbo.ftw_kesehatan'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_ftw_kesehatan_status_kondisi] 
    ON [dbo].[ftw_kesehatan] ([status_kondisi]);
    PRINT 'Created index IX_ftw_kesehatan_status_kondisi';
END
GO

-- 3. Index on ftw_pekerja(submitted_at DESC)
-- Speeds up list sorting and date filtering
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_pekerja_submitted_at' AND object_id = OBJECT_ID('dbo.ftw_pekerja'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_ftw_pekerja_submitted_at] 
    ON [dbo].[ftw_pekerja] ([submitted_at] DESC);
    PRINT 'Created index IX_ftw_pekerja_submitted_at';
END
GO

-- 4. Index on ftw_pekerja(status_upload)
-- Speeds up pending/uploaded filter
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_pekerja_status_upload' AND object_id = OBJECT_ID('dbo.ftw_pekerja'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_ftw_pekerja_status_upload] 
    ON [dbo].[ftw_pekerja] ([status_upload]);
    PRINT 'Created index IX_ftw_pekerja_status_upload';
END
GO

-- 5. Index on user_roles(user_id) INCLUDE (role_id)
-- Speeds up role resolution on login and user management
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_user_roles_user_id' AND object_id = OBJECT_ID('dbo.user_roles'))
BEGIN
    CREATE NONCLUSTERED INDEX [IX_user_roles_user_id] 
    ON [dbo].[user_roles] ([user_id])
    INCLUDE ([role_id]);
    PRINT 'Created index IX_user_roles_user_id';
END
GO
