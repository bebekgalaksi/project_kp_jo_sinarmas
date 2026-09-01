-- =============================================================================
-- DUMP DATABASE: sinarmas_integrated
-- Updated: 2026-09-01 10:55:00
-- Complete Schema & Data (Compatible with MSSQL 2019, 2022, 2025 & Azure SQL)
-- Integrated Modules: Fit to Work (Multiple Examinations & Timestamps) & Inspeksi
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'sinarmas_integrated')
BEGIN
    CREATE DATABASE [sinarmas_integrated];
END
GO

USE [sinarmas_integrated];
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
        [nama_pekerjaan] nvarchar(150) NULL,
        [pekerjaan_id] int NULL,
        [deskripsi_pekerjaan] nvarchar(500) NULL,
        [area_kerja] nvarchar(150) NULL,
        [nama_safety] nvarchar(150) NULL,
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

-- Table: ins_lokasi
IF OBJECT_ID(N'dbo.ins_lokasi', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_lokasi] (
        [lokasi_id] int IDENTITY(1,1) NOT NULL,
        [nama_lokasi] nvarchar(150) NOT NULL,
        [id_lokasi] nvarchar(50) NULL DEFAULT (N'0'),
        CONSTRAINT [PK_ins_lokasi] PRIMARY KEY CLUSTERED ([lokasi_id])
    );
END
GO

-- Table: ins_inspeksi
IF OBJECT_ID(N'dbo.ins_inspeksi', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_inspeksi] (
        [inspeksi_id] int IDENTITY(1,1) NOT NULL,
        [user_id] int NOT NULL,
        [lokasi_id] int NOT NULL,
        [tanggal] date NOT NULL,
        [jam] time NOT NULL,
        [jenis_inspeksi] nvarchar(50) NOT NULL,
        [status_inspeksi] nvarchar(50) NOT NULL DEFAULT (N'Baik'),
        CONSTRAINT [PK_ins_inspeksi] PRIMARY KEY CLUSTERED ([inspeksi_id])
    );
END
GO

-- Table: ins_detail_emergency_lamp
IF OBJECT_ID(N'dbo.ins_detail_emergency_lamp', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_detail_emergency_lamp] (
        [el_id] int IDENTITY(1,1) NOT NULL,
        [inspeksi_id] int NOT NULL,
        [bersih_dari_kotoran] bit NOT NULL DEFAULT ((0)),
        [kondisi_lampu_baik] bit NOT NULL DEFAULT ((0)),
        [tidak_ada_penghalang] bit NOT NULL DEFAULT ((0)),
        [terpasang_stabil] bit NOT NULL DEFAULT ((0)),
        [indikator_charge_menyala] bit NOT NULL DEFAULT ((0)),
        [otomatis_menyala_saat_test] bit NOT NULL DEFAULT ((0)),
        [kedua_led_menyala] bit NOT NULL DEFAULT ((0)),
        [arah_fokus_evakuasi] bit NOT NULL DEFAULT ((0)),
        CONSTRAINT [PK_ins_detail_emergency_lamp] PRIMARY KEY CLUSTERED ([el_id])
    );
END
GO

-- Table: ins_detail_safety_shower
IF OBJECT_ID(N'dbo.ins_detail_safety_shower', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_detail_safety_shower] (
        [ss_id] int IDENTITY(1,1) NOT NULL,
        [inspeksi_id] int NOT NULL,
        [mudah_diakses] bit NOT NULL DEFAULT ((0)),
        [main_valve_open] bit NOT NULL DEFAULT ((0)),
        [handle_shower_baik] bit NOT NULL DEFAULT ((0)),
        [shower_menyala_otomatis] bit NOT NULL DEFAULT ((0)),
        [air_shower_jernih] bit NOT NULL DEFAULT ((0)),
        [handle_eyewash_baik] bit NOT NULL DEFAULT ((0)),
        [eyewash_tertutup] bit NOT NULL DEFAULT ((0)),
        [penutup_eyewash_otomatis] bit NOT NULL DEFAULT ((0)),
        [eyewash_menyala_otomatis] bit NOT NULL DEFAULT ((0)),
        [air_eyewash_jernih] bit NOT NULL DEFAULT ((0)),
        [saluran_pembuangan_lancar] bit NOT NULL DEFAULT ((0)),
        CONSTRAINT [PK_ins_detail_safety_shower] PRIMARY KEY CLUSTERED ([ss_id])
    );
