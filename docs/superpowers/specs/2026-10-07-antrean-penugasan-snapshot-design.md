# Design: Snapshot Penugasan pada Antrean (Akurasi Laporan Historis)

Tanggal: 2026-10-07
Status: Disetujui (menunggu review spec)

## Latar Belakang & Tujuan

Field penugasan pekerja (`nama_pekerjaan`, `pekerjaan_id`, `deskripsi_pekerjaan`,
`area_kerja`, `nama_safety`, `nama_safety_vendor`) saat ini disimpan **hanya** di
`ftw_pekerja`. Setiap antrean baru (`createAntrean`, `importAntrean`) menimpa
nilai-nilai tersebut, sehingga riwayat penugasan hilang: pekerja yang pernah
diperiksa di Area X, lalu diperiksa lagi di Area Y, akan tampil sebagai Area Y
di **semua** baris Rekap — termasuk baris pemeriksaan lama. Ini membuat laporan
historis tidak akurat.

Tujuan: **akurasi laporan historis** — setiap baris Rekap (per pemeriksaan)
menampilkan penugasan **saat pemeriksaan itu dilakukan**, bukan penugasan
terakhir.

## Klasifikasi

**Architectural** — memindahkan sumber kebenaran penugasan dari master pekerja
ke snapshot per-antrean; mengubah skema, jalur tulis, jalur baca, dan UI.

## Keputusan Desain

1. **Penugasan dipindah sepenuhnya ke `ftw_antrean_kesehatan`** sebagai kolom
   snapshot (diisi saat antrean dibuat). Bukan tabel 1:1 baru (YAGNI).
2. **`ftw_pekerja` menjadi identitas saja.** Kolom penugasan dihapus, **kecuali**
   `nama_safety_vendor`.
3. **`nama_safety_vendor` tetap di `ftw_pekerja`** sebagai data master dan tetap
   editable di form manual Data Pekerja (dianggap atribut master, bukan
   penugasan per-antrean). Nilainya **juga disnapshot** ke antrean agar Rekap
   historis akurat; Rekap membaca snapshot, bukan nilai live.
4. **Sumber penugasan hanya dari antrean.** Form & template Import Data Pekerja
   tidak lagi mengelola penugasan (kecuali `nama_safety_vendor`).
5. **`DataPekerjaPage` membuang penugasan sepenuhnya**, kecuali `nama_safety_vendor`
   (input form + kolom tabel + detail).
6. Antrean bersifat append/soft-cancel (`ANTREAN_DIBATALKAN`); antrean ↔ pemeriksaan
   adalah 1:1 via `ftw_antrean_kesehatan.kesehatan_id`.

## 1. Skema & Migrasi

File baru: `backend/migrations/2026-10-07_ftw_antrean_penugasan_snapshot.sql`
(idempoten, aman diulang).

### 1a. Tambah kolom snapshot ke `ftw_antrean_kesehatan`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `pekerjaan_id` | int NULL | FK → `ftw_pekerjaan(pekerjaan_id)` (opsional, untuk integritas) |
| `nama_pekerjaan` | nvarchar(150) NULL | snapshot |
| `deskripsi_pekerjaan` | nvarchar(500) NULL | snapshot |
| `area_kerja` | nvarchar(150) NULL | snapshot |
| `nama_safety` | nvarchar(150) NULL | snapshot |
| `nama_safety_vendor` | nvarchar(150) NULL | snapshot |

Guard: `COL_LENGTH('dbo.ftw_antrean_kesehatan', '<kolom>') IS NULL`.
FK `FK_ftw_antrean_pekerjaan_id` ditambahkan bila belum ada.

### 1b. Backfill baris antrean lama (best-effort)

```sql
UPDATE ar
SET ar.pekerjaan_id = p.pekerjaan_id,
    ar.nama_pekerjaan = p.nama_pekerjaan,
    ar.deskripsi_pekerjaan = p.deskripsi_pekerjaan,
    ar.area_kerja = p.area_kerja,
    ar.nama_safety = p.nama_safety,
    ar.nama_safety_vendor = p.nama_safety_vendor
FROM dbo.ftw_antrean_kesehatan ar
JOIN dbo.ftw_pekerja p ON p.pekerja_id = ar.pekerja_id
WHERE ar.area_kerja IS NULL
  AND ar.nama_pekerjaan IS NULL
  AND ar.nama_safety IS NULL;
```

