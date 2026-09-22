# Implementation Plan: Antrean Data Kesehatan Pekerja

Design: `docs/superpowers/specs/2026-09-22-antrean-kesehatan-design.md`

## Lanes & Dependencies

```
Lane A (DB schema)  ─┐
                     ├─→ Lane C (Backend API) ─→ Lane D (Frontend) ─→ Lane E (Verify)
Lane B (Constants) ──┘
```

- **Lane A** — `ftw_antrean_kesehatan` table + indexes in `dump.sql` + migration file.
- **Lane B** — constants in `Core/Constants.php`.
- **Lane C** — `AntreanKesehatanController.php`, routes in `public/index.php`,
  queue hooks in `KesehatanController.php`.
- **Lane D** — `api.js` functions + `DataKesehatanPage.jsx`/`.css`.
- **Lane E** — verification.

Write scopes do not overlap across lanes. A and B are independent and can run in
parallel; C depends on both; D is independent of A/B/C at the file level but is
functionally dependent on C's API contract.

## Tasks

### Task 1 — Database schema (Lane A)
- [ ] Add `ftw_antrean_kesehatan` to `dump.sql` using the idempotent
      `IF OBJECT_ID(N'dbo.ftw_antrean_kesehatan', N'U') IS NULL` pattern, placed
      after `ftw_kesehatan`.
- [ ] FK `FK_ftw_antrean_pekerja_id` → `ftw_pekerja(pekerja_id)`.
- [ ] FK `FK_ftw_antrean_kesehatan_id` → `ftw_kesehatan(kesehatan_id)`.
- [ ] Filtered unique index `UX_ftw_antrean_active` on
      `(pekerja_id, tanggal_antrean) WHERE status_antrean = 'menunggu'`.
- [ ] Index `IX_ftw_antrean_tanggal_status` on `(tanggal_antrean, status_antrean)`.
- [ ] Index `IX_ftw_antrean_pekerja_id` on `(pekerja_id) INCLUDE (status_antrean)`.
- [ ] Create `backend/migrations/2026-09-22_ftw_antrean_kesehatan.sql` for
      existing databases (same DDL, idempotent).

Verification: apply migration to MSSQL container; `SELECT * FROM sys.indexes`
confirms named indexes.

### Task 2 — Constants (Lane B)
- [ ] `Core/Constants.php`: add `ANTREAN_MENUNGGU`, `ANTREAN_SELESAI`,
      `ANTREAN_DIBATALKAN`, `SCOPE_KARYAWAN`, `SCOPE_VENDOR`.

Verification: `php -l backend/src/Core/Constants.php`.

### Task 3 — Backend controller & routes (Lane C)
- [ ] New `backend/src/Modules/FitToWork/AntreanKesehatanController.php`:
  - `listAntrean(Request)` — filter `tanggal` (default today, `Asia/Jakarta`),
    `status`, `search`, pagination; join worker + latest exam.
  - `scopeOptions(Request)` — karyawan/vendor that have workers (`EXISTS`).
  - `downloadTemplate(Request)` — validates `scope_type`/`scope_id`, builds
    dropdown lists scoped to workers, streams `.xlsx`.
  - `importAntrean(Request)` — parse file, validate scope, match
    `nama_pekerja`+`area_kerja`, dedupe active queue rows, return
    `{ success, queued, skipped, errors, warnings }`.
  - `deleteAntrean(Request, int)` — soft-cancel.
- [ ] Register 5 routes in `backend/public/index.php` under guard
      `Middleware::requireFtwPetugasMedis`. Place `/antrean/scope-options`,
      `/antrean/template`, `/antrean/import` BEFORE the `/antrean/{id}` regex.
- [ ] `KesehatanController::createKesehatan` — mark active `menunggu` queue row
      `selesai` + `kesehatan_id` + `completed_at`.
- [ ] `KesehatanController::deleteKesehatan` — revert linked queue row to
      `menunggu`, clear `kesehatan_id`/`completed_at`.

Verification: `php -l` all changed PHP; curl endpoint smoke tests.

### Task 4 — Frontend (Lane D)
- [ ] `api.js`: `listAntrean`, `getAntreanScopeOptions`,
      `downloadTemplateAntrean`, `importAntrean`, `deleteAntrean`.
- [ ] `DataKesehatanPage.jsx`: switch data source to queue; date picker default
      today; delete-from-queue action; Import Antrean modal (two scope dropdowns,
      one required; Download Template gated on selection); stats cards.
- [ ] `DataKesehatanPage.css`: styles for modal/dropdowns/date picker.

Verification: `npm run build`.

### Task 5 — Verification (Lane E)
- [ ] `php -l` across changed backend files.
- [ ] DB migration applied; indexes present.
- [ ] Endpoint tests: template per scope; import (valid, not found, wrong scope,
      duplicate name, already queued, already examined); soft-cancel; daily reset
      (yesterday vs today).
- [ ] `npm run build` clean.

## Out of Scope
- Data Pekerja / HomePage changes.
- Cron/job scheduler.
- Per-vendor sub-filter when scope Vendor selected.