END
GO

-- Table: ins_detail_spill_kit
IF OBJECT_ID(N'dbo.ins_detail_spill_kit', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_detail_spill_kit] (
        [sk_id] int IDENTITY(1,1) NOT NULL,
        [inspeksi_id] int NOT NULL,
        [box_kondisi_baik] bit NOT NULL DEFAULT ((0)),
        [hazmat_tersedia_baik] bit NOT NULL DEFAULT ((0)),
        [kacamata_tersedia_baik] bit NOT NULL DEFAULT ((0)),
        [sarung_tangan_tersedia_baik] bit NOT NULL DEFAULT ((0)),
        [masker_tersedia_baik] bit NOT NULL DEFAULT ((0)),
        [kantong_limbah_tersedia_baik] bit NOT NULL DEFAULT ((0)),
        [absorbent_pad_tersedia_baik] bit NOT NULL DEFAULT ((0)),
        CONSTRAINT [PK_ins_detail_spill_kit] PRIMARY KEY CLUSTERED ([sk_id])
    );
END
GO

-- Table: ins_inspeksi_temuan
IF OBJECT_ID(N'dbo.ins_inspeksi_temuan', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_inspeksi_temuan] (
        [temuan_id] int IDENTITY(1,1) NOT NULL,
        [inspeksi_id] int NOT NULL,
        [variabel_inspeksi] nvarchar(255) NOT NULL,
        [catatan] nvarchar(MAX) NULL,
        [bukti_gambar] nvarchar(255) NULL,
        CONSTRAINT [PK_ins_inspeksi_temuan] PRIMARY KEY CLUSTERED ([temuan_id])
    );
END
GO

