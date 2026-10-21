-- =============================================================================
-- DUMP DATABASE: fittowork_db
-- Updated: 2026-09-01
-- Complete Schema + Master Data Seed (Compatible with MSSQL 2019, 2022, 2025 & Azure SQL)
-- Data transaksional (ftw_pekerja, ftw_kesehatan) sengaja dikosongkan.
-- Dedicated Module: Fit to Work (FTW)
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'fittowork_db')
BEGIN
    CREATE DATABASE [fittowork_db];
END
GO

USE [fittowork_db];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- Table: users
IF OBJECT_ID(N'dbo.users', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[users] (
        [user_id] int IDENTITY(1,1) NOT NULL,
        [nama_lengkap] nvarchar(150) NOT NULL,
        [email] nvarchar(150) NULL,
        [password] nvarchar(255) NOT NULL,
        [is_active] bit NOT NULL DEFAULT ((1)),
        [created_at] datetimeoffset NOT NULL DEFAULT (sysdatetimeoffset()),
        [updated_at] datetimeoffset NOT NULL DEFAULT (sysdatetimeoffset()),
        CONSTRAINT [PK_users] PRIMARY KEY CLUSTERED ([user_id])
    );
END
GO

-- Table: roles
IF OBJECT_ID(N'dbo.roles', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[roles] (
        [role_id] int IDENTITY(1,1) NOT NULL,
        [role_name] nvarchar(50) NOT NULL,
        [module] nvarchar(50) NOT NULL,
        [description] nvarchar(255) NULL,
        CONSTRAINT [PK_roles] PRIMARY KEY CLUSTERED ([role_id])
    );
END
GO

-- Table: user_roles
IF OBJECT_ID(N'dbo.user_roles', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[user_roles] (
        [user_role_id] int IDENTITY(1,1) NOT NULL,
        [user_id] int NOT NULL,
        [role_id] int NOT NULL,
        [assigned_at] datetimeoffset NOT NULL DEFAULT (sysdatetimeoffset()),
        CONSTRAINT [PK_user_roles] PRIMARY KEY CLUSTERED ([user_role_id])
    );
END
GO

-- Table: ftw_asal
IF OBJECT_ID(N'dbo.ftw_asal', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_asal] (
        [asal_id] int IDENTITY(1,1) NOT NULL,
        [nama_asal] nvarchar(100) NOT NULL,
        CONSTRAINT [PK_ftw_asal] PRIMARY KEY CLUSTERED ([asal_id])
    );
END
GO

-- Table: ftw_karyawan
IF OBJECT_ID(N'dbo.ftw_karyawan', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_karyawan] (
        [karyawan_id] int IDENTITY(1,1) NOT NULL,
        [tipe_karyawan] nvarchar(100) NOT NULL,
        CONSTRAINT [PK_ftw_karyawan] PRIMARY KEY CLUSTERED ([karyawan_id])
    );
END
GO

-- Table: ftw_pekerjaan
IF OBJECT_ID(N'dbo.ftw_pekerjaan', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_pekerjaan] (
        [pekerjaan_id] int IDENTITY(1,1) NOT NULL,
        [jenis_pekerjaan] nvarchar(150) NOT NULL,
        CONSTRAINT [PK_ftw_pekerjaan] PRIMARY KEY CLUSTERED ([pekerjaan_id])
    );
END
GO

-- Table: ftw_vendor
IF OBJECT_ID(N'dbo.ftw_vendor', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_vendor] (
        [vendor_id] int IDENTITY(1,1) NOT NULL,
        [nama_vendor] nvarchar(150) NOT NULL,
        CONSTRAINT [PK_ftw_vendor] PRIMARY KEY CLUSTERED ([vendor_id])
    );
END
GO

-- Table: ftw_pekerja
IF OBJECT_ID(N'dbo.ftw_pekerja', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_pekerja] (
        [pekerja_id] int IDENTITY(1,1) NOT NULL,
        [nama_pekerja] nvarchar(150) NOT NULL,
        [umur] int NULL,
        [asal_id] int NULL,
        [karyawan_id] int NULL,
        [vendor_id] int NULL,
        [nama_safety_vendor] nvarchar(150) NULL,
        [tanggal_lahir] date NULL,
        [submitted_at] datetimeoffset NULL DEFAULT (sysdatetimeoffset()),
        [status_upload] nvarchar(50) NULL,
        CONSTRAINT [PK_ftw_pekerja] PRIMARY KEY CLUSTERED ([pekerja_id])
    );
END
GO

-- Table: ftw_kesehatan
IF OBJECT_ID(N'dbo.ftw_kesehatan', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_kesehatan] (
        [kesehatan_id] int IDENTITY(1,1) NOT NULL,
        [pekerja_id] int NOT NULL,
        [tekanan_darah] nvarchar(20) NULL,
        [romberg_test] nvarchar(50) NULL,
        [suhu] float NULL,
        [nadi] int NULL,
        [spo2] int NULL,
        [penyakit_sekarang] nvarchar(500) NULL,
        [riwayat_penyakit] nvarchar(500) NULL,
        [status_kondisi] nvarchar(50) NULL,
        [petugas_medis] nvarchar(150) NULL,
        [status_dilengkapi] bit NOT NULL DEFAULT ((0)),
        [submitted_at] datetimeoffset NULL DEFAULT (sysdatetimeoffset()),
        CONSTRAINT [PK_ftw_kesehatan] PRIMARY KEY CLUSTERED ([kesehatan_id])
    );
END
GO

-- Table: ftw_antrean_kesehatan
IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ftw_antrean_kesehatan] (
        [antrean_id] int IDENTITY(1,1) NOT NULL,
        [pekerja_id] int NOT NULL,
        [tanggal_antrean] date NOT NULL,
        [status_antrean] nvarchar(20) NOT NULL,
        [kesehatan_id] int NULL,
        [pekerjaan_id] int NULL,
        [nama_pekerjaan] nvarchar(150) NULL,
        [deskripsi_pekerjaan] nvarchar(500) NULL,
        [area_kerja] nvarchar(150) NULL,
        [nama_safety] nvarchar(150) NULL,
        [nama_safety_vendor] nvarchar(150) NULL,
        [catatan] nvarchar(255) NULL,
        [created_at] datetimeoffset NOT NULL DEFAULT (sysdatetimeoffset()),
        [created_by] nvarchar(150) NULL,
        [completed_at] datetimeoffset NULL,
        CONSTRAINT [PK_ftw_antrean_kesehatan] PRIMARY KEY CLUSTERED ([antrean_id])
    );
END
GO

-- ---------------------------------------------------------------------------
-- Foreign Key Constraints
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_user_roles_user_id')
    ALTER TABLE [dbo].[user_roles] ADD CONSTRAINT [FK_user_roles_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users] ([user_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_user_roles_role_id')
    ALTER TABLE [dbo].[user_roles] ADD CONSTRAINT [FK_user_roles_role_id] FOREIGN KEY ([role_id]) REFERENCES [dbo].[roles] ([role_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_pekerja_asal_id')
    ALTER TABLE [dbo].[ftw_pekerja] ADD CONSTRAINT [FK_ftw_pekerja_asal_id] FOREIGN KEY ([asal_id]) REFERENCES [dbo].[ftw_asal] ([asal_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_pekerja_karyawan_id')
    ALTER TABLE [dbo].[ftw_pekerja] ADD CONSTRAINT [FK_ftw_pekerja_karyawan_id] FOREIGN KEY ([karyawan_id]) REFERENCES [dbo].[ftw_karyawan] ([karyawan_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_pekerja_vendor_id')
    ALTER TABLE [dbo].[ftw_pekerja] ADD CONSTRAINT [FK_ftw_pekerja_vendor_id] FOREIGN KEY ([vendor_id]) REFERENCES [dbo].[ftw_vendor] ([vendor_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_pekerjaan_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_pekerjaan_id] FOREIGN KEY ([pekerjaan_id]) REFERENCES [dbo].[ftw_pekerjaan] ([pekerjaan_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_kesehatan_pekerja_id')
    ALTER TABLE [dbo].[ftw_kesehatan] ADD CONSTRAINT [FK_ftw_kesehatan_pekerja_id] FOREIGN KEY ([pekerja_id]) REFERENCES [dbo].[ftw_pekerja] ([pekerja_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_pekerja_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_pekerja_id] FOREIGN KEY ([pekerja_id]) REFERENCES [dbo].[ftw_pekerja] ([pekerja_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_kesehatan_id')
    ALTER TABLE [dbo].[ftw_antrean_kesehatan] ADD CONSTRAINT [FK_ftw_antrean_kesehatan_id] FOREIGN KEY ([kesehatan_id]) REFERENCES [dbo].[ftw_kesehatan] ([kesehatan_id]);
GO
-- ---------------------------------------------------------------------------
-- Non-Clustered Performance Indexes
-- ---------------------------------------------------------------------------
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_kesehatan_pekerja_id' AND object_id = OBJECT_ID('dbo.ftw_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_kesehatan_pekerja_id] ON [dbo].[ftw_kesehatan] ([pekerja_id]) INCLUDE ([status_kondisi], [submitted_at]);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_kesehatan_status_kondisi' AND object_id = OBJECT_ID('dbo.ftw_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_kesehatan_status_kondisi] ON [dbo].[ftw_kesehatan] ([status_kondisi]);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_pekerja_submitted_at' AND object_id = OBJECT_ID('dbo.ftw_pekerja'))
    CREATE NONCLUSTERED INDEX [IX_ftw_pekerja_submitted_at] ON [dbo].[ftw_pekerja] ([submitted_at] DESC);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_pekerja_status_upload' AND object_id = OBJECT_ID('dbo.ftw_pekerja'))
    CREATE NONCLUSTERED INDEX [IX_ftw_pekerja_status_upload] ON [dbo].[ftw_pekerja] ([status_upload]);
GO
-- Satu entri antrean AKTIF (menunggu) per pekerja per hari.
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UX_ftw_antrean_active' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE UNIQUE NONCLUSTERED INDEX [UX_ftw_antrean_active] ON [dbo].[ftw_antrean_kesehatan] ([pekerja_id], [tanggal_antrean]) WHERE [status_antrean] = N'menunggu';
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_antrean_tanggal_status' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_antrean_tanggal_status] ON [dbo].[ftw_antrean_kesehatan] ([tanggal_antrean], [status_antrean]);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ftw_antrean_pekerja_id' AND object_id = OBJECT_ID('dbo.ftw_antrean_kesehatan'))
    CREATE NONCLUSTERED INDEX [IX_ftw_antrean_pekerja_id] ON [dbo].[ftw_antrean_kesehatan] ([pekerja_id]) INCLUDE ([status_antrean]);
GO
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_user_roles_user_id' AND object_id = OBJECT_ID('dbo.user_roles'))
    CREATE NONCLUSTERED INDEX [IX_user_roles_user_id] ON [dbo].[user_roles] ([user_id]) INCLUDE ([role_id]);
GO

-- ---------------------------------------------------------------------------
-- Data Seed / Dump
-- ---------------------------------------------------------------------------
-- Data for: users
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[users] ON;
-- Seed users: default passwords hashed with bcrypt (cost 10)
-- Default logins:
--   master: kucing
--   PPKK:   111
--   EHFS:   ehfs
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 1)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (1, N'master', N'master@example.com', N'$2y$10$abcdefghijklmnopqrstu.exoLV9Y8jQnOCDYPjtfpc.W28boB0H2', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 10)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (10, N'PPKK', N'ppkk@example.com', N'$2y$10$111111111111111111111.vmiS54yT7g5EwlKraw4Sq8itoC0Qfrm', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 11)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (11, N'EHFS', N'ehfs@example.com', N'$2y$10$ehfsehfsehfsehfsehfse.QsvV0QF5sPwBXPe0xPL1QlsJJa.Eh7G', 1, '2026-08-12', '2026-08-12');
SET IDENTITY_INSERT [dbo].[users] OFF;
GO

-- Data for: roles
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[roles] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 1)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (1, N'superadmin', N'shared', N'Super Administrator: akses penuh ke semua fitur FTW dan pengguna');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 2)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (2, N'ftw_petugas_medis', N'fittowork', N'FTW - Petugas Medis: data pekerja, kesehatan, dan rekap kondisi');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 3)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (3, N'ftw_ehfs', N'fittowork', N'FTW - EHFS: rekap kondisi pekerja');
SET IDENTITY_INSERT [dbo].[roles] OFF;
GO

-- Data for: user_roles
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[user_roles] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 1)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (1, 1, 1, '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 8)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (8, 10, 2, '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 9)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (9, 11, 3, '2026-08-12');
SET IDENTITY_INSERT [dbo].[user_roles] OFF;
GO

-- Data for: ftw_asal
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ftw_asal] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_asal] WHERE [asal_id] = 1)
    INSERT INTO [dbo].[ftw_asal] ([asal_id], [nama_asal]) VALUES (1, N'Karyawan SMART');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_asal] WHERE [asal_id] = 2)
    INSERT INTO [dbo].[ftw_asal] ([asal_id], [nama_asal]) VALUES (2, N'Vendor/Kontraktor');
SET IDENTITY_INSERT [dbo].[ftw_asal] OFF;
GO

-- Data for: ftw_karyawan
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ftw_karyawan] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 1)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (1, N'Process & Production');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 2)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (2, N'Filling & Marsho');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 3)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (3, N'Bulking');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 4)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (4, N'Warehouse');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 5)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (5, N'Operations');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 6)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (6, N'Quality & Food Safety');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 7)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (7, N'Office & General');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 8)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (8, N'Utility');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 9)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (9, N'Engineering');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 10)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (10, N'EHFS');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 11)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (11, N'Research & Development');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_karyawan] WHERE [karyawan_id] = 12)
    INSERT INTO [dbo].[ftw_karyawan] ([karyawan_id], [tipe_karyawan]) VALUES (12, N'Head Office');
