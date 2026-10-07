# Snapshot Penugasan Antrean — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyimpan snapshot penugasan (`pekerjaan`, `area`, `safety`, dll.) pada tiap baris antrean agar laporan Rekap menampilkan penugasan saat pemeriksaan, bukan penugasan terakhir.

**Architecture:** Penugasan pindah dari master `ftw_pekerja` ke kolom snapshot di `ftw_antrean_kesehatan` (diisi saat antrean dibuat/diimpor). `ftw_pekerja` menjadi identitas + `nama_safety_vendor` (master, editable). Rekap menautkan penugasan via `ftw_antrean_kesehatan.kesehatan_id`.

**Tech Stack:** PHP 8.3 (PDO sqlsrv), MSSQL 2022, React 19 + Vite.

**Spec:** `docs/superpowers/specs/2026-10-07-antrean-penugasan-snapshot-design.md`

## Global Constraints

- Tidak ada PHPUnit di proyek ini. Verifikasi memakai `php -l`, penerapan migrasi ke container MSSQL, asersi SQL, smoke test HTTP, dan `npm run build`.
- Semua migrasi **idempoten** (guard `COL_LENGTH` / `sys.foreign_keys`), aman diulang.
- Migrasi WAJIB berurutan: tambah kolom snapshot → backfill → baru drop kolom `ftw_pekerja` (backfill membaca master).
- `nama_safety_vendor` **tetap** di `ftw_pekerja` (master) **dan** disnapshot di antrean.
- Penugasan hanya diisi dari antrean; master pekerja tidak lagi mengelola penugasan.
- Server target: `deploy@10.251.90.78`, web root `C:\server\Apache24\htdocs\ehfs\fittowork\`; `.env` server **jangan** ditimpa.
- Path relatif dari root repo `/home/dika/KP_SINARMAS/projek_1`.

## Review Focus

1. **Antrean dibatalkan (`status_antrean='DIBATALKAN'`)**: tidak punya `kesehatan_id`, jadi tidak boleh bocor ke baris Rekap pemeriksaan. Fallback "antrean terbaru" untuk pekerja belum diperiksa tetap boleh memilih baris apa pun (termasuk yang dibatalkan) — perilaku yang diharapkan: tampilkan snapshot terakhir.
2. **Pekerja tanpa antrean sama sekali**: semua field penugasan `NULL`; UI menampilkan `—`, bukan error.
3. **`nama_safety_vendor` berbeda antara master dan baris impor**: Rekap pakai snapshot baris impor bila ada; fallback ke master hanya bila snapshot NULL.
4. **Banyak pemeriksaan untuk satu pekerja**: tiap baris Rekap harus memetakan ke antrean pemeriksaan itu sendiri (`ar.kesehatan_id = h.kesehatan_id`), bukan tertukar.
5. **`area_kerja` untuk dropdown**: sumber berpindah dari master ke snapshot antrean; daftar default tetap muncul walau belum ada antrean.

---

## Task 1: Skema DB, migrasi, dan `dump.sql`

**Files:**
- Create: `backend/migrations/2026-10-07_ftw_antrean_penugasan_snapshot.sql`
- Modify: `dump.sql:117-136` (definisi `ftw_pekerja`), `dump.sql:160-176` (`ftw_antrean_kesehatan`), `dump.sql:196-198` (FK)

**Interfaces:**
- Produces: kolom `ftw_antrean_kesehatan.{pekerjaan_id, nama_pekerjaan, deskripsi_pekerjaan, area_kerja, nama_safety, nama_safety_vendor}`; `ftw_pekerja` tanpa `{pekerjaan_id, nama_pekerjaan, deskripsi_pekerjaan, area_kerja, nama_safety}`.

- [ ] **Step 1: Tulis migrasi (idempoten, urut)**

Buat `backend/migrations/2026-10-07_ftw_antrean_penugasan_snapshot.sql`:

```sql
SET NOCOUNT ON;
GO
-- 1a. Tambah kolom snapshot ke ftw_antrean_kesehatan
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','pekerjaan_id') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD pekerjaan_id int NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','nama_pekerjaan') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD nama_pekerjaan nvarchar(150) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','deskripsi_pekerjaan') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD deskripsi_pekerjaan nvarchar(500) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','area_kerja') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD area_kerja nvarchar(150) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','nama_safety') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD nama_safety nvarchar(150) NULL;
IF COL_LENGTH('dbo.ftw_antrean_kesehatan','nama_safety_vendor') IS NULL
    ALTER TABLE dbo.ftw_antrean_kesehatan ADD nama_safety_vendor nvarchar(150) NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ftw_antrean_pekerjaan_id')
    ALTER TABLE dbo.ftw_antrean_kesehatan
    ADD CONSTRAINT FK_ftw_antrean_pekerjaan_id
    FOREIGN KEY (pekerjaan_id) REFERENCES dbo.ftw_pekerjaan(pekerjaan_id);
