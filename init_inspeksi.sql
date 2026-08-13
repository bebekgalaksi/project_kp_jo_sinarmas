-- =============================================================================
-- init_1.sql  ·  Inspeksi Sinarmas Database Schema
-- Dibuat berdasarkan analisis SQLAlchemy models di backend/app/models/
-- Urutan CREATE sesuai dependency chain (tidak ada circular FK)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ---------------------------------------------------------------------------
-- 1. ENUM Types
--    Sumber: backend/app/models/user.py  → user_role
--            backend/app/models/inspeksi.py → jenis_inspeksi_enum, status_inspeksi_enum
-- ---------------------------------------------------------------------------

-- Role pengguna
CREATE TYPE user_role AS ENUM (
    'master',
    'Supervisor',
    'Inspektor',
    'User'
);

-- Jenis inspeksi (nilai sesuai JenisInspeksiEnum.value)
CREATE TYPE jenis_inspeksi_enum AS ENUM (
    'Emergency Lamp',
    'Safety Shower',
    'Spill Kit'
);

-- Status inspeksi (nilai sesuai StatusInspeksiEnum.value)
CREATE TYPE status_inspeksi_enum AS ENUM (
    'Baik',
    'Tidak Baik'
);


-- ---------------------------------------------------------------------------
-- 2. Tabel: users
--    Sumber: backend/app/models/user.py
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    user_id    SERIAL          PRIMARY KEY,
    nama_lengkap VARCHAR(150)  NOT NULL,
    email      VARCHAR(150)    NOT NULL UNIQUE,
    password   VARCHAR(255)    NOT NULL,          -- disimpan plaintext sesuai desain sistem
    role       user_role       NOT NULL DEFAULT 'Inspektor'
);

CREATE INDEX IF NOT EXISTS ix_users_nama_lengkap ON users (nama_lengkap);
CREATE INDEX IF NOT EXISTS ix_users_email        ON users (email);


-- ---------------------------------------------------------------------------
-- 3. Tabel: lokasi
--    Sumber: backend/app/models/lokasi.py
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lokasi (
    lokasi_id  SERIAL         PRIMARY KEY,
    nama_lokasi VARCHAR(150)  NOT NULL,
    id_lokasi  VARCHAR(50)    DEFAULT '0'
);

CREATE INDEX IF NOT EXISTS ix_lokasi_id_lokasi ON lokasi (id_lokasi);


-- ---------------------------------------------------------------------------
-- 4. Tabel: inspeksi
--    Sumber: backend/app/models/inspeksi.py
--    FK: users (CASCADE delete), lokasi (RESTRICT delete sesuai model)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inspeksi (
    inspeksi_id      SERIAL              PRIMARY KEY,
    user_id          INTEGER             NOT NULL
                         REFERENCES users (user_id) ON DELETE CASCADE,
    lokasi_id        INTEGER             NOT NULL
                         REFERENCES lokasi (lokasi_id) ON DELETE RESTRICT,
    tanggal          DATE                NOT NULL,
    jam              TIME                NOT NULL,
    jenis_inspeksi   jenis_inspeksi_enum NOT NULL,
    status_inspeksi  status_inspeksi_enum NOT NULL DEFAULT 'Baik'
);

CREATE INDEX IF NOT EXISTS ix_inspeksi_user_id         ON inspeksi (user_id);
CREATE INDEX IF NOT EXISTS ix_inspeksi_lokasi_id       ON inspeksi (lokasi_id);
CREATE INDEX IF NOT EXISTS ix_inspeksi_jenis_inspeksi  ON inspeksi (jenis_inspeksi);
CREATE INDEX IF NOT EXISTS ix_inspeksi_status_inspeksi ON inspeksi (status_inspeksi);