SET IDENTITY_INSERT [dbo].[ftw_karyawan] OFF;
GO

-- Data for: ftw_pekerjaan
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ftw_pekerjaan] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerjaan] WHERE [pekerjaan_id] = 1)
    INSERT INTO [dbo].[ftw_pekerjaan] ([pekerjaan_id], [jenis_pekerjaan]) VALUES (1, N'Ketinggian');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerjaan] WHERE [pekerjaan_id] = 2)
    INSERT INTO [dbo].[ftw_pekerjaan] ([pekerjaan_id], [jenis_pekerjaan]) VALUES (2, N'Ruang Terbatas');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerjaan] WHERE [pekerjaan_id] = 3)
    INSERT INTO [dbo].[ftw_pekerjaan] ([pekerjaan_id], [jenis_pekerjaan]) VALUES (3, N'Lembur');
SET IDENTITY_INSERT [dbo].[ftw_pekerjaan] OFF;
GO

-- Data for: ftw_vendor
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ftw_vendor] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 1)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (1, N'CV Skynet');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 2)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (2, N'PT ATW Solar Indonesia');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 3)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (3, N'PT Citra Cipta Cahaya');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 4)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (4, N'PT Damai Sejahtera Teknik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 5)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (5, N'PT Dharma Protindo Karya');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 6)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (6, N'ISS Indonesia');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 7)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (7, N'PT Pilar Putra Perkasa');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 8)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (8, N'PT Teknindo Global Jaya');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 9)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (9, N'PT Thermax');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_vendor] WHERE [vendor_id] = 10)
    INSERT INTO [dbo].[ftw_vendor] ([vendor_id], [nama_vendor]) VALUES (10, N'ZTE - XL SMART');
SET IDENTITY_INSERT [dbo].[ftw_vendor] OFF;
GO

-- Data for: ftw_pekerja
-- (kosong) Tidak ada data dump untuk tabel transaksional ini.

-- Data for: ftw_kesehatan
-- (kosong) Tidak ada data dump untuk tabel transaksional ini.

-- =============================================================================
-- Setup Login & Ownership Database: fittowork_user
-- =============================================================================
USE [master];
GO

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'fittowork_user')
BEGIN
    CREATE LOGIN [fittowork_user]
        WITH PASSWORD = N'EhfsJaya2026!',
             CHECK_POLICY = OFF,
             CHECK_EXPIRATION = OFF,
             DEFAULT_DATABASE = [fittowork_db];
END
ELSE
BEGIN
    ALTER LOGIN [fittowork_user] WITH DEFAULT_DATABASE = [fittowork_db];
END
GO

IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'fittowork_db')
BEGIN
    ALTER AUTHORIZATION ON DATABASE::[fittowork_db] TO [fittowork_user];
END
GO