GO
-- 1b. Backfill best-effort baris antrean lama (idempoten: hanya bila snapshot masih NULL)
UPDATE ar
SET ar.pekerjaan_id = p.pekerjaan_id,
    ar.nama_pekerjaan = p.nama_pekerjaan,
    ar.deskripsi_pekerjaan = p.deskripsi_pekerjaan,
    ar.area_kerja = p.area_kerja,
    ar.nama_safety = p.nama_safety,
    ar.nama_safety_vendor = p.nama_safety_vendor
FROM dbo.ftw_antrean_kesehatan ar
JOIN dbo.ftw_pekerja p ON p.pekerja_id = ar.pekerja_id
WHERE ar.area_kerja IS NULL AND ar.nama_pekerjaan IS NULL AND ar.nama_safety IS NULL;
GO
-- 1c. Hapus kolom penugasan dari ftw_pekerja (KECUALI nama_safety_vendor)
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ftw_pekerja_pekerjaan_id')
    ALTER TABLE dbo.ftw_pekerja DROP CONSTRAINT FK_ftw_pekerja_pekerjaan_id;
GO
IF COL_LENGTH('dbo.ftw_pekerja','pekerjaan_id') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN pekerjaan_id;
IF COL_LENGTH('dbo.ftw_pekerja','nama_pekerjaan') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN nama_pekerjaan;
IF COL_LENGTH('dbo.ftw_pekerja','deskripsi_pekerjaan') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN deskripsi_pekerjaan;
IF COL_LENGTH('dbo.ftw_pekerja','area_kerja') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN area_kerja;
IF COL_LENGTH('dbo.ftw_pekerja','nama_safety') IS NOT NULL
    ALTER TABLE dbo.ftw_pekerja DROP COLUMN nama_safety;
GO
-- Verifikasi
SELECT
  CASE WHEN COL_LENGTH('dbo.ftw_pekerja','area_kerja') IS NULL THEN 'OK' ELSE 'FAIL' END AS drop_pekerja_area,
  CASE WHEN COL_LENGTH('dbo.ftw_antrean_kesehatan','area_kerja') IS NOT NULL THEN 'OK' ELSE 'FAIL' END AS add_antrean_area,
  CASE WHEN COL_LENGTH('dbo.ftw_pekerja','nama_safety_vendor') IS NOT NULL THEN 'OK' ELSE 'FAIL' END AS keep_safety_vendor;
