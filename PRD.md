# PRD: Penggabungan Aplikasi Fit to Work dan Inspeksi

## 1. Latar Belakang

Saat ini terdapat dua aplikasi terpisah:

| Aspek | Fit to Work | Inspeksi |
|---|---|---|
| Backend | FastAPI | FastAPI |
| Frontend | React | React |
| Database | Terpisah (`init_fittowork.sql`) | Terpisah (`init_inspeksi.sql`) |
| Autentikasi | Terpisah (diasumsikan) | Terpisah (diasumsikan) |

Kedua aplikasi akan digabung menjadi **satu aplikasi terintegrasi** dengan **satu database bersama**, satu sistem login, dan navigasi berbasis role yang mengarahkan user ke modul yang sesuai.

## 2. Tujuan

1. Menggabungkan backend Fit to Work dan Inspeksi menjadi satu aplikasi FastAPI dengan struktur modular.
2. Menggabungkan frontend Fit to Work dan Inspeksi menjadi satu aplikasi React dengan routing berbasis role.
3. Menggabungkan dua database menjadi satu database, dengan satu tabel `users`/`roles` sebagai sumber kebenaran tunggal (single source of truth) untuk autentikasi dan otorisasi.
4. Menyediakan flow login-dan-navigasi yang otomatis mengarahkan user sesuai role-nya.
5. Meminimalkan downtime dan risiko kehilangan data saat migrasi.

## 3. Scope

### In-scope
- Unifikasi skema database (users, roles, dan tabel domain masing-masing modul).
- Unifikasi backend FastAPI (satu aplikasi, router terpisah per modul: `/inspeksi/*`, `/fittowork/*`, `/auth/*`, `/admin/*`).
- Unifikasi frontend React (satu aplikasi, module routing per role).
- Migrasi data dari kedua database lama ke database baru.
- Role-based landing page setelah login.

### Out-of-scope (perlu didiskusikan terpisah bila relevan)
- Perubahan business logic/fitur baru di masing-masing modul.
- Redesign UI/UX masing-masing modul (kecuali shell/navigasi utama).
- Infrastruktur deployment (CI/CD, container orchestration) — disebut sebagai rekomendasi, bukan requirement wajib.

## 4. User Roles & Flow

| Role | Akses | Flow setelah login |
|---|---|---|
| **Superadmin** | Semua modul (Inspeksi & Fit to Work) | Login → Landing page pemilihan modul (Inspeksi / Fit to Work) |
| **User Inspeksi** | Modul Inspeksi saja | Login → Langsung ke Menu Inspeksi |
| **User Fit to Work** | Modul Fit to Work saja | Login → Langsung ke Menu Fit to Work |

**Catatan desain:**
- Redirect setelah login sebaiknya ditentukan oleh **role/permission** yang tersimpan di JWT/session, bukan hardcode di frontend saja — backend juga harus memvalidasi akses ke endpoint modul sesuai role (defense in depth).
- Superadmin idealnya tetap bisa berpindah modul tanpa logout ulang (module switcher di navbar), bukan hanya landing page satu kali di awal.

## 5. Arsitektur Target

### 5.1 Backend (FastAPI)
- Satu aplikasi FastAPI dengan struktur modular:
  ```
  app/
    core/           # auth, config, database session, RBAC middleware/deps
    modules/
      inspeksi/      # router, schemas, services, models khusus inspeksi
      fittowork/      # router, schemas, services, models khusus fit to work
      shared/         # users, roles, audit log, dsb.
    main.py         # include_router untuk tiap modul + prefix
  ```
- Autentikasi & otorisasi terpusat di `core` (satu JWT/session untuk semua modul).
- Setiap endpoint modul dilindungi dependency RBAC (mis. `Depends(require_role(["inspeksi", "superadmin"]))`).

### 5.2 Frontend (React)
- Satu aplikasi React dengan struktur modular berbasis fitur:
  ```
  src/
    modules/
      inspeksi/
      fittowork/
    shared/          # auth context, layout, navbar, role guard
    router.tsx        # route protection + redirect logic berbasis role
  ```