-- ---------------------------------------------------------------------------
-- 5. Tabel: detail_emergency_lamp
--    Sumber: backend/app/models/checklist.py → DetailEmergencyLamp
--    8 item checklist Emergency Lamp (Boolean, default FALSE)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS detail_emergency_lamp (
    el_id                    SERIAL   PRIMARY KEY,
    inspeksi_id              INTEGER  NOT NULL UNIQUE
                                 REFERENCES inspeksi (inspeksi_id) ON DELETE CASCADE,

    -- Item checklist (urutan sesuai EL_ITEMS di inspeksi.py)
    bersih_dari_kotoran      BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Lampu bersih dari debu, kotoran, atau sarang serangga"
    kondisi_lampu_baik       BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Lampu dalam keadaan baik (tidak pecah, buram, atau berubah warna)"
    tidak_ada_penghalang     BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Tidak ada penghalang di depan lampu"
    terpasang_stabil         BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Lampu terpasang stabil dan tidak mudah terjatuh"
    indikator_charge_menyala BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Indikator menyala merah jika keadaan charge"
    otomatis_menyala_saat_test BOOLEAN NOT NULL DEFAULT FALSE,  -- "Lampu otomatis menyala pada saat tombol test di tekan"
    kedua_led_menyala        BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Kedua lampu LED dalam satu unit dapat menyala"
    arah_fokus_evakuasi      BOOLEAN  NOT NULL DEFAULT FALSE    -- "Arah pencahayaan fokus ke jalur evakuasi"
);

