-- =============================================================================
-- init_combined.sql  ·  Skema Database Gabungan: Fit to Work + Inspeksi
-- Versi: 1.0  |  Dibuat: 2026-08-12
-- Menggabungkan init_fittowork.sql dan init_inspeksi.sql menjadi satu skema
-- dengan sistem role terpusat dan prefix tabel domain (ftw_* / ins_*)
-- =============================================================================


-- ---------------------------------------------------------------------------
-- 0. Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ---------------------------------------------------------------------------
-- 1. ENUM Types (untuk modul Inspeksi)
--    Tidak ada konflik dengan FTW karena FTW tidak menggunakan ENUM.
--    user_role ENUM dari skema lama DIHAPUS — diganti tabel roles.
-- ---------------------------------------------------------------------------

CREATE TYPE jenis_inspeksi_enum AS ENUM (
    'Emergency Lamp',
    'Safety Shower',
    'Spill Kit'
);

CREATE TYPE status_inspeksi_enum AS ENUM (
    'Baik',
    'Tidak Baik'
);


-- ===========================================================================
-- 2. SHARED TABLES — Auth & Otorisasi (sumber kebenaran tunggal)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 2.1 Tabel: users
--     Menggantikan tabel users di kedua sistem lama.
--     Login identifier: nama_lengkap (UNIQUE).
--     Email opsional tapi unik jika diisi.
--     Kolom role DIHAPUS — dipindah ke user_roles.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    user_id      SERIAL       PRIMARY KEY,
    nama_lengkap VARCHAR(150) NOT NULL UNIQUE,     -- Login identifier; validasi duplikat di endpoint tambah user
    email        VARCHAR(150) UNIQUE,              -- Opsional; unik jika diisi
    password     VARCHAR(255) NOT NULL,            -- Plaintext sesuai desain sistem lama; RESET_REQUIRED = wajib ganti
    is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_users_nama_lengkap ON users (nama_lengkap);
CREATE INDEX IF NOT EXISTS ix_users_email        ON users (email) WHERE email IS NOT NULL;


-- ---------------------------------------------------------------------------
-- 2.2 Tabel: roles
--     7 role sistem: 1 shared (superadmin), 3 FTW, 3 Inspeksi.
--     Kolom module menentukan modul mana yang dapat diakses role ini.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    role_id     SERIAL      PRIMARY KEY,
    role_name   VARCHAR(50) NOT NULL UNIQUE,
    module      VARCHAR(50) NOT NULL CHECK (module IN ('shared', 'fittowork', 'inspeksi')),
    description VARCHAR(255)
);


-- ---------------------------------------------------------------------------
-- 2.3 Tabel: user_roles
--     Junction table many-to-many: satu user bisa punya lebih dari satu role.
--     Contoh: user dengan ftw_petugas_medis + ins_inspektor punya akses ke 2 modul.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_roles (
    user_role_id SERIAL      PRIMARY KEY,
    user_id      INTEGER     NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    role_id      INTEGER     NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    assigned_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, role_id)
);

CREATE INDEX IF NOT EXISTS ix_user_roles_user_id ON user_roles (user_id);
CREATE INDEX IF NOT EXISTS ix_user_roles_role_id ON user_roles (role_id);


-- ===========================================================================
-- 3. FIT TO WORK TABLES (prefix: ftw_)
--    Sumber: init_fittowork.sql
--    Perubahan: rename tabel + sesuaikan FK internal.
--    Kolom tidak ada yang berubah.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 3.1 Tabel: ftw_asal  (was: asal)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ftw_asal (
    asal_id   SERIAL       PRIMARY KEY,
    nama_asal VARCHAR(100) NOT NULL
);


-- ---------------------------------------------------------------------------
-- 3.2 Tabel: ftw_karyawan  (was: karyawan)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ftw_karyawan (
    karyawan_id   SERIAL       PRIMARY KEY,
    tipe_karyawan VARCHAR(100) NOT NULL
);


-- ---------------------------------------------------------------------------
-- 3.3 Tabel: ftw_vendor  (was: vendor)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ftw_vendor (
    vendor_id   SERIAL       PRIMARY KEY,
    nama_vendor VARCHAR(150) NOT NULL
);


