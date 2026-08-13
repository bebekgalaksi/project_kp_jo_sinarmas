-- SCHEMA
CREATE TABLE IF NOT EXISTS users (
    user_id   SERIAL PRIMARY KEY,
    nama_lengkap VARCHAR(150) NOT NULL,
    email        VARCHAR(150) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,
    role         VARCHAR(50)  NOT NULL
);

CREATE TABLE IF NOT EXISTS asal (
    asal_id  SERIAL PRIMARY KEY,
    nama_asal VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS karyawan (
    karyawan_id  SERIAL PRIMARY KEY,
    tipe_karyawan VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor (
    vendor_id  SERIAL PRIMARY KEY,
    nama_vendor VARCHAR(150) NOT NULL
);

CREATE TABLE IF NOT EXISTS pekerjaan (
    pekerjaan_id  SERIAL PRIMARY KEY,
    jenis_pekerjaan VARCHAR(150) NOT NULL
);

CREATE TABLE IF NOT EXISTS pekerja (
    pekerja_id          SERIAL PRIMARY KEY,
    nama_pekerja        VARCHAR(150) NOT NULL,
    umur                INTEGER,
    asal_id             INTEGER REFERENCES asal(asal_id),
    karyawan_id         INTEGER REFERENCES karyawan(karyawan_id),
    vendor_id           INTEGER REFERENCES vendor(vendor_id),
    nama_pekerjaan      VARCHAR(150),
    pekerjaan_id        INTEGER REFERENCES pekerjaan(pekerjaan_id),
    deskripsi_pekerjaan VARCHAR(500),
    area_kerja          VARCHAR(150),
    nama_safety         VARCHAR(150),
    submitted_at        TIMESTAMPTZ DEFAULT NOW(),
    status_upload       VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS kesehatan (
    kesehatan_id      SERIAL PRIMARY KEY,
    pekerja_id        INTEGER NOT NULL REFERENCES pekerja(pekerja_id),
    tekanan_darah     VARCHAR(20),
    romberg_test      VARCHAR(50),
    suhu              FLOAT,
    nadi              INTEGER,
    spo2              INTEGER,
    penyakit_sekarang VARCHAR(500),
    riwayat_penyakit  VARCHAR(500),
    status_kondisi    VARCHAR(50),
    petugas_medis     VARCHAR(150),
    status_dilengkapi BOOLEAN NOT NULL DEFAULT FALSE,
    submitted_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── SEED DATA ───────────────────────────────────────────────

INSERT INTO users (nama_lengkap, email, password, role) VALUES
    ('PPKK', 'ppkk@example.com', '111', 'petugas_medis'),
    ('Master', 'master@example.com', 'master123', 'master')
ON CONFLICT (email) DO NOTHING;

INSERT INTO asal (nama_asal) VALUES
    ('Karyawan SMART'),
    ('Vendor/Kontraktor');

INSERT INTO karyawan (tipe_karyawan) VALUES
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

INSERT INTO pekerjaan (jenis_pekerjaan) VALUES
    ('Ketinggian'),
    ('Ruang Terbatas'),
    ('Lembur');

INSERT INTO vendor (nama_vendor) VALUES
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