Nilai `ftw_pekerja` saat ini = penugasan terakhir; baris yang lebih tua tidak
bisa dipulihkan (data sudah tertimpa sebelum fitur ini). Idempoten via predicate
kolom snapshot masih NULL.

### 1c. Hapus kolom penugasan dari `ftw_pekerja`

Urutan: drop FK `FK_ftw_pekerja_pekerjaan_id` lebih dulu, lalu kolom.

Dihapus: `pekerjaan_id`, `nama_pekerjaan`, `deskripsi_pekerjaan`, `area_kerja`,
`nama_safety`.
**Dipertahankan**: `nama_safety_vendor`.

Guard tiap langkah dengan `COL_LENGTH` / `sys.foreign_keys` agar idempoten.

### 1d. `dump.sql`

Perbarui definisi `ftw_pekerja` (hapus kolom penugasan yang di-drop) dan
`ftw_antrean_kesehatan` (tambah kolom snapshot) agar instalasi baru konsisten.
Hapus juga FK `FK_ftw_pekerja_pekerjaan_id` dari blok FK di `dump.sql`.

## 2. Jalur Tulis

### 2a. `AntreanKesehatanController::createAntrean` (~789-898)

- Ambil `nama_safety_vendor` master pekerja (SELECT) sebagai nilai snapshot.
- `INSERT INTO ftw_antrean_kesehatan (...)` **menyertakan** kolom snapshot:
  `pekerjaan_id, nama_pekerjaan, deskripsi_pekerjaan, area_kerja, nama_safety,
  nama_safety_vendor`.
- **Hapus** `UPDATE ftw_pekerja SET pekerjaan_id=..., nama_safety=...`.
- Validasi 5 field (jenis/nama/deskripsi/area/safety) tetap.

### 2b. `AntreanKesehatanController::importAntrean` (~424-754)

- `insPekerjaStmt` (auto-create pekerja baru): INSERT **identitas +
  `nama_safety_vendor`** saja (hapus `nama_pekerjaan, pekerjaan_id,
  deskripsi_pekerjaan, area_kerja, nama_safety`).
- Blok "pekerja sudah ada" (~667-700): **hapus** seluruh `UPDATE ftw_pekerja`.
  Nilai penugasan dari baris impor dipakai untuk snapshot antrean, bukan untuk
  menimpa master.
- `insertStmt` antrean: sertakan kolom snapshot. `nama_safety_vendor` snapshot =
  nilai baris impor bila ada, jika tidak fallback ke master pekerja.
- Resolusi `pekerjaan_id` dari `jenis_pekerjaan` tetap, hasilnya masuk snapshot.

### 2c. `PekerjaController`

- `createPekerja` (~289-364): INSERT hanya identitas + `nama_safety_vendor`
  (hapus penugasan lain dari SQL & parameter).
- `updatePekerja` (~366-451): `$fields` hapus `nama_pekerjaan, pekerjaan_id,
  deskripsi_pekerjaan, area_kerja, nama_safety`; pertahankan `nama_safety_vendor`,
  `status_upload`, dan kolom identitas.
- `importPekerja` (~618-932): INSERT hanya identitas + `nama_safety_vendor`;
  hapus resolusi `pekerjaanMap`/`pekerjaanId`; hapus mapping kolom penugasan
  (`jenis_pekerjaan, nama_pekerjaan, deskripsi_pekerjaan, area_kerja,
  nama_safety`) dari `$colExact`/`$colFuzzy`. Pertahankan mapping
  `nama_safety_vendor`.
- `downloadTemplate` (~485-540): template tetap menyertakan kolom
  **Nama Safety Vendor** (karena master tetap dikelola). Tidak ada kolom
  penugasan lain (memang belum ada).
- `formatPekerja` (~14-42): hapus `nama_pekerjaan, pekerjaan_id,
  deskripsi_pekerjaan, area_kerja, nama_safety`; pertahankan `nama_safety_vendor`.
- `listPekerja`/`getPekerja`: hapus filter `area_kerja` & `pekerjaan_id`, hapus
  `LEFT JOIN ftw_pekerjaan pk`.

## 3. Jalur Baca

