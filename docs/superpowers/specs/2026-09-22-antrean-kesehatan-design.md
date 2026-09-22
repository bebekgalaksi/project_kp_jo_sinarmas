# Design: Antrean Data Kesehatan Pekerja

Tanggal: 2026-09-22
Status: Disetujui

## Latar Belakang & Tujuan

Saat ini setiap pekerja yang berhasil diinput langsung muncul di halaman **Data
Kesehatan Pekerja** dengan status "Belum Cek". Setiap pekerja bisa langsung
diinput pemeriksaan kesehatannya.

Revisi: pekerja yang sudah diinput **tidak lagi otomatis** muncul di halaman Data
Kesehatan. Hanya pekerja yang dipilih melalui **Import Excel (antrean)** yang
masuk daftar pemeriksaan kesehatan.

Ketentuan tambahan:

1. Antrean **otomatis kosong tiap hari**. Antrean hari ini hanya menampilkan entri
   untuk tanggal tersebut; besok tampil kosong sampai diimport lagi.
2. Antrean **per tanggal tetap dapat dilihat** (tidak hilang, hanya tidak muncul
   di tampilan hari aktif).
3. Sebelum **Download Template** & import, pengguna **wajib memilih salah satu**:
   **Tipe Karyawan** atau **Vendor**.
4. Kedua dropdown tersebut **hanya menampilkan opsi yang sudah memiliki data
   pekerja**.

## Klasifikasi

**Architectural** — menambah subsistem baru (tabel antrean, state machine, reset
harian, import ber-scope), endpoint baru, dan mengubah sumber data serta UI
halaman Data Kesehatan.

## 1. Database

Tabel baru `ftw_antrean_kesehatan`:

| Kolom | Tipe | Keterangan |
|---|---|---|
| `antrean_id` | int IDENTITY PK | |
| `pekerja_id` | int NOT NULL, FK → ftw_pekerja | |
| `tanggal_antrean` | date NOT NULL | hari antrean (Tanggal Rencana, fallback tanggal upload) |
| `status_antrean` | nvarchar(20) NOT NULL | `menunggu` / `selesai` / `dibatalkan` |
| `kesehatan_id` | int NULL, FK → ftw_kesehatan | diisi saat pemeriksaan selesai |
| `catatan` | nvarchar(255) NULL | mis. peringatan nama duplikat |
| `created_at` | datetimeoffset NOT NULL | default `sysdatetimeoffset()` |
| `created_by` | nvarchar(150) NULL | user pengimpor |
| `completed_at` | datetimeoffset NULL | |

Index:

- **Filtered unique index** `UX_ftw_antrean_active` pada
  `(pekerja_id, tanggal_antrean) WHERE status_antrean = 'menunggu'`
  — menjamin paling banyak satu entri antrean aktif per pekerja per hari.
- Index `IX_ftw_antrean_tanggal_status` pada `(tanggal_antrean, status_antrean)`.
- Index `IX_ftw_antrean_pekerja_id` pada `(pekerja_id) INCLUDE (status_antrean)`.

Perubahan schema disisipkan ke `dump.sql` dengan pola idempoten
(`IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan', N'U') IS NULL`), plus berkas migrasi
terpisah untuk database yang sudah berjalan.

**Kunci reset harian:** tidak ada proses hapus maupun penjadwalan. Setiap entri
menyimpan `tanggal_antrean`. Tampilan "hari ini" hanya menjalankan query
`tanggal_antrean = CAST(today AS date)`. Pergantian hari membuat query otomatis
kosong, sementara entri lama tetap tersimpan dan dapat dilihat melalui date
picker.

## 2. Excel Import & Scope Karyawan/Vendor

### Alur UI (modal Import Antrean)

1. Dua dropdown:
   - **Tipe Karyawan** — opsi dari `ftw_karyawan` yang **memiliki pekerja**.
   - **Vendor** — opsi dari `ftw_vendor` yang **memiliki pekerja**.
   - Pengguna **wajib memilih salah satu**; memilih salah satu mengosongkan yang
     lain.
2. Tombol **Download Template** baru aktif setelah salah satu scope dipilih.
3. Pilih berkas → **Import**.

### Isi template

- Kolom: **Nama Pekerja** (dropdown pekerja yang cocok dengan scope), **Tanggal
  Rencana** (opsional, diparse sebagai tanggal).
- Dropdown hanya berisi pekerja sesuai scope; pengguna tetap dapat mengetik nama
  di luar daftar.
- Kolom **Area Kerja tidak dipakai** (dihapus dari template maupun kunci
  pencocokan).

### Validasi baris saat import

Dengan `scope_type` = `karyawan` | `vendor` dan `scope_id`:

1. Cocokkan pekerja dengan `nama_pekerja` (case-insensitive, trim) **AND**
   kondisi scope (`karyawan_id = scope_id` untuk scope karyawan,
   `vendor_id = scope_id` untuk scope vendor). Area Kerja tidak dipakai.
2. **0 match** → error:
   `Baris N (Nama): pekerja tidak ditemukan untuk <Tipe Karyawan/Vendor> terpilih`.
3. **>1 match** → masukkan **semua** match dan tambahkan warning:
   `Baris N (Nama): cocok dengan M pekerja, semua dimasukkan antrean`.
4. Sudah ada entri aktif `menunggu` untuk `(pekerja, tanggal_antrean)` → skip,
   laporkan sudah diantrekan.
