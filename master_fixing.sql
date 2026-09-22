SET IDENTITY_INSERT [dbo].[users] ON;
-- Seed users: default passwords hashed with bcrypt (cost 10)
-- Default logins:
--   master: kucing
IF NOT EXISTS (SELECT 1 FROM [dbo].[users] WHERE [user_id] = 12)
    INSERT INTO [dbo].[users] ([user_id], [nama_lengkap], [email], [password], [is_active], [created_at], [updated_at]) VALUES (12, N'master_new', N'master_new@example.com', N'$2y$10$abcdefghijklmnopqrstu.exoLV9Y8jQnOCDYPjtfpc.W28boB0H2', 1, '2026-08-12', '2026-08-12');
SET IDENTITY_INSERT [dbo].[users] OFF;
GO

SET IDENTITY_INSERT [dbo].[user_roles] ON;
IF NOT EXISTS (SELECT 1 FROM [dbo].[user_roles] WHERE [user_role_id] = 10)
    INSERT INTO [dbo].[user_roles] ([user_role_id], [user_id], [role_id], [assigned_at]) VALUES (10, 12, 1, '2026-08-12');
SET IDENTITY_INSERT [dbo].[user_roles] OFF;
GO