-- Table: ins_maintenance
IF OBJECT_ID(N'dbo.ins_maintenance', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[ins_maintenance] (
        [maintenance_id] int IDENTITY(1,1) NOT NULL,
        [inspeksi_id] int NOT NULL,
        [user_id] int NOT NULL,
        [tanggal_perbaikan] date NULL,
        [waktu_perbaikan] nvarchar(20) NULL,
        [tindakan_perbaikan] nvarchar(MAX) NULL,
        [hasil_gambar] nvarchar(255) NULL,
        [nama_petugas] nvarchar(150) NULL,
        [status_maintenance] nvarchar(50) NOT NULL DEFAULT (N'Belum diperbaiki'),
        CONSTRAINT [PK_ins_maintenance] PRIMARY KEY CLUSTERED ([maintenance_id])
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
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_pekerja_pekerjaan_id')
    ALTER TABLE [dbo].[ftw_pekerja] ADD CONSTRAINT [FK_ftw_pekerja_pekerjaan_id] FOREIGN KEY ([pekerjaan_id]) REFERENCES [dbo].[ftw_pekerjaan] ([pekerjaan_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ftw_kesehatan_pekerja_id')
    ALTER TABLE [dbo].[ftw_kesehatan] ADD CONSTRAINT [FK_ftw_kesehatan_pekerja_id] FOREIGN KEY ([pekerja_id]) REFERENCES [dbo].[ftw_pekerja] ([pekerja_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_inspeksi_user_id')
    ALTER TABLE [dbo].[ins_inspeksi] ADD CONSTRAINT [FK_ins_inspeksi_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users] ([user_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_inspeksi_lokasi_id')
    ALTER TABLE [dbo].[ins_inspeksi] ADD CONSTRAINT [FK_ins_inspeksi_lokasi_id] FOREIGN KEY ([lokasi_id]) REFERENCES [dbo].[ins_lokasi] ([lokasi_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_detail_emergency_lamp_inspeksi_id')
    ALTER TABLE [dbo].[ins_detail_emergency_lamp] ADD CONSTRAINT [FK_ins_detail_emergency_lamp_inspeksi_id] FOREIGN KEY ([inspeksi_id]) REFERENCES [dbo].[ins_inspeksi] ([inspeksi_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_detail_safety_shower_inspeksi_id')
    ALTER TABLE [dbo].[ins_detail_safety_shower] ADD CONSTRAINT [FK_ins_detail_safety_shower_inspeksi_id] FOREIGN KEY ([inspeksi_id]) REFERENCES [dbo].[ins_inspeksi] ([inspeksi_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_detail_spill_kit_inspeksi_id')
    ALTER TABLE [dbo].[ins_detail_spill_kit] ADD CONSTRAINT [FK_ins_detail_spill_kit_inspeksi_id] FOREIGN KEY ([inspeksi_id]) REFERENCES [dbo].[ins_inspeksi] ([inspeksi_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_inspeksi_temuan_inspeksi_id')
    ALTER TABLE [dbo].[ins_inspeksi_temuan] ADD CONSTRAINT [FK_ins_inspeksi_temuan_inspeksi_id] FOREIGN KEY ([inspeksi_id]) REFERENCES [dbo].[ins_inspeksi] ([inspeksi_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_maintenance_inspeksi_id')
    ALTER TABLE [dbo].[ins_maintenance] ADD CONSTRAINT [FK_ins_maintenance_inspeksi_id] FOREIGN KEY ([inspeksi_id]) REFERENCES [dbo].[ins_inspeksi] ([inspeksi_id]);
GO
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_ins_maintenance_user_id')
    ALTER TABLE [dbo].[ins_maintenance] ADD CONSTRAINT [FK_ins_maintenance_user_id] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users] ([user_id]);
GO

-- ---------------------------------------------------------------------------
-- Data Seed / Dump
-- ---------------------------------------------------------------------------
-- Data for: users
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[users] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 1)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (1, N'master', N'master@example.com', N'kucing', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 10)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (10, N'PPKK', N'ppkk@example.com', N'111', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 11)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (11, N'EHFS', N'ehfs@example.com', N'ehfs', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 13)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (13, N'inspektor 1', N'inspektor1@example.com', N'222', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 14)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (14, N'inspektor 2', N'inspektor2@example.com', N'333', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 15)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (15, N'user 1', N'user1@example.com', N'444', 1, '2026-08-12', '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 16)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (16, N'user 2', N'user2@example.com', N'555', 1, '2026-08-12', '2026-08-12');
SET IDENTITY_INSERT [dbo].[users] OFF;
GO

-- Data for: roles
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[roles] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 1)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (1, N'superadmin', N'shared', N'Super Administrator: akses ke semua modul (Inspeksi + Fit to Work)');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 2)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (2, N'ftw_petugas_medis', N'fittowork', N'FTW - Petugas Medis: data pekerja, kesehatan, dan rekap kondisi');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 3)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (3, N'ftw_ehfs', N'fittowork', N'FTW - EHFS: rekap kondisi saja');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 4)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (4, N'ftw_safety', N'fittowork', N'FTW - Safety: data pekerja saja');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 5)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (5, N'ins_supervisor', N'inspeksi', N'Inspeksi - Supervisor: manajemen lokasi dan semua fitur inspeksi');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 6)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (6, N'ins_inspektor', N'inspeksi', N'Inspeksi - Inspektor: checklist dan maintenance');
IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [role_id] = 7)
    INSERT INTO [dbo].[roles] ([role_id], [role_name], [module], [description]) VALUES (7, N'ins_user', N'inspeksi', N'Inspeksi - User: akses baca data inspeksi');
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
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 10)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (10, 11, 5, '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 12)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (12, 13, 6, '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 13)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (13, 14, 6, '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 14)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (14, 15, 7, '2026-08-12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 15)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (15, 16, 7, '2026-08-12');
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
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ftw_pekerja] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerja] WHERE [pekerja_id] = 1)
    INSERT INTO [dbo].[ftw_pekerja] ([pekerja_id], [nama_pekerja], [umur], [asal_id], [karyawan_id], [vendor_id], [nama_pekerjaan], [pekerjaan_id], [deskripsi_pekerjaan], [area_kerja], [nama_safety], [submitted_at], [status_upload]) VALUES (1, N'Jogi', 24, 1, 10, NULL, N'Code', 3, N'Koding ', N'Kantor', NULL, '2026-08-10', N'uploaded');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerja] WHERE [pekerja_id] = 3)
    INSERT INTO [dbo].[ftw_pekerja] ([pekerja_id], [nama_pekerja], [umur], [asal_id], [karyawan_id], [vendor_id], [nama_pekerjaan], [pekerjaan_id], [deskripsi_pekerjaan], [area_kerja], [nama_safety], [submitted_at], [status_upload]) VALUES (3, N'Henry', 24, 1, 9, NULL, N'Inspektor Limbah B3', 3, NULL, N'Kantor', NULL, '2026-08-10', N'pending');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerja] WHERE [pekerja_id] = 4)
    INSERT INTO [dbo].[ftw_pekerja] ([pekerja_id], [nama_pekerja], [umur], [asal_id], [karyawan_id], [vendor_id], [nama_pekerjaan], [pekerjaan_id], [deskripsi_pekerjaan], [area_kerja], [nama_safety], [submitted_at], [status_upload]) VALUES (4, N'Randy', 22, 1, 1, NULL, N'K3', 3, NULL, N'Production', NULL, '2026-08-10', N'uploaded');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerja] WHERE [pekerja_id] = 5)
    INSERT INTO [dbo].[ftw_pekerja] ([pekerja_id], [nama_pekerja], [umur], [asal_id], [karyawan_id], [vendor_id], [nama_pekerjaan], [pekerjaan_id], [deskripsi_pekerjaan], [area_kerja], [nama_safety], [submitted_at], [status_upload]) VALUES (5, N'Rifki', 24, 2, NULL, 8, N'Kuras tangki minyak', 2, N'Pengurasan tangki no 3', N'Fractionation 1', N'Rizal', '2026-08-20', N'uploaded');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_pekerja] WHERE [pekerja_id] = 6)
    INSERT INTO [dbo].[ftw_pekerja] ([pekerja_id], [nama_pekerja], [umur], [asal_id], [karyawan_id], [vendor_id], [nama_pekerjaan], [pekerjaan_id], [deskripsi_pekerjaan], [area_kerja], [nama_safety], [submitted_at], [status_upload]) VALUES (6, N'randoy', 21, 1, 10, NULL, N'inspeksi', 1, N'inspeksi inlet', N'Rev 1', N'Randy', '2026-08-20', N'uploaded');