### 3a. `AntreanKesehatanController::listAntrean` (~110-221)

- SELECT: ambil penugasan dari `ar.*` (snapshot):
  `ar.pekerjaan_id, ar.nama_pekerjaan, ar.deskripsi_pekerjaan, ar.area_kerja,
  ar.nama_safety, ar.nama_safety_vendor`.
- Join jenis pekerjaan: `LEFT JOIN ftw_pekerjaan pk ON ar.pekerjaan_id = pk.pekerjaan_id`.
- Klausa search: `p.area_kerja` → `ar.area_kerja`.
- `formatAntrean` (~23-53): tambahkan `deskripsi_pekerjaan`; penugasan dibaca
  dari kolom snapshot `ar.*`.

### 3b. `getScopedWorkers` (~302-311)

Hapus `p.area_kerja` dari SELECT (kolom sudah tidak ada). Sisa: `pekerja_id,
nama_pekerja` (dipakai untuk dropdown template antrean).

### 3c. `LookupController` (`getAreaKerja` ~128-138, `getAllLookups` ~144-203)

Sumber `area_kerja` pindah dari `ftw_pekerja` ke
`ftw_antrean_kesehatan` (DISTINCT snapshot, non-kosong), digabung `defaultAreas`
dan di-sort. Menjaga opsi dropdown area di form tambah antrean.

### 3d. `RekapController::listRekap` (~14-169)

Penugasan dibaca dari snapshot antrean yang **tertaut ke pemeriksaan**:

```sql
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
```

Select (dengan fallback untuk pekerja belum diperiksa, `h.kesehatan_id IS NULL`):

- `area_kerja` = `COALESCE(ar.area_kerja, lastar.area_kerja)`
- `nama_pekerjaan` = `COALESCE(ar.nama_pekerjaan, lastar.nama_pekerjaan)`
- `deskripsi_pekerjaan` = `COALESCE(ar.deskripsi_pekerjaan, lastar.deskripsi_pekerjaan)`
- `nama_safety` = `COALESCE(ar.nama_safety, lastar.nama_safety)`
- `nama_safety_vendor` = `COALESCE(ar.nama_safety_vendor, lastar.nama_safety_vendor)`
- `jenis_pekerjaan` = `COALESCE(pk.jenis_pekerjaan, pk2.jenis_pekerjaan)`

Filter `area_kerja`: pakai ekspresi `COALESCE(ar.area_kerja, lastar.area_kerja) LIKE ?`
(non-SARGable, dapat diterima untuk volume kecil).

Hapus `LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id` yang lama.

### 3e. `RekapController::buildExportQuery` (~240-315)

Sama seperti `listRekap` (join + COALESCE + dua join `ftw_pekerjaan`). Header &
urutan kolom export **tidak berubah** (nilai kini historis).

`rekapSummary` tidak berubah (tidak memakai penugasan).

## 4. Frontend

### 4a. `DataPekerjaPage.jsx` / `.css`

- `EMPTY_FORM` & pengisian form edit: hapus `pekerjaan_id, nama_pekerjaan,
  area_kerja, nama_safety`; **pertahankan `nama_safety_vendor`**.
- Form modal: **pertahankan** input `nama_safety_vendor`; tidak ada perubahan
  visual lain.
- Tabel: **pertahankan** kolom `SAFETY VENDOR`.
- Modal detail: hapus baris `Jenis Pekerjaan`, `Nama Pekerjaan`, `Area Kerja`,
  `Nama Safety`, `Deskripsi Pekerjaan`; **pertahankan** `Safety Vendor`.
- Payload `handleSubmit`: tetap kirim `nama_safety_vendor`; tidak ada field
  penugasan lain.
- Bersihkan state/`lookup` yang jadi mati: `pekerjaanList`, `areaKerjaList`
  (bila tidak lagi dipakai).

### 4b. `DataKesehatanPage.jsx`

- Form tambah antrean (5 field) **tetap** — inilah sumber penugasan.
- `prefillAddFormFromPekerja`: pekerja tidak lagi punya penugasan, jadi prefill
  menghasilkan kosong (kecuali `nama_safety` default `'EHFS'`). Bersihkan
  pembacaan field yang sudah tidak ada.
- `filteredMasterPekerja`: hapus penggunaan `p.area_kerja` (field hilang) dari
  kriteria filter.