- Route guard: setelah login, cek role dari response `/auth/me`, lalu redirect sesuai tabel di Section 4.
- Superadmin mendapat halaman pemilihan modul (`/select-module`) + module switcher persisten.

### 5.3 Database
- Satu database, dengan strategi penggabungan skema:
  1. **Audit dulu** kedua file `init_fittowork.sql` dan `init_inspeksi.sql` untuk mendeteksi nama tabel yang bentrok.
  2. Tabel yang sifatnya **shared** (users, roles, permissions, audit_log) → disatukan menjadi satu tabel kanonik.
  3. Tabel yang sifatnya **domain-specific** → tetap terpisah, tapi jika ada potensi bentrok nama, beri prefix (`inspeksi_*`, `fittowork_*`) atau pindahkan ke schema/namespace terpisah (jika pakai PostgreSQL, bisa pakai `CREATE SCHEMA inspeksi;` dan `CREATE SCHEMA fittowork;`).
  4. Foreign key dari tabel domain ke tabel `users` disatukan merujuk ke `users.id` yang sama.
  5. Data lama dari kedua database dimigrasikan dengan mapping `user_id` lama → `user_id` baru (perlu tabel mapping sementara jika ID berpotensi bentrok).

**Strategi resolusi konflik tabel `users` (sudah dikonfirmasi akan terjadi):**
  1. **Audit isi tabel users kedua database** — ekspor daftar user dari `fit_to_work` dan `inspeksi`, bandingkan berdasarkan identifier unik (email/username/NIP, mana pun yang dipakai sebagai identitas asli).
  2. Klasifikasikan setiap user ke salah satu kategori:
     - **Sama orang, ada di kedua sistem** → merge jadi satu baris di tabel `users` baru, gabungkan role-nya (mis. jadi punya akses Inspeksi *dan* Fit to Work, atau langsung jadi kandidat Superadmin jika memang berwenang).
     - **Hanya ada di satu sistem** → migrasi langsung dengan role sesuai asal (Inspeksi-only atau Fit to Work-only).
     - **ID/username sama tapi orang berbeda** (collision kebetulan) → butuh keputusan manual, jangan auto-merge.
  3. Buat **tabel mapping sementara** `user_id_migration_map(old_fittowork_id, old_inspeksi_id, new_user_id)` untuk menelusuri asal setiap user baru — dipakai saat migrasi tabel domain yang punya foreign key ke `users`.
  4. Tabel `roles`/`user_roles` baru harus bisa merepresentasikan **multi-role per user** (satu user bisa punya role Inspeksi dan Fit to Work sekaligus, atau Superadmin) — jangan desain kolom `role` tunggal di tabel `users`, gunakan tabel relasi `user_roles`.
  5. Hasil audit dan keputusan merge per user **wajib direview manual sebelum migrasi dijalankan** — jangan otomatis merge berdasarkan asumsi (mis. email sama belum tentu orang yang sama tanpa verifikasi).

## 6. Functional Requirements

1. Sistem harus memiliki satu tabel `users` dan `roles` yang menjadi acuan seluruh modul.
2. Sistem harus memvalidasi role di level backend (bukan hanya menyembunyikan menu di frontend).
3. Setelah login, sistem harus mengarahkan user ke halaman sesuai Section 4.
4. Superadmin harus bisa berpindah antar modul tanpa login ulang.
5. Data historis dari kedua aplikasi lama harus tetap dapat diakses setelah migrasi (tidak hilang).
6. Endpoint API dari modul lama harus tetap berfungsi secara fungsional (boleh berubah prefix URL, tapi bukan perilaku/response).

## 7. Non-Functional Requirements