SET IDENTITY_INSERT [dbo].[ftw_pekerja] OFF;
GO

-- Data for: ftw_kesehatan
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ftw_kesehatan] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_kesehatan] WHERE [kesehatan_id] = 2)
    INSERT INTO [dbo].[ftw_kesehatan] ([kesehatan_id], [pekerja_id], [tekanan_darah], [romberg_test], [suhu], [nadi], [spo2], [penyakit_sekarang], [riwayat_penyakit], [status_kondisi], [petugas_medis], [status_dilengkapi], [submitted_at]) VALUES (2, 1, N'110/70', N'Negatif', 38.0, 60, 98, N'Demam', N'Autoimun', N'UNFIT', N'Pendik', 1, '2026-08-10 08:30:00.0000000 +07:00');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_kesehatan] WHERE [kesehatan_id] = 3)
    INSERT INTO [dbo].[ftw_kesehatan] ([kesehatan_id], [pekerja_id], [tekanan_darah], [romberg_test], [suhu], [nadi], [spo2], [penyakit_sekarang], [riwayat_penyakit], [status_kondisi], [petugas_medis], [status_dilengkapi], [submitted_at]) VALUES (3, 4, N'120/80', N'Negatif', 37.0, 90, 99, N'-', N'-', N'FIT', N'PPKK', 1, '2026-08-11 09:15:00.0000000 +07:00');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_kesehatan] WHERE [kesehatan_id] = 4)
    INSERT INTO [dbo].[ftw_kesehatan] ([kesehatan_id], [pekerja_id], [tekanan_darah], [romberg_test], [suhu], [nadi], [spo2], [penyakit_sekarang], [riwayat_penyakit], [status_kondisi], [petugas_medis], [status_dilengkapi], [submitted_at]) VALUES (4, 5, N'120/80', N'Negatif', 37.0, 78, 99, N'-', N'-', N'FIT', N'Bayu', 1, '2026-08-20 08:00:00.0000000 +07:00');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_kesehatan] WHERE [kesehatan_id] = 5)
    INSERT INTO [dbo].[ftw_kesehatan] ([kesehatan_id], [pekerja_id], [tekanan_darah], [romberg_test], [suhu], [nadi], [spo2], [penyakit_sekarang], [riwayat_penyakit], [status_kondisi], [petugas_medis], [status_dilengkapi], [submitted_at]) VALUES (5, 6, N'120/80', N'Negatif', 36.0, 90, 97, N'-', N'-', N'FIT', N'PPKK', 1, '2026-08-20 10:20:00.0000000 +07:00');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ftw_kesehatan] WHERE [kesehatan_id] = 6)
    INSERT INTO [dbo].[ftw_kesehatan] ([kesehatan_id], [pekerja_id], [tekanan_darah], [romberg_test], [suhu], [nadi], [spo2], [penyakit_sekarang], [riwayat_penyakit], [status_kondisi], [petugas_medis], [status_dilengkapi], [submitted_at]) VALUES (6, 1, N'120/80', N'Negatif', 36.6, 76, 99, N'-', N'Autoimun', N'FIT', N'Pendik', 1, '2026-08-10 14:45:00.0000000 +07:00');