- Tabel & detail antrean membaca snapshot dari payload `listAntrean` (tidak
  berubah dari sisi komponen).

### 4c. `RekapPage.jsx`

Tidak berubah — payload backend kini bernilai historis.

### 4d. `api.js`

Tidak berubah (payload create/update pekerja tetap membawa `nama_safety_vendor`).

## 5. Data Basi / Catatan Backfill

- Penugasan lama pada pekerja **tanpa** baris antrean tidak dapat dipindahkan
  (tidak ada tempat). Nilai tersebut hilang dari tampilan setelah kolom dihapus —
  konsisten dengan model baru (penugasan = per-antrean).
- Baris antrean lama yang lebih tua dari nilai `ftw_pekerja` saat ini mendapat
  nilai terakhir (best-effort), bukan nilai aslinya.

## 6. Pengujian

1. **Migrasi idempoten**: jalankan dua kali; kedua kali tanpa error/perubahan.
2. **Backfill**: pekerja + antrean lama → kolom snapshot antrean terisi dari
   `ftw_pekerja`; kolom penugasan `ftw_pekerja` hilang; `nama_safety_vendor` tetap.
3. **createAntrean**: snapshot terisi; `ftw_pekerja` tidak berubah.
4. **importAntrean**: pekerja baru dibuat identitas + safety vendor; pekerja lama
   tidak ditimpa; snapshot antrean terisi.
5. **Uji inti historis**: pekerja → antrean Area X → periksa (kesehatan1) →
   antrean Area Y → periksa (kesehatan2). `listRekap` menampilkan baris
   pemeriksaan-1 = X dan pemeriksaan-2 = Y.
6. **Fallback belum diperiksa**: pekerja tanpa pemeriksaan menampilkan penugasan
   antrean terbaru (atau kosong bila tidak ada antrean).
7. **Export**: `exportRekap` & `exportRekapKartu` konsisten dengan list.
8. **Regresi**: duplikat pekerja (nama+DOB+scope) tetap bekerja; import pekerja
   & antrean tidak error; `DataPekerjaPage` form/tabel/detail tidak error.
9. **Instalasi baru**: `dump.sql` menghasilkan skema yang cocok.

## 7. Deployment

- Backup `backend\` ke `backend\deploy_backup\<tanggal>_predeploy\`.
- Upload file PHP yang berubah + migration + bundle frontend hasil build.
- Jalankan migration via `sqlcmd` pada DB `fittowork_db` (server
  `deploy@10.251.90.78`).
- Verifikasi: `php -l` tiap file PHP, MD5 cocok, HTTP 200/404, opcache (tanpa
  restart Apache), `.env` server **tidak** disentuh.
- Catat di `docs/superpowers/deployment/2026-09-22-antrean-kesehatan-deploy.md`.

## 8. Rollback

- Jalankan ulang kolom `ftw_pekerja` yang di-drop (kosong) + drop kolom snapshot
  antrean. Data penugasan yang sudah dihapus **tidak** kembali — karena itu
  migration dijalankan setelah backup penuh DB.

## 9. Risiko

- **Kehilangan data penugasan lama** untuk pekerja tanpa antrean (lihat §5).
- **Query Rekap lebih berat** (OUTER APPLY + COALESCE). Volume kecil; pantau bila
  data membesar.
- **`nama_safety_vendor` ganda** (master + snapshot) — disengaja; Rekap pakai
  snapshot, Data Pekerja pakai master.

## 10. File yang Berubah

Backend:
- `backend/migrations/2026-10-07_ftw_antrean_penugasan_snapshot.sql` (baru)
- `backend/src/Modules/FitToWork/AntreanKesehatanController.php`
- `backend/src/Modules/FitToWork/PekerjaController.php`
- `backend/src/Modules/FitToWork/RekapController.php`
- `backend/src/Modules/FitToWork/LookupController.php`
- `dump.sql`

Frontend:
- `frontend/src/pages/fittowork/DataPekerjaPage.jsx` (+ `.css` bila perlu)
- `frontend/src/pages/fittowork/DataKesehatanPage.jsx`

Docs:
- `docs/superpowers/deployment/2026-09-22-antrean-kesehatan-deploy.md` (catat deploy)