CREATE INDEX IF NOT EXISTS ix_detail_emergency_lamp_inspeksi_id ON detail_emergency_lamp (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 6. Tabel: detail_safety_shower
--    Sumber: backend/app/models/checklist.py → DetailSafetyShower
--    11 item checklist Safety Shower (Boolean, default FALSE)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS detail_safety_shower (
    ss_id                    SERIAL   PRIMARY KEY,
    inspeksi_id              INTEGER  NOT NULL UNIQUE
                                 REFERENCES inspeksi (inspeksi_id) ON DELETE CASCADE,

    -- Item checklist (urutan sesuai SS_ITEMS di inspeksi.py)
    mudah_diakses            BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Safety shower mudah diakses serta bebas dari halangan atau hambatan apapun"
    main_valve_open          BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Main valve (sumber air) dalam kondisi normally open"
    handle_shower_baik       BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Handle pada safety shower dalam kondisi baik dan siap dioperasikan"
    shower_menyala_otomatis  BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Safety shower dapat langsung menyala dan tetap menyala tanpa harus dipegang"
    air_shower_jernih        BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Safety shower dapat mengalirkan air yang jernih"
    handle_eyewash_baik      BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Handle valve pada eye wash dalam kondisi baik dan siap dioperasikan"
    eyewash_tertutup         BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Eye wash dalam kondisi tertutup saat tidak dioperasikan"
    penutup_eyewash_otomatis BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Penutup eye wash dapat terbuka secara otomatis"
    eyewash_menyala_otomatis BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Eye wash dapat langsung menyala dan tetap menyala"
    air_eyewash_jernih       BOOLEAN  NOT NULL DEFAULT FALSE,   -- "Eye wash dapat mengalirkan air yang jernih"
    saluran_pembuangan_lancar BOOLEAN NOT NULL DEFAULT FALSE    -- "Saluran pembuangan air dalam kondisi baik dan tidak tersumbat"
);

CREATE INDEX IF NOT EXISTS ix_detail_safety_shower_inspeksi_id ON detail_safety_shower (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 7. Tabel: detail_spill_kit
--    Sumber: backend/app/models/checklist.py → DetailSpillKit
--    7 item checklist Spill Kit (Boolean, default FALSE)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS detail_spill_kit (
    sk_id                        SERIAL   PRIMARY KEY,
    inspeksi_id                  INTEGER  NOT NULL UNIQUE
                                     REFERENCES inspeksi (inspeksi_id) ON DELETE CASCADE,

    -- Item checklist (urutan sesuai SK_ITEMS di inspeksi.py)
    box_kondisi_baik             BOOLEAN  NOT NULL DEFAULT FALSE,  -- "Box spill kit dalam kondisi baik"
    hazmat_tersedia_baik         BOOLEAN  NOT NULL DEFAULT FALSE,  -- "Tersedia hazmat dengan kondisi baik dan siap digunakan"
    kacamata_tersedia_baik       BOOLEAN  NOT NULL DEFAULT FALSE,  -- "Tersedia kacamata pelindung dengan kondisi baik dan siap digunakan"
    sarung_tangan_tersedia_baik  BOOLEAN  NOT NULL DEFAULT FALSE,  -- "Tersedia sarung tangan pelindung dengan kondisi baik dan siap digunakan"
    masker_tersedia_baik         BOOLEAN  NOT NULL DEFAULT FALSE,  -- "Tersedia masker dengan kondisi baik dan siap digunakan"
    kantong_limbah_tersedia_baik BOOLEAN  NOT NULL DEFAULT FALSE,  -- "Tersedia kantong limbah dengan kondisi baik dan siap digunakan"
    absorbent_pad_tersedia_baik  BOOLEAN  NOT NULL DEFAULT FALSE   -- "Tersedia absorbent pad dengan kondisi baik dan siap digunakan"
);

CREATE INDEX IF NOT EXISTS ix_detail_spill_kit_inspeksi_id ON detail_spill_kit (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 8. Tabel: inspeksi_temuan
--    Sumber: backend/app/models/temuan.py → InspeksiTemuan
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inspeksi_temuan (
    temuan_id           SERIAL          PRIMARY KEY,
    inspeksi_id         INTEGER         NOT NULL
                            REFERENCES inspeksi (inspeksi_id) ON DELETE CASCADE,
    variabel_inspeksi   VARCHAR(255)    NOT NULL,
    catatan             TEXT,
    bukti_gambar        VARCHAR(255)    -- nama file yang di-upload ke /static/inspeksi_temuan/
);

CREATE INDEX IF NOT EXISTS ix_inspeksi_temuan_inspeksi_id ON inspeksi_temuan (inspeksi_id);


-- ---------------------------------------------------------------------------
-- 9. Tabel: maintenance
--    Sumber: backend/app/models/maintenance.py → Maintenance
--    FK: inspeksi (CASCADE), users (RESTRICT sesuai model)
--    status_maintenance: VARCHAR(50) dengan default 'Belum diperbaiki'
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS maintenance (
    maintenance_id       SERIAL         PRIMARY KEY,
    inspeksi_id          INTEGER        NOT NULL
                             REFERENCES inspeksi (inspeksi_id) ON DELETE CASCADE,
    user_id              INTEGER        NOT NULL
                             REFERENCES users (user_id) ON DELETE RESTRICT,
    tanggal_perbaikan    DATE,
    waktu_perbaikan      VARCHAR(20),
    tindakan_perbaikan   TEXT,
    hasil_gambar         VARCHAR(255),
    nama_petugas         VARCHAR(150),
    status_maintenance   VARCHAR(50)    NOT NULL DEFAULT 'Belum diperbaiki'
    -- Nilai valid: 'Belum diperbaiki' | 'Sudah diperbaiki'  (lihat StatusMaintenanceEnum)
);

CREATE INDEX IF NOT EXISTS ix_maintenance_inspeksi_id      ON maintenance (inspeksi_id);
CREATE INDEX IF NOT EXISTS ix_maintenance_user_id          ON maintenance (user_id);
CREATE INDEX IF NOT EXISTS ix_maintenance_status_maintenance ON maintenance (status_maintenance);


-- ---------------------------------------------------------------------------
-- 10. Default seed: 1 akun master wajib agar aplikasi dapat digunakan
-- ---------------------------------------------------------------------------
INSERT INTO users (nama_lengkap, email, password, role)
VALUES 
('EHFSTeam', 'efhs@example.com', '111', 'Supervisor'),
('master', 'master@example.com', 'kucing', 'master'),
('inspektor', 'inspektor@example.com', '222', 'Inspektor'),
('inspektor2', 'inspektor2@example.com', '333', 'Inspektor'),
('user', 'user@example.com', '444', 'User'),
('user2', 'user2@example.com', '555', 'User')
ON CONFLICT (email) DO NOTHING;

INSERT INTO lokasi (nama_lokasi, id_lokasi) VALUES
('H1 Emergency Door 3', 'SBY_EL_01'),
('H1 Emergency Door 4', 'SBY_EL_02'),
('H1 Emergency Door 6', 'SBY_EL_03'),
('Tangga Lt. 2 Marsho', 'SBY_EL_04'),
('Lorong Lt. 2 Marsho Hidrant No. 44', 'SBY_EL_05'),
('Tangga Lt. 3 Emballage Marsho', 'SBY_EL_06'),
('Tangga Lt. 1 Marsho', 'SBY_EL_07'),
('Tangga Masuk H1 Lt. 1 Marsho', 'SBY_EL_08'),
('Tangga Masuk H1 Lt. 2 Marsho', 'SBY_EL_09'),
('Pintu Masuk Ingredient Marsho', 'SBY_EL_10'),
('Lorong Ingredient Marsho', 'SBY_EL_11'),
('Depan Office Filling', 'SBY_EL_12'),
('Depan AHU Filling', 'SBY_EL_13'),
('Lorong EPHE', 'SBY_EL_14'),
('Lorong H2 Filling', 'SBY_EL_15'),
('H2 Robot Packing Karton Filling', 'SBY_EL_16'),
('H1 Serac Filling', 'SBY_EL_17'),
('H1 Mesin Mac16 Filling', 'SBY_EL_18'),
('Depan Ruang Kontrol Fraksinasi 1-2  Lt. 2', 'SBY_EL_19'),
('Depan Ruang Ref 1-2 Lt. 2', 'SBY_EL_20'),
('Depan Ruang Ref 1-2 Lt. 3', 'SBY_EL_21'),
('Timur Ruang Kontrol Fraksinasi 1-2', 'SBY_EL_22'),
('Tangga Selatan Ruang Fraksinasi 1-2', 'SBY_EL_23'),
('Ruang Kontrol Panel Ref 1-2 Lt 2', 'SBY_EL_24'),
('Ruang Kontrol Panel Fraksinasi 1-2 Lt 2', 'SBY_EL_25'),
('Tangga Ref 1-2 Lt. 1', 'SBY_EL_26'),
('Tangga Lt 2 Ruang Kontrol Ref 3-4', 'SBY_EL_27'),
('Tangga Utara Lt 2 Ref 3-4', 'SBY_EL_28'),
('Tangga Lt 3 Ruang Ref 3-4', 'SBY_EL_29'),
('Tangga Utara Ref 3-4 Lt 3', 'SBY_EL_30'),
('Tangga Lt 4 Ref 3-4', 'SBY_EL_31'),
('Tangga Lt 5 Ref 3-4', 'SBY_EL_32'),
('Tangga Lift Barang WH Spare Part Lt 1', 'SBY_EL_33'),
('Tangga Lift Barang WH Spare Part Lt 2', 'SBY_EL_34'),
('Hidrant GBJ Marsho No. 50', 'SBY_EL_35'),
('Depan Lab Lt 1', 'SBY_EL_36'),
('Tangga WHP Lt 2', 'SBY_EL_37'),
('Tangga WTP Lt 2 Sebelah Pompa Aerasi', 'SBY_EL_38'),
('Depan Kantor WTP Lt 3', 'SBY_EL_39'),
('Tangga Kantin Lt.2', 'SBY_EL_40'),
('Tangga Mushola Lt. 2', 'SBY_EL_41'),
('TPS Limbah B3 Umum', 'SBY_SS_01'),
('TPS FABA', 'SBY_SS_02'),
('WH Spare Part', 'SBY_SS_03'),
('TPS SBE Ref 1', 'SBY_SS_04'),
('Lab Lt. 2', 'SBY_SS_05'),
('Lab Lt. 3', 'SBY_SS_06'),
('TPS SBE Ref 3', 'SBY_SS_07'),
('WTP Lt. 2', 'SBY_SS_08'),
('WTP Lt. 3', 'SBY_SS_09'),
('TPS LB3 Umum', 'SBY_SK_01'),
('TPS FABA', 'SBY_SK_02'),
('WH Spare Partt', 'SBY_SK_03'),
('TPS SBE Ref 1-2', 'SBY_SK_04')
ON CONFLICT (id_lokasi) DO NOTHING;

-- =============================================================================
-- Selesai.  Semua tabel, tipe, index, dan FK sudah dibuat sesuai backend schema.
-- =============================================================================