SET IDENTITY_INSERT [dbo].[ftw_kesehatan] OFF;
GO

-- Data for: ins_lokasi
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_lokasi] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 1)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (1, N'H1 Emergency Door 3', N'SBY_EL_01');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 2)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (2, N'H1 Emergency Door 4', N'SBY_EL_02');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 3)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (3, N'H1 Emergency Door 6', N'SBY_EL_03');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 4)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (4, N'Tangga Lt. 2 Marsho', N'SBY_EL_04');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 5)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (5, N'Lorong Lt. 2 Marsho Hidrant No. 44', N'SBY_EL_05');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 6)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (6, N'Tangga Lt. 3 Emballage Marsho', N'SBY_EL_06');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 7)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (7, N'Tangga Lt. 1 Marsho', N'SBY_EL_07');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 8)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (8, N'Tangga Masuk H1 Lt. 1 Marsho', N'SBY_EL_08');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 9)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (9, N'Tangga Masuk H1 Lt. 2 Marsho', N'SBY_EL_09');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 10)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (10, N'Pintu Masuk Ingredient Marsho', N'SBY_EL_10');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 11)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (11, N'Lorong Ingredient Marsho', N'SBY_EL_11');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 12)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (12, N'Depan Office Filling', N'SBY_EL_12');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 13)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (13, N'Depan AHU Filling', N'SBY_EL_13');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 14)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (14, N'Lorong EPHE', N'SBY_EL_14');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 15)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (15, N'Lorong H2 Filling', N'SBY_EL_15');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 16)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (16, N'H2 Robot Packing Karton Filling', N'SBY_EL_16');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 17)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (17, N'H1 Serac Filling', N'SBY_EL_17');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 18)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (18, N'H1 Mesin Mac16 Filling', N'SBY_EL_18');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 19)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (19, N'Depan Ruang Kontrol Fraksinasi 1-2  Lt. 2', N'SBY_EL_19');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 20)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (20, N'Depan Ruang Ref 1-2 Lt. 2', N'SBY_EL_20');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 21)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (21, N'Depan Ruang Ref 1-2 Lt. 3', N'SBY_EL_21');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 22)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (22, N'Timur Ruang Kontrol Fraksinasi 1-2', N'SBY_EL_22');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 23)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (23, N'Tangga Selatan Ruang Fraksinasi 1-2', N'SBY_EL_23');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 24)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (24, N'Ruang Kontrol Panel Ref 1-2 Lt 2', N'SBY_EL_24');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 25)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (25, N'Ruang Kontrol Panel Fraksinasi 1-2 Lt 2', N'SBY_EL_25');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 26)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (26, N'Tangga Ref 1-2 Lt. 1', N'SBY_EL_26');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 27)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (27, N'Tangga Lt 2 Ruang Kontrol Ref 3-4', N'SBY_EL_27');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 28)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (28, N'Tangga Utara Lt 2 Ref 3-4', N'SBY_EL_28');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 29)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (29, N'Tangga Lt 3 Ruang Ref 3-4', N'SBY_EL_29');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 30)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (30, N'Tangga Utara Ref 3-4 Lt 3', N'SBY_EL_30');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 31)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (31, N'Tangga Lt 4 Ref 3-4', N'SBY_EL_31');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 32)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (32, N'Tangga Lt 5 Ref 3-4', N'SBY_EL_32');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 33)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (33, N'Tangga Lift Barang WH Spare Part Lt 1', N'SBY_EL_33');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 34)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (34, N'Tangga Lift Barang WH Spare Part Lt 2', N'SBY_EL_34');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 35)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (35, N'Hidrant GBJ Marsho No. 50', N'SBY_EL_35');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 36)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (36, N'Depan Lab Lt 1', N'SBY_EL_36');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 37)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (37, N'Tangga WHP Lt 2', N'SBY_EL_37');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 38)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (38, N'Tangga WTP Lt 2 Sebelah Pompa Aerasi', N'SBY_EL_38');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 39)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (39, N'Depan Kantor WTP Lt 3', N'SBY_EL_39');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 40)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (40, N'Tangga Kantin Lt.2', N'SBY_EL_40');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 41)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (41, N'Tangga Mushola Lt. 2', N'SBY_EL_41');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 42)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (42, N'TPS Limbah B3 Umum', N'SBY_SS_01');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 43)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (43, N'TPS FABA', N'SBY_SS_02');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 44)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (44, N'WH Spare Part', N'SBY_SS_03');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 45)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (45, N'TPS SBE Ref 1', N'SBY_SS_04');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 46)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (46, N'Lab Lt. 2', N'SBY_SS_05');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 47)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (47, N'Lab Lt. 3', N'SBY_SS_06');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 48)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (48, N'TPS SBE Ref 3', N'SBY_SS_07');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 49)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (49, N'WTP Lt. 2', N'SBY_SS_08');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 50)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (50, N'WTP Lt. 3', N'SBY_SS_09');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 51)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (51, N'TPS LB3 Umum', N'SBY_SK_01');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 52)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (52, N'TPS FABA', N'SBY_SK_02');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 53)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (53, N'WH Spare Partt', N'SBY_SK_03');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 54)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (54, N'TPS SBE Ref 1-2', N'SBY_SK_04');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_lokasi] WHERE [lokasi_id] = 55)
    INSERT INTO [dbo].[ins_lokasi] ([lokasi_id], [nama_lokasi], [id_lokasi]) VALUES (55, N'Ayam', N'EL_26');