GO
```

- [ ] **Step 2: Perbarui `dump.sql`**

- `ftw_pekerja` (baris ~124-129): hapus `nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja, nama_safety`; pertahankan `nama_safety_vendor`.
- `ftw_antrean_kesehatan` (baris ~168): tambahkan 6 kolom snapshot setelah `kesehatan_id`.
- Blok FK (baris ~196-198): hapus `FK_ftw_pekerja_pekerjaan_id`; tambahkan FK `FK_ftw_antrean_pekerjaan_id`.

- [ ] **Step 3: Jalankan migrasi di container & verifikasi kolom**

Run:
```bash
docker compose up -d db
sleep 20
docker compose exec -T db bash -lc '/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -d fittowork_db -i /dev/stdin' < backend/migrations/2026-10-07_ftw_antrean_penugasan_snapshot.sql
```
Expected: tiga kolom verifikasi bernilai `OK`. (Bila DB belum pernah dibuat, jalankan `dump.sql` lebih dulu.)

- [ ] **Step 4: Uji idempotensi**

Jalankan Step 3 **sekali lagi**.
Expected: tanpa error; nilai verifikasi tetap `OK`.

- [ ] **Step 5: Commit**

```bash
git add backend/migrations/2026-10-07_ftw_antrean_penugasan_snapshot.sql dump.sql
git commit -m "feat(db): snapshot penugasan pada ftw_antrean_kesehatan, drop penugasan dari ftw_pekerja"
```

---

## Task 2: `AntreanKesehatanController` — tulis & baca snapshot

**Files:**
- Modify: `backend/src/Modules/FitToWork/AntreanKesehatanController.php`
  (`formatAntrean` ~23-53, `listAntrean` ~110-221, `getScopedWorkers` ~302-311, `importAntrean` ~424-754, `createAntrean` ~789-898)

**Interfaces:**
- Consumes: kolom snapshot dari Task 1.
- Produces: `formatAntrean()` mengembalikan `deskripsi_pekerjaan`; payload antrean memuat penugasan dari snapshot.

- [ ] **Step 1: `formatAntrean` — baca dari snapshot**

Tambahkan `'deskripsi_pekerjaan' => $row['deskripsi_pekerjaan'] ?? null,`. Field `area_kerja, nama_pekerjaan, nama_safety, nama_safety_vendor` tetap dibaca dari `$row` (kini berasal dari `ar.*`).

- [ ] **Step 2: `listAntrean` — penugasan dari `ar.*`**

- SELECT: hapus `p.area_kerja, p.nama_pekerjaan, p.nama_safety, p.nama_safety_vendor`; sisakan `p.nama_pekerja, p.umur` (penugasan sudah ada di `ar.*`).
- Join: `LEFT JOIN ftw_pekerjaan pk ON ar.pekerjaan_id = pk.pekerjaan_id`.
- Search (~131): `p.area_kerja LIKE ?` → `ar.area_kerja LIKE ?`.

- [ ] **Step 3: `getScopedWorkers` — buang `p.area_kerja`**

SELECT menjadi `p.pekerja_id, p.nama_pekerja`.

- [ ] **Step 4: `createAntrean` — tulis snapshot, hapus UPDATE master**

- Sebelum transaksi, ambil master: `SELECT nama_safety_vendor FROM ftw_pekerja WHERE pekerja_id = ?` (sudah ada query pekerja; tambahkan kolomnya).
- `INSERT INTO ftw_antrean_kesehatan` sertakan `pekerjaan_id, nama_pekerjaan, deskripsi_pekerjaan, area_kerja, nama_safety, nama_safety_vendor`.
- **Hapus** `$updatePekerjaStmt` dan pemanggilannya.
- `$namaSafetyVendor` = nilai master (`?? null`).

- [ ] **Step 5: `importAntrean` — snapshot di antrean, bukan di master**

- `$insPekerjaStmt`: kolom `nama_pekerja, asal_id, karyawan_id, vendor_id, nama_safety_vendor, submitted_at, status_upload`; hapus `nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja, nama_safety` dari SQL dan parameter.
- Blok "pekerja sudah ada" (~667-700): **hapus seluruh** `UPDATE ftw_pekerja`.
- `$insertStmt` antrean: sertakan 6 kolom snapshot. Nilai: `$pekerjaanId`, `$data['nama_pekerjaan'] ?? null`, `$data['deskripsi_pekerjaan'] ?? null`, `$data['area_kerja'] ?? null`, `$namaSafety`, dan `nama_safety_vendor` = `$data['nama_safety_vendor'] ?: <master pekerja>`.
- Untuk fallback master: ambil sekali `SELECT pekerja_id, nama_safety_vendor FROM ftw_pekerja` ke map, atau query per baris; pilih map (efisien).

- [ ] **Step 6: Lint**

Run:
```bash
docker run --rm -v "$PWD/backend":/app -w /app php:8.3-cli php -l src/Modules/FitToWork/AntreanKesehatanController.php
```
Expected: `No syntax errors detected`.

- [ ] **Step 7: Smoke test API (setelah migrasi Task 1)**

- `POST /api/fittowork/antrean` → 201; lalu cek SQL: baris antrean terbaru punya `area_kerja`/`nama_safety` terisi, dan `ftw_pekerja` tidak berubah.
- `GET /api/fittowork/antrean?tanggal=<hari ini>` → tiap entri memuat penugasan snapshot.

- [ ] **Step 8: Commit**

```bash
git add backend/src/Modules/FitToWork/AntreanKesehatanController.php
git commit -m "feat(antrean): simpan & baca snapshot penugasan pada baris antrean"
```

---

## Task 3: `PekerjaController` — identitas + safety vendor saja

**Files:**
- Modify: `backend/src/Modules/FitToWork/PekerjaController.php`
  (`formatPekerja` ~14-42, `listPekerja` ~117-244, `getPekerja` ~246-287, `createPekerja` ~289-364, `updatePekerja` ~366-451, `downloadTemplate` ~485-540, `importPekerja` ~618-932)

**Interfaces:**
- Consumes: skema Task 1 (kolom penugasan sudah tidak ada di `ftw_pekerja`).
- Produces: `formatPekerja()` mengembalikan identitas + `nama_safety_vendor` (tanpa penugasan lain).

- [ ] **Step 1: `formatPekerja`**

Hapus key `nama_pekerjaan, pekerjaan_id, jenis_pekerjaan, deskripsi_pekerjaan, area_kerja, nama_safety`. Pertahankan `nama_safety_vendor`.

- [ ] **Step 2: `listPekerja` & `getPekerja`**

- Hapus filter `area_kerja` (~134-137) dan `pekerjaan_id` (~169-172).
- Hapus `LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id` dan `pk.jenis_pekerjaan AS jenis_pekerjaan` pada kedua SELECT (~181-208, ~251-277).

- [ ] **Step 3: `createPekerja`**

- INSERT: kolom `nama_pekerja, umur, tanggal_lahir, asal_id, karyawan_id, vendor_id, nama_safety_vendor, submitted_at, status_upload`; hapus penugasan lain dari SQL dan parameter.
- Fetch SELECT: hapus join `ftw_pekerjaan` dan `pk.jenis_pekerjaan`.

- [ ] **Step 4: `updatePekerja`**

- `$fields` = `nama_pekerja, umur, tanggal_lahir, asal_id, karyawan_id, vendor_id, nama_safety_vendor, status_upload` (hapus `nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja, nama_safety`).
- Fetch SELECT: hapus join `ftw_pekerjaan`.

- [ ] **Step 5: `downloadTemplate`**

Tidak ada kolom penugasan selain `Nama Safety Vendor`. Pertahankan seperti sekarang (kolom `Nama Safety Vendor` tetap ada).

- [ ] **Step 6: `importPekerja`**

- Hapus resolusi `$pekerjaanMap`/`$lowerPekerjaanMap` dan `$pekerjaanId`.
- Hapus mapping kolom `jenis_pekerjaan, nama_pekerjaan, deskripsi_pekerjaan, area_kerja, nama_safety` dari `$colExact`/`$colFuzzy`; pertahankan `nama safety vendor`.
- `$insertSql`: kolom `nama_pekerja, umur, tanggal_lahir, asal_id, karyawan_id, vendor_id, nama_safety_vendor, submitted_at, status_upload`; sesuaikan parameter.

- [ ] **Step 7: Lint**

Run:
```bash
docker run --rm -v "$PWD/backend":/app -w /app php:8.3-cli php -l src/Modules/FitToWork/PekerjaController.php
```
Expected: `No syntax errors detected`.

- [ ] **Step 8: Smoke test**

- `POST /api/fittowork/pekerja` (identitas + nama_safety_vendor) → 201; respons tanpa field penugasan.
- Duplikat (nama+DOB+scope sama) → 409 (regresi).
- `POST /api/fittowork/pekerja/import` template → sukses; `nama_safety_vendor` tersimpan.

- [ ] **Step 9: Commit**

```bash
git add backend/src/Modules/FitToWork/PekerjaController.php
git commit -m "refactor(pekerja): master identitas + safety vendor; hapus penugasan dari master"
```

---

## Task 4: `LookupController` — sumber `area_kerja` dari antrean

**Files:**
- Modify: `backend/src/Modules/FitToWork/LookupController.php` (`getAreaKerja` ~128-138, `getAllLookups` ~188-191)

**Interfaces:**
- Consumes: kolom `ftw_antrean_kesehatan.area_kerja` (Task 1).
- Produces: daftar opsi `area_kerja` (default + DISTINCT snapshot).

- [ ] **Step 1: Ganti sumber query**

Di `getAreaKerja` dan `getAllLookups`, ganti:
```sql
SELECT DISTINCT area_kerja FROM ftw_pekerja WHERE area_kerja IS NOT NULL AND LTRIM(RTRIM(area_kerja)) <> ''
```
menjadi:
```sql
SELECT DISTINCT area_kerja FROM ftw_antrean_kesehatan WHERE area_kerja IS NOT NULL AND LTRIM(RTRIM(area_kerja)) <> ''
```
`$defaultAreas` dan penggabungan/sort tetap.

- [ ] **Step 2: Lint**

Run:
```bash
docker run --rm -v "$PWD/backend":/app -w /app php:8.3-cli php -l src/Modules/FitToWork/LookupController.php
```
Expected: `No syntax errors detected`.

- [ ] **Step 3: Smoke test**

`GET /api/fittowork/lookups` → `area_kerja` memuat `defaultAreas` + area dari antrean.

- [ ] **Step 4: Commit**

```bash
git add backend/src/Modules/FitToWork/LookupController.php
git commit -m "refactor(lookup): area_kerja bersumber dari snapshot antrean"
```

---

## Task 5: `RekapController` — penugasan historis per pemeriksaan

**Files:**
- Modify: `backend/src/Modules/FitToWork/RekapController.php` (`listRekap` ~14-169, `buildExportQuery` ~240-315)

**Interfaces:**
- Consumes: kolom snapshot (Task 1).
- Produces: payload rekap dengan penugasan historis (field sama seperti sekarang).

- [ ] **Step 1: `listRekap` — join + COALESCE**

Ganti blok SELECT/FROM (~27-44) menjadi:

```sql
SELECT
    p.pekerja_id, p.nama_pekerja, p.submitted_at,
    COALESCE(ar.pekerjaan_id, lastar.pekerjaan_id) AS pekerjaan_id,
    COALESCE(ar.nama_pekerjaan, lastar.nama_pekerjaan) AS nama_pekerjaan,
    COALESCE(ar.deskripsi_pekerjaan, lastar.deskripsi_pekerjaan) AS deskripsi_pekerjaan,
    COALESCE(ar.area_kerja, lastar.area_kerja) AS area_kerja,
    COALESCE(ar.nama_safety, lastar.nama_safety) AS nama_safety,
    COALESCE(ar.nama_safety_vendor, lastar.nama_safety_vendor) AS nama_safety_vendor,
    COALESCE(pk.jenis_pekerjaan, pk2.jenis_pekerjaan) AS jenis_pekerjaan,
    a.nama_asal AS asal_nama,
    v.nama_vendor AS vendor_nama,
    k.tipe_karyawan AS karyawan_tipe,
    h.kesehatan_id, h.status_kondisi, h.tekanan_darah, h.suhu, h.nadi, h.spo2, h.romberg_test,
    h.penyakit_sekarang, h.riwayat_penyakit, h.petugas_medis, h.status_dilengkapi,
    h.submitted_at AS kesehatan_submitted_at