- **Zero/minimal data loss** selama migrasi — wajib ada backup penuh sebelum migrasi dijalankan.
- **Rollback plan** — proses migrasi harus reversible atau minimal ada snapshot sebelum-sesudah.
- **Testing** — regression test untuk kedua modul setelah digabung, khususnya alur login dan RBAC.
- **Backward compatibility** dokumentasi API (jika ada konsumen eksternal ke API lama).

## 8. Rencana Migrasi (Tahapan)

1. **Audit & Inventarisasi**: bandingkan skema `init_fittowork.sql` vs `init_inspeksi.sql`, list semua tabel, kolom, foreign key, dan konflik nama.
2. **Desain skema gabungan**: rancang skema database baru sesuai Section 5.3.
3. **Desain unifikasi auth**: rancang tabel `users`/`roles`/`permissions` final serta mekanisme migrasi user & password hash dari dua sumber.
4. **Refactor backend**: gabungkan dua codebase FastAPI menjadi satu, pisahkan per modul router.
5. **Refactor frontend**: gabungkan dua codebase React menjadi satu, buat shell/navbar/role-guard bersama.
6. **Script migrasi data**: buat script ETL untuk memindahkan data dari dua database lama ke database baru, termasuk resolusi konflik ID.
7. **Testing menyeluruh**: unit test, integration test, dan UAT untuk ketiga role (superadmin, inspeksi, fit to work).
8. **Deployment & cutover**: jadwalkan downtime minimal, backup final, jalankan migrasi, verifikasi data pasca-migrasi.

## 9. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| Bentrok nama tabel/kolom antar dua skema lama | Audit skema di awal, gunakan prefix/schema terpisah untuk tabel domain-specific |
| Duplikasi/konflik data user (mis. email sama di dua sistem) | Buat aturan resolusi konflik eksplisit (mis. merge by email, atau manual review) sebelum migrasi |
| Downtime saat cutover | Migrasi bertahap dengan backup, uji di staging environment dulu |
| RBAC bocor (user modul A bisa akses endpoint modul B) | Wajib validasi role di backend untuk setiap endpoint, bukan hanya di frontend |
| Kehilangan histori/log lama | Backup penuh + verifikasi row count sebelum/sesudah migrasi |

## 10. Acceptance Criteria

- [ ] Superadmin login → melihat halaman pemilihan modul → bisa masuk ke Inspeksi dan Fit to Work.
- [ ] User Inspeksi login → langsung masuk ke Menu Inspeksi, tidak bisa akses endpoint/menu Fit to Work.
- [ ] User Fit to Work login → langsung masuk ke Menu Fit to Work, tidak bisa akses endpoint/menu Inspeksi.
- [ ] Semua data lama dari kedua database dapat ditemukan/diverifikasi di database baru.
- [ ] Tidak ada endpoint lama yang rusak fungsinya (regression test lulus).

---

# Lampiran: Prompt untuk AI Coding Agent

Gunakan prompt di bawah ini untuk menginstruksikan AI (mis. Claude Code) mengerjakan penggabungan. Sesuaikan bagian dalam `[...]` dengan detail struktur project sebenarnya.