-- ---------------------------------------------------------------------------
-- 3.4 Tabel: ftw_pekerjaan  (was: pekerjaan)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ftw_pekerjaan (
    pekerjaan_id    SERIAL       PRIMARY KEY,
    jenis_pekerjaan VARCHAR(150) NOT NULL
);


-- ---------------------------------------------------------------------------
-- 3.5 Tabel: ftw_pekerja  (was: pekerja)
--     FK internal diperbarui ke ftw_asal, ftw_karyawan, ftw_vendor, ftw_pekerjaan.
--     nama_safety adalah VARCHAR (bukan FK ke users) — tidak berubah.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ftw_pekerja (
    pekerja_id          SERIAL       PRIMARY KEY,
    nama_pekerja        VARCHAR(150) NOT NULL,
    umur                INTEGER,
    asal_id             INTEGER REFERENCES ftw_asal(asal_id),
    karyawan_id         INTEGER REFERENCES ftw_karyawan(karyawan_id),
    vendor_id           INTEGER REFERENCES ftw_vendor(vendor_id),
    nama_pekerjaan      VARCHAR(150),
    pekerjaan_id        INTEGER REFERENCES ftw_pekerjaan(pekerjaan_id),
    deskripsi_pekerjaan VARCHAR(500),
    area_kerja          VARCHAR(150),
    nama_safety         VARCHAR(150),   -- Nama orang, bukan FK ke users
    submitted_at        TIMESTAMPTZ DEFAULT NOW(),
    status_upload       VARCHAR(50)
);


-- ---------------------------------------------------------------------------
-- 3.6 Tabel: ftw_kesehatan  (was: kesehatan)
--     petugas_medis adalah VARCHAR (nama orang) — tidak berubah.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ftw_kesehatan (
    kesehatan_id      SERIAL      PRIMARY KEY,
    pekerja_id        INTEGER     NOT NULL REFERENCES ftw_pekerja(pekerja_id),
    tekanan_darah     VARCHAR(20),
    romberg_test      VARCHAR(50),
    suhu              FLOAT,
    nadi              INTEGER,
    spo2              INTEGER,
    penyakit_sekarang VARCHAR(500),
    riwayat_penyakit  VARCHAR(500),
    status_kondisi    VARCHAR(50),
    petugas_medis     VARCHAR(150),  -- Nama orang, bukan FK ke users
    status_dilengkapi BOOLEAN     NOT NULL DEFAULT FALSE,
    submitted_at      TIMESTAMPTZ DEFAULT NOW()
);


-- ===========================================================================
-- 4. INSPEKSI TABLES (prefix: ins_)
--    Sumber: init_inspeksi.sql
--    Perubahan penting: user_id di ins_inspeksi dan ins_maintenance
--    sekarang merujuk ke users.user_id yang baru (setelah migrasi ID di-remap).
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 4.1 Tabel: ins_lokasi  (was: lokasi)
--     id_lokasi dibuat UNIQUE untuk mencegah duplikat saat seed/migrasi.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_lokasi (
    lokasi_id   SERIAL      PRIMARY KEY,
    nama_lokasi VARCHAR(150) NOT NULL,
    id_lokasi   VARCHAR(50) DEFAULT '0'
);

CREATE UNIQUE INDEX IF NOT EXISTS uix_ins_lokasi_id_lokasi ON ins_lokasi (id_lokasi);
CREATE INDEX IF NOT EXISTS ix_ins_lokasi_id_lokasi ON ins_lokasi (id_lokasi);


-- ---------------------------------------------------------------------------
-- 4.2 Tabel: ins_inspeksi  (was: inspeksi)
--     FK user_id -> users(user_id) baru setelah migrasi ID di-remap.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_inspeksi (
    inspeksi_id     SERIAL               PRIMARY KEY,
    user_id         INTEGER              NOT NULL
                        REFERENCES users(user_id) ON DELETE CASCADE,
    lokasi_id       INTEGER              NOT NULL
                        REFERENCES ins_lokasi(lokasi_id) ON DELETE RESTRICT,
    tanggal         DATE                 NOT NULL,
    jam             TIME                 NOT NULL,
    jenis_inspeksi  jenis_inspeksi_enum  NOT NULL,
    status_inspeksi status_inspeksi_enum NOT NULL DEFAULT 'Baik'
);