SET IDENTITY_INSERT [dbo].[ins_lokasi] OFF;
GO

-- Data for: ins_inspeksi
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_inspeksi] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 109068)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (109068, 11, 11, '2026-08-06', '15:14:34', N'Emergency Lamp', N'Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 116309)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (116309, 11, 12, '2026-08-06', '15:14:16', N'Emergency Lamp', N'Tidak Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 393302)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (393302, 11, 10, '2026-08-06', '16:40:40', N'Emergency Lamp', N'Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 403709)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (403709, 11, 53, '2026-08-06', '13:43:37', N'Spill Kit', N'Tidak Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 737231)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (737231, 1, 14, '2026-08-20', '13:05:54', N'Emergency Lamp', N'Tidak Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 753143)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (753143, 13, 47, '2026-08-20', '14:27:27', N'Safety Shower', N'Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 840907)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (840907, 11, 52, '2026-08-06', '15:15:22', N'Spill Kit', N'Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 848170)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (848170, 11, 46, '2026-08-06', '15:12:11', N'Safety Shower', N'Baik');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi] WHERE [inspeksi_id] = 995664)
    INSERT INTO [dbo].[ins_inspeksi] ([inspeksi_id], [user_id], [lokasi_id], [tanggal], [jam], [jenis_inspeksi], [status_inspeksi]) VALUES (995664, 11, 4, '2026-08-06', '16:39:28', N'Emergency Lamp', N'Tidak Baik');
SET IDENTITY_INSERT [dbo].[ins_inspeksi] OFF;
GO

-- Data for: ins_detail_emergency_lamp
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_detail_emergency_lamp] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_emergency_lamp] WHERE [el_id] = 7)
    INSERT INTO [dbo].[ins_detail_emergency_lamp] ([el_id], [inspeksi_id], [bersih_dari_kotoran], [kondisi_lampu_baik], [tidak_ada_penghalang], [terpasang_stabil], [indikator_charge_menyala], [otomatis_menyala_saat_test], [kedua_led_menyala], [arah_fokus_evakuasi]) VALUES (7, 116309, 1, 1, 1, 1, 0, 1, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_emergency_lamp] WHERE [el_id] = 8)
    INSERT INTO [dbo].[ins_detail_emergency_lamp] ([el_id], [inspeksi_id], [bersih_dari_kotoran], [kondisi_lampu_baik], [tidak_ada_penghalang], [terpasang_stabil], [indikator_charge_menyala], [otomatis_menyala_saat_test], [kedua_led_menyala], [arah_fokus_evakuasi]) VALUES (8, 109068, 1, 1, 1, 1, 1, 1, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_emergency_lamp] WHERE [el_id] = 9)
    INSERT INTO [dbo].[ins_detail_emergency_lamp] ([el_id], [inspeksi_id], [bersih_dari_kotoran], [kondisi_lampu_baik], [tidak_ada_penghalang], [terpasang_stabil], [indikator_charge_menyala], [otomatis_menyala_saat_test], [kedua_led_menyala], [arah_fokus_evakuasi]) VALUES (9, 995664, 0, 1, 1, 1, 1, 1, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_emergency_lamp] WHERE [el_id] = 10)
    INSERT INTO [dbo].[ins_detail_emergency_lamp] ([el_id], [inspeksi_id], [bersih_dari_kotoran], [kondisi_lampu_baik], [tidak_ada_penghalang], [terpasang_stabil], [indikator_charge_menyala], [otomatis_menyala_saat_test], [kedua_led_menyala], [arah_fokus_evakuasi]) VALUES (10, 393302, 1, 1, 1, 1, 1, 1, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_emergency_lamp] WHERE [el_id] = 12)
    INSERT INTO [dbo].[ins_detail_emergency_lamp] ([el_id], [inspeksi_id], [bersih_dari_kotoran], [kondisi_lampu_baik], [tidak_ada_penghalang], [terpasang_stabil], [indikator_charge_menyala], [otomatis_menyala_saat_test], [kedua_led_menyala], [arah_fokus_evakuasi]) VALUES (12, 737231, 1, 1, 1, 1, 0, 1, 1, 1);