```
Kamu akan menggabungkan dua project FastAPI + React yang terpisah (Fit to Work dan Inspeksi) menjadi satu aplikasi terintegrasi dengan satu database bersama. Kerjakan secara bertahap dan konfirmasi ke saya di setiap tahap besar sebelum lanjut ke tahap berikutnya.

KONTEKS PROJECT:
- Folder "fit_to_work/" dan "inspeksi/" adalah dua project FastAPI + React terpisah.
- "init_fittowork.sql" dan "init_inspeksi.sql" adalah skema database masing-masing project.
- Tujuan akhir: satu backend FastAPI, satu frontend React, satu database.

ROLE & FLOW YANG HARUS DIIMPLEMENTASIKAN:
1. Superadmin: login → landing page pemilihan modul (Inspeksi / Fit to Work) → bisa berpindah modul tanpa logout.
2. Role khusus Inspeksi: login → langsung diarahkan ke Menu Inspeksi, tidak bisa akses modul Fit to Work.
3. Role khusus Fit to Work: login → langsung diarahkan ke Menu Fit to Work, tidak bisa akses modul Inspeksi.

TAHAP 1 — AUDIT (lakukan dan laporkan hasilnya sebelum lanjut):
- Baca "init_fittowork.sql" dan "init_inspeksi.sql", bandingkan semua tabel dan kolom.
- Identifikasi tabel yang konsepnya sama/tumpang tindih (mis. users, roles) dan tabel yang konflik nama tapi beda makna.
- Sudah dikonfirmasi bahwa tabel users akan konflik antara kedua database — lakukan audit khusus: bandingkan isi/struktur tabel users di kedua sistem berdasarkan identifier unik (email/username), dan laporkan berapa banyak user yang overlap (sama orang) vs unik di satu sistem saja vs kemungkinan collision ID tanpa berarti orang sama.
- Laporkan temuan dalam bentuk tabel: nama tabel, ada di project mana, apakah perlu digabung/di-prefix/dipertahankan terpisah.

TAHAP 2 — DESAIN SKEMA GABUNGAN (ajukan rancangan, tunggu persetujuan saya):
- Rancang satu tabel users final sebagai sumber kebenaran tunggal untuk autentikasi, dengan tabel relasi user_roles terpisah agar satu user bisa punya lebih dari satu role (Inspeksi, Fit to Work, atau Superadmin).
- Rancang strategi resolusi konflik users: buat tabel mapping sementara (old_fittowork_id, old_inspeksi_id, new_user_id) dan tentukan aturan merge (sama email = sama orang, dsb) — tapi tandai kasus ambigu untuk direview manual olehku, jangan auto-merge tanpa konfirmasi.
- Untuk tabel domain-specific yang berpotensi konflik nama, gunakan prefix (inspeksi_*, fittowork_*) atau schema terpisah.
- Rancang foreign key dari tabel domain ke users.id yang baru.
- Tuliskan skema SQL gabungan yang baru.

TAHAP 3 — REFACTOR BACKEND:
- Gabungkan kedua codebase FastAPI menjadi satu aplikasi dengan struktur modular per domain (auth/core bersama, router terpisah untuk /inspeksi/* dan /fittowork/*).
- Implementasikan dependency RBAC di setiap endpoint modul sesuai role yang berhak mengakses.
- Pastikan tidak ada perubahan perilaku pada endpoint yang sudah ada, hanya reorganisasi struktur dan penyatuan auth.

TAHAP 4 — REFACTOR FRONTEND:
- Gabungkan kedua codebase React menjadi satu aplikasi dengan struktur modular per domain.
- Buat shared auth context, layout/navbar, dan route guard.
- Implementasikan logic redirect setelah login sesuai role (lihat bagian ROLE & FLOW di atas).
- Untuk superadmin, buat halaman pemilihan modul dan module switcher di navbar.

TAHAP 5 — SCRIPT MIGRASI DATA:
- Buat script migrasi (Python/SQL) untuk memindahkan data dari database fit_to_work lama dan inspeksi lama ke database baru.
- Tangani potensi konflik ID/email pada tabel users secara eksplisit — tanyakan ke saya aturan resolusinya jika ditemukan konflik nyata di data.
- Sertakan langkah verifikasi row count sebelum dan sesudah migrasi.

TAHAP 6 — TESTING:
- Buat/jalankan test untuk memastikan: login redirect benar per role, RBAC backend mencegah akses lintas modul, dan seluruh endpoint lama masih berfungsi.

ATURAN KERJA:
- Jangan menghapus data atau file lama sebelum saya konfirmasi backup sudah dilakukan.
- Setelah setiap tahap, tunjukkan ringkasan perubahan (bukan seluruh isi file) dan tunggu konfirmasi saya sebelum lanjut ke tahap berikutnya.
- Jika menemukan konflik desain yang tidak jelas resolusinya (mis. nama tabel sama tapi struktur beda), berhenti dan tanyakan, jangan asumsikan sendiri.
```