FROM ftw_pekerja p
LEFT JOIN ftw_kesehatan h ON p.pekerja_id = h.pekerja_id
LEFT JOIN ftw_antrean_kesehatan ar ON ar.kesehatan_id = h.kesehatan_id
OUTER APPLY (
    SELECT TOP 1 a2.pekerjaan_id, a2.nama_pekerjaan, a2.deskripsi_pekerjaan,
                 a2.area_kerja, a2.nama_safety, a2.nama_safety_vendor
    FROM ftw_antrean_kesehatan a2
    WHERE a2.pekerja_id = p.pekerja_id
    ORDER BY a2.tanggal_antrean DESC, a2.antrean_id DESC
) lastar
LEFT JOIN ftw_pekerjaan pk  ON ar.pekerjaan_id = pk.pekerjaan_id
LEFT JOIN ftw_pekerjaan pk2 ON lastar.pekerjaan_id = pk2.pekerjaan_id
LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
WHERE 1=1
```

- [ ] **Step 2: Filter area**

Ubah `AND p.area_kerja LIKE ?` (~48) menjadi:
`AND COALESCE(ar.area_kerja, lastar.area_kerja) LIKE ?`.

- [ ] **Step 3: `buildExportQuery` — sinkronkan**

Terapkan SELECT/FROM + filter area yang sama (~249-266). Header & urutan kolom export tidak berubah.

- [ ] **Step 4: Lint**

Run:
```bash
docker run --rm -v "$PWD/backend":/app -w /app php:8.3-cli php -l src/Modules/FitToWork/RekapController.php
```
Expected: `No syntax errors detected`.

- [ ] **Step 5: Uji inti historis (SQL)**

Dengan data uji (pekerja → antrean Area X → kesehatan1 → antrean Area Y → kesehatan2):
```sql
SELECT h.kesehatan_id, COALESCE(ar.area_kerja, lastar.area_kerja) AS area
FROM ftw_kesehatan h
JOIN ftw_pekerja p ON p.pekerja_id = h.pekerja_id
LEFT JOIN ftw_antrean_kesehatan ar ON ar.kesehatan_id = h.kesehatan_id
OUTER APPLY (SELECT TOP 1 a2.area_kerja FROM ftw_antrean_kesehatan a2 WHERE a2.pekerja_id = p.pekerja_id ORDER BY a2.tanggal_antrean DESC, a2.antrean_id DESC) lastar
WHERE h.pekerja_id = <id>
ORDER BY h.kesehatan_id;
```
Expected: baris kesehatan1 = `X`, kesehatan2 = `Y` (bukan keduanya `Y`).

- [ ] **Step 6: Uji fallback belum diperiksa**

Pekerja tanpa `ftw_kesehatan` → `GET /api/fittowork/rekap` menampilkan area dari antrean terbaru (atau `—` bila tidak ada antrean).

- [ ] **Step 7: Smoke test export**

`GET /api/fittowork/rekap/export` → file Excel terunduh; nilai penugasan historis.

- [ ] **Step 8: Commit**

```bash
git add backend/src/Modules/FitToWork/RekapController.php
git commit -m "fix(rekap): penugasan historis per pemeriksaan via snapshot antrean"
```

---

## Task 6: `DataPekerjaPage` — buang penugasan (kecuali safety vendor)

**Files:**
- Modify: `frontend/src/pages/fittowork/DataPekerjaPage.jsx` (+ `.css` bila ada selector mati)

**Interfaces:**
- Consumes: API `createPekerja`/`updatePekerja`/`listPekerja` (Task 3).
- Produces: form/tabel/detail tanpa penugasan selain `nama_safety_vendor`.

- [ ] **Step 1: `EMPTY_FORM` & isian edit**

Hapus `pekerjaan_id, nama_pekerjaan, area_kerja, nama_safety` dari `EMPTY_FORM` (~31-44) dan dari objek isian edit (~265-269). Pertahankan `nama_safety_vendor`.

- [ ] **Step 2: Payload & reset**

- Payload `handleSubmit` (~323-332): pertahankan `nama_safety_vendor`; tidak ada penugasan lain (sudah tidak dikirim).
- `handleChange` reset saat `asal_id` berubah (~296-308): pertahankan reset `nama_safety_vendor`.

- [ ] **Step 3: Tabel & detail**

- Tabel: pertahankan kolom `SAFETY VENDOR` (~709).
- Modal detail (~1025-1049): hapus baris `Jenis Pekerjaan`, `Nama Pekerjaan`, `Area Kerja`, `Nama Safety`, `Deskripsi Pekerjaan`; pertahankan `Safety Vendor`.
- Hapus state/`lookup` mati: `pekerjaanList`, `areaKerjaList` beserta `setPekerjaanList`/`setAreaKerjaList` bila tak lagi dipakai.

- [ ] **Step 4: Build**

Run:
```bash
cd frontend && npm run build
```
Expected: build sukses tanpa error.

- [ ] **Step 5: Uji manual**

- Tambah/edit pekerja → hanya identitas + safety vendor yang dikirim.
- Tabel & detail tidak menampilkan penugasan; tidak ada error referensi variabel.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/fittowork/DataPekerjaPage.jsx frontend/src/pages/fittowork/DataPekerjaPage.css
git commit -m "refactor(ui): Data Pekerja identitas + safety vendor, buang penugasan"
```