SET IDENTITY_INSERT [dbo].[ins_detail_emergency_lamp] OFF;
GO

-- Data for: ins_detail_safety_shower
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_detail_safety_shower] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_safety_shower] WHERE [ss_id] = 3)
    INSERT INTO [dbo].[ins_detail_safety_shower] ([ss_id], [inspeksi_id], [mudah_diakses], [main_valve_open], [handle_shower_baik], [shower_menyala_otomatis], [air_shower_jernih], [handle_eyewash_baik], [eyewash_tertutup], [penutup_eyewash_otomatis], [eyewash_menyala_otomatis], [air_eyewash_jernih], [saluran_pembuangan_lancar]) VALUES (3, 848170, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_safety_shower] WHERE [ss_id] = 5)
    INSERT INTO [dbo].[ins_detail_safety_shower] ([ss_id], [inspeksi_id], [mudah_diakses], [main_valve_open], [handle_shower_baik], [shower_menyala_otomatis], [air_shower_jernih], [handle_eyewash_baik], [eyewash_tertutup], [penutup_eyewash_otomatis], [eyewash_menyala_otomatis], [air_eyewash_jernih], [saluran_pembuangan_lancar]) VALUES (5, 753143, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1);
SET IDENTITY_INSERT [dbo].[ins_detail_safety_shower] OFF;
GO

-- Data for: ins_detail_spill_kit
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_detail_spill_kit] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_spill_kit] WHERE [sk_id] = 5)
    INSERT INTO [dbo].[ins_detail_spill_kit] ([sk_id], [inspeksi_id], [box_kondisi_baik], [hazmat_tersedia_baik], [kacamata_tersedia_baik], [sarung_tangan_tersedia_baik], [masker_tersedia_baik], [kantong_limbah_tersedia_baik], [absorbent_pad_tersedia_baik]) VALUES (5, 403709, 0, 1, 1, 1, 1, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_detail_spill_kit] WHERE [sk_id] = 6)
    INSERT INTO [dbo].[ins_detail_spill_kit] ([sk_id], [inspeksi_id], [box_kondisi_baik], [hazmat_tersedia_baik], [kacamata_tersedia_baik], [sarung_tangan_tersedia_baik], [masker_tersedia_baik], [kantong_limbah_tersedia_baik], [absorbent_pad_tersedia_baik]) VALUES (6, 840907, 1, 1, 1, 1, 1, 1, 1);