CREATE INDEX IF NOT EXISTS ix_ins_inspeksi_user_id         ON ins_inspeksi (user_id);
CREATE INDEX IF NOT EXISTS ix_ins_inspeksi_lokasi_id       ON ins_inspeksi (lokasi_id);
CREATE INDEX IF NOT EXISTS ix_ins_inspeksi_jenis_inspeksi  ON ins_inspeksi (jenis_inspeksi);
CREATE INDEX IF NOT EXISTS ix_ins_inspeksi_status_inspeksi ON ins_inspeksi (status_inspeksi);


-- ---------------------------------------------------------------------------
-- 4.3 Tabel: ins_detail_emergency_lamp  (was: detail_emergency_lamp)
--     8 item checklist Emergency Lamp.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_detail_emergency_lamp (
    el_id                      SERIAL  PRIMARY KEY,
    inspeksi_id                INTEGER NOT NULL UNIQUE
                                   REFERENCES ins_inspeksi(inspeksi_id) ON DELETE CASCADE,
    bersih_dari_kotoran        BOOLEAN NOT NULL DEFAULT FALSE,
    kondisi_lampu_baik         BOOLEAN NOT NULL DEFAULT FALSE,
    tidak_ada_penghalang       BOOLEAN NOT NULL DEFAULT FALSE,
    terpasang_stabil           BOOLEAN NOT NULL DEFAULT FALSE,
    indikator_charge_menyala   BOOLEAN NOT NULL DEFAULT FALSE,
    otomatis_menyala_saat_test BOOLEAN NOT NULL DEFAULT FALSE,
    kedua_led_menyala          BOOLEAN NOT NULL DEFAULT FALSE,
    arah_fokus_evakuasi        BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS ix_ins_detail_el_inspeksi_id ON ins_detail_emergency_lamp (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 4.4 Tabel: ins_detail_safety_shower  (was: detail_safety_shower)
--     11 item checklist Safety Shower.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_detail_safety_shower (
    ss_id                     SERIAL  PRIMARY KEY,
    inspeksi_id               INTEGER NOT NULL UNIQUE
                                  REFERENCES ins_inspeksi(inspeksi_id) ON DELETE CASCADE,
    mudah_diakses             BOOLEAN NOT NULL DEFAULT FALSE,
    main_valve_open           BOOLEAN NOT NULL DEFAULT FALSE,
    handle_shower_baik        BOOLEAN NOT NULL DEFAULT FALSE,
    shower_menyala_otomatis   BOOLEAN NOT NULL DEFAULT FALSE,
    air_shower_jernih         BOOLEAN NOT NULL DEFAULT FALSE,
    handle_eyewash_baik       BOOLEAN NOT NULL DEFAULT FALSE,
    eyewash_tertutup          BOOLEAN NOT NULL DEFAULT FALSE,
    penutup_eyewash_otomatis  BOOLEAN NOT NULL DEFAULT FALSE,
    eyewash_menyala_otomatis  BOOLEAN NOT NULL DEFAULT FALSE,
    air_eyewash_jernih        BOOLEAN NOT NULL DEFAULT FALSE,
    saluran_pembuangan_lancar BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS ix_ins_detail_ss_inspeksi_id ON ins_detail_safety_shower (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 4.5 Tabel: ins_detail_spill_kit  (was: detail_spill_kit)
--     7 item checklist Spill Kit.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_detail_spill_kit (
    sk_id                        SERIAL  PRIMARY KEY,
    inspeksi_id                  INTEGER NOT NULL UNIQUE
                                     REFERENCES ins_inspeksi(inspeksi_id) ON DELETE CASCADE,
    box_kondisi_baik             BOOLEAN NOT NULL DEFAULT FALSE,
    hazmat_tersedia_baik         BOOLEAN NOT NULL DEFAULT FALSE,
    kacamata_tersedia_baik       BOOLEAN NOT NULL DEFAULT FALSE,
    sarung_tangan_tersedia_baik  BOOLEAN NOT NULL DEFAULT FALSE,
    masker_tersedia_baik         BOOLEAN NOT NULL DEFAULT FALSE,
    kantong_limbah_tersedia_baik BOOLEAN NOT NULL DEFAULT FALSE,
    absorbent_pad_tersedia_baik  BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS ix_ins_detail_sk_inspeksi_id ON ins_detail_spill_kit (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 4.6 Tabel: ins_inspeksi_temuan  (was: inspeksi_temuan)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_inspeksi_temuan (
    temuan_id         SERIAL       PRIMARY KEY,
    inspeksi_id       INTEGER      NOT NULL
                          REFERENCES ins_inspeksi(inspeksi_id) ON DELETE CASCADE,
    variabel_inspeksi VARCHAR(255) NOT NULL,
    catatan           TEXT,
    bukti_gambar      VARCHAR(255)  -- nama file di /static/inspeksi_temuan/
);

CREATE INDEX IF NOT EXISTS ix_ins_inspeksi_temuan_inspeksi_id ON ins_inspeksi_temuan (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 4.7 Tabel: ins_maintenance  (was: maintenance)
--     FK user_id -> users(user_id) baru setelah migrasi ID di-remap.
--     Nilai valid status_maintenance: 'Belum diperbaiki' | 'Sudah diperbaiki'
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ins_maintenance (
    maintenance_id     SERIAL      PRIMARY KEY,
    inspeksi_id        INTEGER     NOT NULL
                           REFERENCES ins_inspeksi(inspeksi_id) ON DELETE CASCADE,
    user_id            INTEGER     NOT NULL
                           REFERENCES users(user_id) ON DELETE RESTRICT,
    tanggal_perbaikan  DATE,
    waktu_perbaikan    VARCHAR(20),
    tindakan_perbaikan TEXT,
    hasil_gambar       VARCHAR(255),
    nama_petugas       VARCHAR(150),
    status_maintenance VARCHAR(50) NOT NULL DEFAULT 'Belum diperbaiki'
);

CREATE INDEX IF NOT EXISTS ix_ins_maintenance_inspeksi_id        ON ins_maintenance (inspeksi_id);
CREATE INDEX IF NOT EXISTS ix_ins_maintenance_user_id            ON ins_maintenance (user_id);
CREATE INDEX IF NOT EXISTS ix_ins_maintenance_status_maintenance ON ins_maintenance (status_maintenance);


-- ===========================================================================
-- 5. TABEL MIGRASI SEMENTARA
--    Dipakai selama proses migrasi data dari DB lama ke DB baru.
--    JANGAN dihapus sampai migrasi diverifikasi dan disetujui oleh admin.
-- ===========================================================================

CREATE TABLE IF NOT EXISTS _migration_user_map (
    map_id        SERIAL      PRIMARY KEY,
    new_user_id   INTEGER     REFERENCES users(user_id),
    old_ftw_id    INTEGER,                     -- user_id lama dari DB fit_to_work
    old_ins_id    INTEGER,                     -- user_id lama dari DB inspeksi
    merge_status  VARCHAR(30) NOT NULL DEFAULT 'auto'
                  CHECK (merge_status IN (
                      'auto',              -- migrasi otomatis, tidak ada konflik
                      'manual_review',     -- menunggu review manual admin
                      'merged',            -- sudah di-review, diputuskan merge
                      'conflict_skipped'   -- konflik, tidak di-merge (pisah jadi 2 akun)
                  )),
    merge_note    TEXT,       -- keterangan untuk kasus manual_review
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ===========================================================================
-- 6. SEED DATA
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 6.1 Seed: Roles (7 role)
-- ---------------------------------------------------------------------------
INSERT INTO roles (role_name, module, description) VALUES
    ('superadmin',        'shared',    'Super Administrator: akses ke semua modul (Inspeksi + Fit to Work)'),
    ('ftw_petugas_medis', 'fittowork', 'FTW - Petugas Medis: data pekerja, kesehatan, dan rekap kondisi'),
    ('ftw_ehfs',          'fittowork', 'FTW - EHFS: rekap kondisi saja'),
    ('ftw_safety',        'fittowork', 'FTW - Safety: data pekerja saja'),
    ('ins_supervisor',    'inspeksi',  'Inspeksi - Supervisor: manajemen lokasi dan semua fitur inspeksi'),
    ('ins_inspektor',     'inspeksi',  'Inspeksi - Inspektor: checklist dan maintenance'),
    ('ins_user',          'inspeksi',  'Inspeksi - User: akses baca data inspeksi')
ON CONFLICT (role_name) DO NOTHING;


-- ---------------------------------------------------------------------------
-- 6.2 Seed: Superadmin (1 user — password WAJIB diganti sebelum go-live)
--     Password "RESET_REQUIRED" adalah placeholder.
--     Backend harus memaksa ganti password pada first login.
-- ---------------------------------------------------------------------------
INSERT INTO users (user_id, nama_lengkap, email, password) VALUES
    (1,  'master',      'master@example.com',     'kucing'),
    (10, 'PPKK',        'ppkk@example.com',       '111'),
    (11, 'EHFS',        'ehfs@example.com',       'ehfs'),
    (13, 'inspektor 1', 'inspektor1@example.com', '222'),
    (14, 'inspektor 2', 'inspektor2@example.com', '333'),
    (15, 'user 1',      'user1@example.com',      '444'),
    (16, 'user 2',      'user2@example.com',      '555')
ON CONFLICT (nama_lengkap) DO NOTHING;

SELECT setval(pg_get_serial_sequence('users', 'user_id'), COALESCE(MAX(user_id), 1) + 1, false) FROM users;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'master' AND r.role_name = 'superadmin'
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'PPKK' AND r.role_name = 'ftw_petugas_medis'
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'EHFS' AND r.role_name IN ('ftw_ehfs', 'ins_supervisor')
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'inspektor 1' AND r.role_name = 'ins_inspektor'
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'inspektor 2' AND r.role_name = 'ins_inspektor'
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'user 1' AND r.role_name = 'ins_user'
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id FROM users u, roles r WHERE u.nama_lengkap = 'user 2' AND r.role_name = 'ins_user'
ON CONFLICT (user_id, role_id) DO NOTHING;


-- ---------------------------------------------------------------------------
-- 6.3 Seed: FTW Lookup Data
-- ---------------------------------------------------------------------------
INSERT INTO ftw_asal (nama_asal) VALUES
    ('Karyawan SMART'),
    ('Vendor/Kontraktor');

INSERT INTO ftw_karyawan (tipe_karyawan) VALUES
    ('Process & Production'),
    ('Filling & Marsho'),
    ('Bulking'),
    ('Warehouse'),
    ('Operations'),
    ('Quality & Food Safety'),
    ('Office & General'),
    ('Utility'),
    ('Engineering'),
    ('EHFS'),
    ('Research & Development'),
    ('Head Office');

INSERT INTO ftw_pekerjaan (jenis_pekerjaan) VALUES
    ('Ketinggian'),
    ('Ruang Terbatas'),
    ('Lembur');

INSERT INTO ftw_vendor (nama_vendor) VALUES
    ('CV Skynet'),
    ('PT ATW Solar Indonesia'),
    ('PT Citra Cipta Cahaya'),
    ('PT Damai Sejahtera Teknik'),
    ('PT Dharma Protindo Karya'),
    ('ISS Indonesia'),
    ('PT Pilar Putra Perkasa'),
    ('PT Teknindo Global Jaya'),
    ('PT Thermax'),
    ('ZTE - XL SMART');


-- ---------------------------------------------------------------------------
-- 6.4 Seed: Inspeksi Lokasi (54 lokasi)
-- ---------------------------------------------------------------------------
INSERT INTO ins_lokasi (nama_lokasi, id_lokasi) VALUES
    ('H1 Emergency Door 3',                         'SBY_EL_01'),
    ('H1 Emergency Door 4',                         'SBY_EL_02'),
    ('H1 Emergency Door 6',                         'SBY_EL_03'),
    ('Tangga Lt. 2 Marsho',                         'SBY_EL_04'),
    ('Lorong Lt. 2 Marsho Hidrant No. 44',          'SBY_EL_05'),
    ('Tangga Lt. 3 Emballage Marsho',               'SBY_EL_06'),
    ('Tangga Lt. 1 Marsho',                         'SBY_EL_07'),
    ('Tangga Masuk H1 Lt. 1 Marsho',                'SBY_EL_08'),
    ('Tangga Masuk H1 Lt. 2 Marsho',                'SBY_EL_09'),
    ('Pintu Masuk Ingredient Marsho',               'SBY_EL_10'),
    ('Lorong Ingredient Marsho',                    'SBY_EL_11'),
    ('Depan Office Filling',                        'SBY_EL_12'),
    ('Depan AHU Filling',                           'SBY_EL_13'),
    ('Lorong EPHE',                                 'SBY_EL_14'),
    ('Lorong H2 Filling',                           'SBY_EL_15'),
    ('H2 Robot Packing Karton Filling',             'SBY_EL_16'),
    ('H1 Serac Filling',                            'SBY_EL_17'),
    ('H1 Mesin Mac16 Filling',                      'SBY_EL_18'),
    ('Depan Ruang Kontrol Fraksinasi 1-2  Lt. 2',  'SBY_EL_19'),
    ('Depan Ruang Ref 1-2 Lt. 2',                   'SBY_EL_20'),
    ('Depan Ruang Ref 1-2 Lt. 3',                   'SBY_EL_21'),
    ('Timur Ruang Kontrol Fraksinasi 1-2',          'SBY_EL_22'),
    ('Tangga Selatan Ruang Fraksinasi 1-2',         'SBY_EL_23'),
    ('Ruang Kontrol Panel Ref 1-2 Lt 2',            'SBY_EL_24'),
    ('Ruang Kontrol Panel Fraksinasi 1-2 Lt 2',     'SBY_EL_25'),
    ('Tangga Ref 1-2 Lt. 1',                        'SBY_EL_26'),
    ('Tangga Lt 2 Ruang Kontrol Ref 3-4',           'SBY_EL_27'),
    ('Tangga Utara Lt 2 Ref 3-4',                   'SBY_EL_28'),
    ('Tangga Lt 3 Ruang Ref 3-4',                   'SBY_EL_29'),
    ('Tangga Utara Ref 3-4 Lt 3',                   'SBY_EL_30'),
    ('Tangga Lt 4 Ref 3-4',                         'SBY_EL_31'),
    ('Tangga Lt 5 Ref 3-4',                         'SBY_EL_32'),
    ('Tangga Lift Barang WH Spare Part Lt 1',       'SBY_EL_33'),
    ('Tangga Lift Barang WH Spare Part Lt 2',       'SBY_EL_34'),
    ('Hidrant GBJ Marsho No. 50',                   'SBY_EL_35'),
    ('Depan Lab Lt 1',                              'SBY_EL_36'),
    ('Tangga WHP Lt 2',                             'SBY_EL_37'),
    ('Tangga WTP Lt 2 Sebelah Pompa Aerasi',        'SBY_EL_38'),
    ('Depan Kantor WTP Lt 3',                       'SBY_EL_39'),
    ('Tangga Kantin Lt.2',                          'SBY_EL_40'),
    ('Tangga Mushola Lt. 2',                        'SBY_EL_41'),
    ('TPS Limbah B3 Umum',                          'SBY_SS_01'),
    ('TPS FABA',                                    'SBY_SS_02'),
    ('WH Spare Part',                               'SBY_SS_03'),
    ('TPS SBE Ref 1',                               'SBY_SS_04'),
    ('Lab Lt. 2',                                   'SBY_SS_05'),
    ('Lab Lt. 3',                                   'SBY_SS_06'),
    ('TPS SBE Ref 3',                               'SBY_SS_07'),
    ('WTP Lt. 2',                                   'SBY_SS_08'),
    ('WTP Lt. 3',                                   'SBY_SS_09'),
    ('TPS LB3 Umum',                                'SBY_SK_01'),
    ('TPS FABA',                                    'SBY_SK_02'),
    ('WH Spare Partt',                              'SBY_SK_03'),
    ('TPS SBE Ref 1-2',                             'SBY_SK_04')
ON CONFLICT (id_lokasi) DO NOTHING;


-- =============================================================================
-- Selesai.
-- Tabel: 3 shared + 6 ftw_* + 7 ins_* + 1 migrasi = 17 tabel total.
-- Roles: 7 (superadmin, ftw_petugas_medis, ftw_ehfs, ftw_safety,
--            ins_supervisor, ins_inspektor, ins_user)
-- Seed users: 1 superadmin (password WAJIB di-reset sebelum go-live)
-- Catatan migrasi:
--   - user_id di ins_inspeksi dan ins_maintenance harus di-remap
--     menggunakan _migration_user_map setelah data dipindahkan.
--   - _migration_user_map dapat di-drop setelah migrasi diverifikasi.
-- =============================================================================