---

## Task 7: `DataKesehatanPage` — prefill & filter pasca perubahan

**Files:**
- Modify: `frontend/src/pages/fittowork/DataKesehatanPage.jsx`

**Interfaces:**
- Consumes: `listAntrean` payload (Task 2), `listPekerja` (Task 3).
- Produces: form tambah antrean tetap sumber penugasan; tanpa referensi field yang dihapus.

- [ ] **Step 1: `prefillAddFormFromPekerja`**

Karena pekerja tidak lagi punya penugasan, set nilai penugasan kosong (kecuali `nama_safety` default `'EHFS'`). Hapus pembacaan `p.jenis_pekerjaan, p.pekerjaan_id, p.nama_pekerjaan, p.deskripsi_pekerjaan, p.area_kerja, p.nama_safety`.

- [ ] **Step 2: `filteredMasterPekerja`**

Hapus penggunaan `p.area_kerja` (~589-591) dari kriteria filter.

- [ ] **Step 3: Detail pekerja terpilih**

Baris "Area Kerja" (~1659) yang membaca `selectedPekerjaObj.area_kerja` dihapus (atau diganti `—`), karena field tidak ada.

- [ ] **Step 4: Build**

Run:
```bash
cd frontend && npm run build
```
Expected: build sukses.

- [ ] **Step 5: Uji manual**