5. Sudah memiliki pemeriksaan selesai → **boleh antre ulang** (entri `menunggu`
   baru; diizinkan karena tidak ada baris aktif).
6. Seluruh proses dibungkus transaksi.

Hasil respons: `{ success, queued, skipped, errors[], warnings[] }`.

## 3. Backend API

Endpoint baru di `public/index.php`, semuanya dengan guard
`Middleware::requireFtwPetugasMedis`:

- `GET /api/fittowork/antrean` — daftar entri + detail pekerja
  (`nama`, `umur`, `area_kerja`, `asal`, `jenis_pekerjaan`, status pemeriksaan
  terakhir). Param: `tanggal` (default **hari ini**), `status`, `search`, `page`,
  `size`.
- `GET /api/fittowork/antrean/scope-options` — daftar Tipe Karyawan & Vendor yang
  **memiliki pekerja** (via `EXISTS`).
- `GET /api/fittowork/antrean/template?scope_type=&scope_id=` — template `.xlsx`
  dengan dropdown discoped (reuse `SimpleXlsx::createImportTemplateBinary`).
- `POST /api/fittowork/antrean/import` — multipart: `file`, `scope_type`,
  `scope_id`.
- `DELETE /api/fittowork/antrean/{id}` — soft-cancel
  (`status_antrean = 'dibatalkan'`).

### Perubahan kode yang ada

- `KesehatanController::createKesehatan` — setelah insert pemeriksaan, entri
  `menunggu` aktif untuk pekerja tersebut ditandai `selesai` +
  `kesehatan_id` + `completed_at`. Cross-day diizinkan: entri tanggal lama tetap
  `selesai` dan tidak dipaksa ke hari ini. Update `status_upload` yang sudah ada
  tetap dipertahankan.
- `KesehatanController::deleteKesehatan` — jika pemeriksaan terkait entri antrean,
  entri dikembalikan ke `menunggu`.
- `Core/Constants.php` — tambah `ANTREAN_MENUNGGU`, `ANTREAN_SELESAI`,
  `ANTREAN_DIBATALKAN`, `SCOPE_KARYAWAN`, `SCOPE_VENDOR`.
- Berkas baru `Modules/FitToWork/AntreanKesehatanController.php` (tanggung jawab
  tunggal, tidak digabung ke controller lain).

### Query scope-options

```sql
-- Tipe Karyawan
SELECT k.karyawan_id, k.tipe_karyawan
FROM ftw_karyawan k
WHERE EXISTS (SELECT 1 FROM ftw_pekerja p WHERE p.karyawan_id = k.karyawan_id)
ORDER BY k.tipe_karyawan ASC;

-- Vendor
SELECT v.vendor_id, v.nama_vendor
FROM ftw_vendor v
WHERE EXISTS (SELECT 1 FROM ftw_pekerja p WHERE p.vendor_id = v.vendor_id)
ORDER BY v.nama_vendor ASC;
```

## 4. Frontend

### `api.js`

Fungsi baru: `listAntrean`, `getAntreanScopeOptions`, `downloadTemplateAntrean`,
`importAntrean`, `deleteAntrean`.

### `DataKesehatanPage.jsx`

- Sumber data berubah dari `listPekerja` → `listAntrean({ tanggal })`.
- **Date picker** di toolbar, default **hari ini**; mengganti tanggal menampilkan
  antrean tanggal tersebut (termasuk kosong).
- Tabel menampilkan pekerja dalam antrean tanggal terpilih (Menunggu + Selesai).
- Aksi: input pemeriksaan, riwayat, dan **hapus dari antrean** pada baris
  `menunggu`.
- Tombol **"Import Antrean"** membuka modal: pilih Tipe Karyawan/Vendor (wajib
  salah satu) → Download Template → pilih berkas → Import, dengan ringkasan hasil
  (queued/skipped/errors/warnings).
- Kartu statistik: Total Antrean / Menunggu / Selesai untuk tanggal terpilih.
- Modal input/history & form pemeriksaan tidak berubah.

`DataPekerjaPage` dan `HomePage` **tidak diubah**.

### `DataKesehatanPage.css`

Tambahan style untuk modal import, dua dropdown scope, dan date picker.

## 5. Verifikasi

Repositori belum memiliki framework test formal (terdapat
`backend/test_all_apis.php`). Rencana verifikasi:

1. `php -l` pada semua berkas PHP baru/berubah.
2. Migrasi manual ke container MSSQL; verifikasi tabel + filtered unique index
   terbentuk.
3. Uji endpoint (pola `test_all_apis.php` / curl): template per scope Karyawan &
   Vendor, import dengan skenario valid, pekerja tidak ditemukan, scope tidak
   sesuai, nama duplikat, sudah diantrekan, dan sudah diperiksa.
4. Uji reset harian: query tanggal kemarin vs hari ini.
5. `npm run build` frontend untuk memastikan tidak ada error kompilasi.

## Ruang Lingkup

Termasuk:

- Tabel + index antrean, migrasi, dan pembaruan `dump.sql`.
- Controller & endpoint antrean, hook penyelesaian/pembatalan pada Kesehatan.
- Perubahan halaman Data Kesehatan + lapisan API frontend.

Tidak termasuk:

- Perubahan halaman Data Pekerja atau HomePage.
- Penjadwalan otomatis / cron (reset harian murni berbasis query tanggal).
- Filter per vendor saat scope Vendor dipilih (cukup pada level Vendor).