SET IDENTITY_INSERT [dbo].[ins_detail_spill_kit] OFF;
GO

-- Data for: ins_inspeksi_temuan
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_inspeksi_temuan] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi_temuan] WHERE [temuan_id] = 123296)
    INSERT INTO [dbo].[ins_inspeksi_temuan] ([temuan_id], [inspeksi_id], [variabel_inspeksi], [catatan], [bukti_gambar]) VALUES (123296, 737231, N'Indikator menyala merah jika keadaan charge', N'Lampu tidak menyala', N'ppkklogo_dd31f2.png');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi_temuan] WHERE [temuan_id] = 562489)
    INSERT INTO [dbo].[ins_inspeksi_temuan] ([temuan_id], [inspeksi_id], [variabel_inspeksi], [catatan], [bukti_gambar]) VALUES (562489, 403709, N'Box spill kit dalam kondisi baik', N'Test', N'magang_-_public_9dff77.png');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi_temuan] WHERE [temuan_id] = 673710)
    INSERT INTO [dbo].[ins_inspeksi_temuan] ([temuan_id], [inspeksi_id], [variabel_inspeksi], [catatan], [bukti_gambar]) VALUES (673710, 995664, N'Lampu bersih dari debu, kotoran, atau sarang serangga', N'Lampu kotor', N'39ae6fe4Foto075402_1870e3.png');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_inspeksi_temuan] WHERE [temuan_id] = 822594)
    INSERT INTO [dbo].[ins_inspeksi_temuan] ([temuan_id], [inspeksi_id], [variabel_inspeksi], [catatan], [bukti_gambar]) VALUES (822594, 116309, N'Indikator menyala merah jika keadaan charge', N'Indikator merah tidak terang', N'39ae6fe4Foto075402_3923e7.png');
SET IDENTITY_INSERT [dbo].[ins_inspeksi_temuan] OFF;
GO

-- Data for: ins_maintenance
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET IDENTITY_INSERT [dbo].[ins_maintenance] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_maintenance] WHERE [maintenance_id] = 19)
    INSERT INTO [dbo].[ins_maintenance] ([maintenance_id], [inspeksi_id], [user_id], [tanggal_perbaikan], [waktu_perbaikan], [tindakan_perbaikan], [hasil_gambar], [nama_petugas], [status_maintenance]) VALUES (19, 403709, 11, NULL, NULL, N'Menunggu tindakan perbaikan atas ketidaksesuaian hasil inspeksi.', NULL, NULL, N'Belum diperbaiki');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_maintenance] WHERE [maintenance_id] = 21)
    INSERT INTO [dbo].[ins_maintenance] ([maintenance_id], [inspeksi_id], [user_id], [tanggal_perbaikan], [waktu_perbaikan], [tindakan_perbaikan], [hasil_gambar], [nama_petugas], [status_maintenance]) VALUES (21, 116309, 11, '2026-08-06', N'15:16:00.0000000', N'Lampu sudah diganti', N'80ac7e2dFoto081554_0061ca.jpg', N'EHFS Team', N'Sudah diperbaiki');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_maintenance] WHERE [maintenance_id] = 22)
    INSERT INTO [dbo].[ins_maintenance] ([maintenance_id], [inspeksi_id], [user_id], [tanggal_perbaikan], [waktu_perbaikan], [tindakan_perbaikan], [hasil_gambar], [nama_petugas], [status_maintenance]) VALUES (22, 995664, 11, NULL, NULL, N'Menunggu tindakan perbaikan atas ketidaksesuaian hasil inspeksi.', NULL, NULL, N'Belum diperbaiki');
IF NOT EXISTS (SELECT 1 FROM [dbo].[ins_maintenance] WHERE [maintenance_id] = 23)
    INSERT INTO [dbo].[ins_maintenance] ([maintenance_id], [inspeksi_id], [user_id], [tanggal_perbaikan], [waktu_perbaikan], [tindakan_perbaikan], [hasil_gambar], [nama_petugas], [status_maintenance]) VALUES (23, 737231, 1, '2026-08-20', N'11:00:00.0000000', N'Mengganti lampu', N'account_361372.png', N'EHFS Team', N'Sudah diperbaiki');
SET IDENTITY_INSERT [dbo].[ins_maintenance] OFF;
GO