- Buka modal Tambah Antrean → pilih pekerja → field penugasan kosong & bisa diisi.
- Simpan → 201; tabel antrean menampilkan snapshot.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/fittowork/DataKesehatanPage.jsx
git commit -m "refactor(ui): antrean sebagai sumber penugasan, bersihkan referensi lama"
```

---

## Task 8: Verifikasi menyeluruh & deploy

**Files:**
- Modify: `docs/superpowers/deployment/2026-09-22-antrean-kesehatan-deploy.md` (catat deploy)

**Interfaces:**
- Consumes: seluruh task sebelumnya.

- [ ] **Step 1: Verifikasi lokal**

- `php -l` semua file PHP yang berubah (Task 2-5).
- Migrasi diterapkan + idempoten (Task 1).
- `npm run build` bersih (Task 6-7).
- Uji inti historis (Task 5 Step 5) + fallback (Step 6).

- [ ] **Step 2: Backup server**

Backup `C:\server\Apache24\htdocs\ehfs\fittowork\backend\` ke
`backend\deploy_backup\20261007_6_predeploy\` (via helper SSH password).

- [ ] **Step 3: Upload**

Upload: migration, 4 file PHP berubah, bundle frontend hasil build. Verifikasi MD5 cocok + `php -l` di server. **Jangan** sentuh `.env`.

- [ ] **Step 4: Jalankan migrasi di server**

Via `sqlcmd` pada DB `fittowork_db` (server `deploy@10.251.90.78`).

- [ ] **Step 5: Verifikasi HTTP**

- `/ehfs/fittowork/` → 200; `/api/health` → 200.
- Login → token; `GET /api/fittowork/rekap` & `GET /api/fittowork/pekerja` tanpa error.
- Hapus bundle lama; opcache (tanpa restart Apache).

- [ ] **Step 6: Catat deploy & commit**

Update `docs/superpowers/deployment/2026-09-22-antrean-kesehatan-deploy.md`.

```bash
git add docs/superpowers/deployment/2026-09-22-antrean-kesehatan-deploy.md
git commit -m "docs: catat deploy snapshot penugasan antrean"
```

---

## Out of Scope

- Tabel riwayat penugasan terpisah (1:1) — ditolak (YAGNI).
- Backfill penugasan pekerja tanpa baris antrean (tidak ada tempat).
- Perubahan `rekapSummary` (tidak memakai penugasan).
- Perubahan format/urutan kolom export Rekap.
