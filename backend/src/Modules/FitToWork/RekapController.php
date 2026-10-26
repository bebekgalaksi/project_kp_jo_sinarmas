<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Constants;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use App\Utils\SimpleXlsx;
use PDO;

class RekapController {
    private static function normalizeDate(?string $value): ?string {
        if ($value === null || trim($value) === '') {
            return null;
        }
        $value = trim($value);

        // 1. Serial number Excel
        if (is_numeric($value) && (float)$value > 1000 && (float)$value < 100000) {
            $unix = ((float)$value - 25569) * 86400;
            return gmdate('Y-m-d', (int)$unix);
        }

        // 2. Format Tanggal/Bulan/Tahun (prioritas utama: DD/MM/YYYY, D/M/YYYY)
        if (preg_match('/^(\d{1,2})[\/\-\.\s](\d{1,2})[\/\-\.\s](\d{2,4})$/', $value, $m)) {
            $day = (int)$m[1];
            $month = (int)$m[2];
            $year = (int)$m[3];
            if ($year < 100) {
                $year += ($year > 50 ? 1900 : 2000);
            }
            if (checkdate($month, $day, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $month, $day);
            }
        }

        // 3. Format ISO Tahun-Bulan-Tanggal (YYYY-MM-DD atau YYYY/MM/DD)
        if (preg_match('/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/', $value, $m)) {
            $year = (int)$m[1];
            $month = (int)$m[2];
            $day = (int)$m[3];
            if (checkdate($month, $day, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $month, $day);
            }
        }

        return null;
    }

    public static function listRekap(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $areaKerja = $request->getQuery('area_kerja');
        $statusKondisi = $request->getQuery('status_kondisi');
        $tanggalDari = self::normalizeDate($request->getQuery('tanggal_dari'));
        $tanggalSampai = self::normalizeDate($request->getQuery('tanggal_sampai'));
        $search = $request->getQuery('search');
        $asalNama = $request->getQuery('asal_nama');
        $vendorNama = $request->getQuery('vendor_nama');
        $karyawanTipe = $request->getQuery('karyawan_tipe');
        $jenisPekerjaan = $request->getQuery('jenis_pekerjaan');

        $sql = "
            SELECT 
                p.pekerja_id, p.nama_pekerja, p.tanggal_lahir, p.umur, p.submitted_at,
                COALESCE(ar.pekerjaan_id, CASE WHEN h.kesehatan_id IS NULL THEN lastar.pekerjaan_id END) AS pekerjaan_id,
                COALESCE(ar.nama_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN lastar.nama_pekerjaan END) AS nama_pekerjaan,
                COALESCE(ar.deskripsi_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN lastar.deskripsi_pekerjaan END) AS deskripsi_pekerjaan,
                COALESCE(ar.area_kerja, CASE WHEN h.kesehatan_id IS NULL THEN lastar.area_kerja END) AS area_kerja,
                COALESCE(ar.nama_safety, CASE WHEN h.kesehatan_id IS NULL THEN lastar.nama_safety END) AS nama_safety,
                COALESCE(ar.nama_safety_vendor, CASE WHEN h.kesehatan_id IS NULL THEN lastar.nama_safety_vendor END) AS nama_safety_vendor,
                COALESCE(pk.jenis_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN pk2.jenis_pekerjaan END) AS jenis_pekerjaan,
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
        ";

        $params = [];
        if ($areaKerja) {
            $sql .= " AND COALESCE(ar.area_kerja, CASE WHEN h.kesehatan_id IS NULL THEN lastar.area_kerja END) LIKE ?";
            $params[] = "%{$areaKerja}%";
        }
        if ($statusKondisi) {
            // Kolom menyimpan nilai HURUF BESAR (FIT/UNFIT/MONITOR) sesuai
            // yang dikirim frontend. Normalkan input ke huruf besar agar
            // perbandingan bisa memakai index (tanpa UPPER() pada kolom).
            $sql .= " AND h.status_kondisi = ?";
            $params[] = strtoupper(trim($statusKondisi));
        }
        if ($tanggalDari) {
            // Filter tanggal WAJIB memakai semantik zona yang sama dengan bucket
            // harian (rekapDates/grouping): tanggal pada offset kolom itu sendiri,
            // yaitu CAST(<datetimeoffset> AS date) — identik dengan
            // CONVERT(varchar(10), ..., 23). Memakai CAST(? AS date) membuat batas
            // jatuh di tengah malam UTC, sehingga pemeriksaan pagi (00.00–06.59 WIB)
            // gugur dari tanggalnya sendiri dan jumlah filter ≠ jumlah bucket.
            $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS date) >= CAST(? AS date)";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS date) <= CAST(? AS date)";
            $params[] = $tanggalSampai;
        }
        if ($search) {
            $sql .= " AND p.nama_pekerja LIKE ?";
            $params[] = "%{$search}%";
        }
        if ($asalNama) {
            $sql .= " AND a.nama_asal = ?";
            $params[] = $asalNama;
        }
        if ($vendorNama) {
            $sql .= " AND v.nama_vendor = ?";
            $params[] = $vendorNama;
        }
        if ($karyawanTipe) {
            $sql .= " AND k.tipe_karyawan = ?";
            $params[] = $karyawanTipe;
        }
        if ($jenisPekerjaan) {
            $sql .= " AND COALESCE(pk.jenis_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN pk2.jenis_pekerjaan END) = ?";
            $params[] = $jenisPekerjaan;
        }

        $sql .= " ORDER BY COALESCE(h.submitted_at, p.submitted_at) DESC, p.pekerja_id DESC";

        $pdo = Database::getConnection();

        $pageParam = $request->getQuery('page');
        $sizeParam = $request->getQuery('size');
        $paginationRequested = ($pageParam !== null || $sizeParam !== null);

        if ($paginationRequested) {
            $page = max(1, (int)($pageParam ?? 1));
            $size = max(1, min(100, (int)($sizeParam ?? 20)));
            $skip = ($page - 1) * $size;

            // Count on the same FROM/JOINs/WHERE (filters reference h.* too).
            // strrpos: the OUTER APPLY subquery also contains " ORDER BY ",
            // so we must cut at the OUTERMOST (last) ORDER BY.
            $fromPos = strpos($sql, 'FROM ftw_pekerja p');
            $orderPos = strrpos($sql, ' ORDER BY ');
            $countSql = "SELECT COUNT_BIG(*) " . substr($sql, $fromPos, $orderPos - $fromPos);

            $countStmt = $pdo->prepare($countSql);
            $countStmt->execute($params);
            $total = (int)$countStmt->fetchColumn();

            $listStmt = $pdo->prepare($sql . " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY");
            $idx = 1;
            foreach ($params as $p) {
                $listStmt->bindValue($idx++, $p);
            }
            $listStmt->bindValue($idx++, $skip, PDO::PARAM_INT);
            $listStmt->bindValue($idx++, $size, PDO::PARAM_INT);
            $listStmt->execute();
            $rows = $listStmt->fetchAll();
        } else {
            // Legacy path: no pagination params -> plain array, capped at 50 rows.
            $legacySql = str_replace("SELECT \n", "SELECT TOP " . Constants::LEGACY_LIST_LIMIT . " \n", $sql);
            $stmt = $pdo->prepare($legacySql);
            $stmt->execute($params);
            $rows = $stmt->fetchAll();
            $total = null;
            $page = null;
            $size = null;
        }

        $data = [];
        foreach ($rows as $r) {
            $data[] = [
                'pekerja_id' => (int)$r['pekerja_id'],
                'kesehatan_id' => isset($r['kesehatan_id']) && $r['kesehatan_id'] !== null ? (int)$r['kesehatan_id'] : null,
                'nama_pekerja' => $r['nama_pekerja'],
                'tanggal_lahir' => $r['tanggal_lahir'] ?? null,
                'umur' => isset($r['umur']) && $r['umur'] !== null ? (int)$r['umur'] : null,
                'jenis_pekerjaan' => $r['jenis_pekerjaan'] ?? null,
                'area_kerja' => $r['area_kerja'] ?? null,
                'nama_pekerjaan' => $r['nama_pekerjaan'] ?? null,
                'nama_safety' => $r['nama_safety'] ?? null,
                'nama_safety_vendor' => $r['nama_safety_vendor'] ?? null,
                'submitted_at' => $r['kesehatan_submitted_at'] ?? $r['submitted_at'],
                'pekerja_submitted_at' => $r['submitted_at'] ?? null,
                'kesehatan_submitted_at' => $r['kesehatan_submitted_at'] ?? null,
                'asal_nama' => $r['asal_nama'] ?? null,
                'vendor_nama' => $r['vendor_nama'] ?? null,
                'karyawan_tipe' => $r['karyawan_tipe'] ?? null,
                'status_kondisi' => $r['status_kondisi'] ?? null,
                'tekanan_darah' => $r['tekanan_darah'] ?? null,
                'suhu' => isset($r['suhu']) && $r['suhu'] !== null ? (float)$r['suhu'] : null,
                'nadi' => isset($r['nadi']) && $r['nadi'] !== null ? (int)$r['nadi'] : null,
                'spo2' => isset($r['spo2']) && $r['spo2'] !== null ? (int)$r['spo2'] : null,
                'romberg_test' => $r['romberg_test'] ?? null,
                'penyakit_sekarang' => $r['penyakit_sekarang'] ?? null,
                'riwayat_penyakit' => $r['riwayat_penyakit'] ?? null,
                'petugas_medis' => $r['petugas_medis'] ?? null,
                'status_dilengkapi' => $r['status_dilengkapi'] ?? null
            ];
        }

        if ($total !== null) {
            Response::json([
                'data' => $data,
                'total' => $total,
                'page' => $page,
                'size' => $size
            ]);
        }

        Response::json($data);
    }

    public static function rekapSummary(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $tanggalDari = self::normalizeDate($request->getQuery('tanggal_dari'));
        $tanggalSampai = self::normalizeDate($request->getQuery('tanggal_sampai'));

        $where = "1=1";
        $params = [];
        if ($tanggalDari) {
            $where .= " AND p.submitted_at >= CAST(? AS date)";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $where .= " AND p.submitted_at < DATEADD(day, 1, CAST(? AS date))";
            $params[] = $tanggalSampai;
        }

        $pdo = Database::getConnection();

        $fit = Constants::STATUS_FIT;
        $unfit = Constants::STATUS_UNFIT;
        $monitor = Constants::STATUS_MONITOR;

        $sql = "
            SELECT 
                COUNT(p.pekerja_id) AS total_pekerja,
                COUNT(CASE WHEN latest.status_kondisi = '{$fit}' THEN 1 END) AS fit,
                COUNT(CASE WHEN latest.status_kondisi = '{$unfit}' THEN 1 END) AS unfit,
                COUNT(CASE WHEN latest.status_kondisi = '{$monitor}' THEN 1 END) AS monitor
            FROM ftw_pekerja p
            OUTER APPLY (
                SELECT TOP 1 h.status_kondisi
                FROM ftw_kesehatan h
                WHERE h.pekerja_id = p.pekerja_id
                ORDER BY h.submitted_at DESC, h.kesehatan_id DESC
            ) latest
            WHERE {$where}
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $row = $stmt->fetch();

        $totalPekerja = (int)($row['total_pekerja'] ?? 0);
        $fit = (int)($row['fit'] ?? 0);
        $unfit = (int)($row['unfit'] ?? 0);
        $monitor = (int)($row['monitor'] ?? 0);
        $belumDiperiksa = max(0, $totalPekerja - ($fit + $unfit + $monitor));

        Response::json([
            'total_pekerja' => $totalPekerja,
            'fit' => $fit,
            'unfit' => $unfit,
            'monitor' => $monitor,
            'belum_diperiksa' => $belumDiperiksa
        ]);
    }

    /**
     * Daftar tanggal (bucket harian) untuk sidebar filter.
     *
     * Dihitung dari SELURUH dataset yang cocok filter — bukan hanya halaman
     * aktif — sehingga jumlah tiap tanggal konsisten dengan filter tanggal yang
     * dipakai listRekap/export (basis tanggal pemeriksaan, fallback tanggal
     * input pekerja bila belum diperiksa).
     *
     * @return array<int, array{tanggal:string,total:int}>
     */
    public static function rekapDates(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $statusKondisi = $request->getQuery('status_kondisi');
        $areaKerja = $request->getQuery('area_kerja');
        $asalNama = $request->getQuery('asal_nama');
        $vendorNama = $request->getQuery('vendor_nama');
        $karyawanTipe = $request->getQuery('karyawan_tipe');
        $jenisPekerjaan = $request->getQuery('jenis_pekerjaan');
        $search = $request->getQuery('search');

        // Ekspresi tanggal yang sama dipakai untuk GROUP BY dan filter tanggal
        // (listRekap memakai CAST(... AS date) pada kolom yang sama).
        $dateExpr = "CONVERT(varchar(10), COALESCE(h.submitted_at, p.submitted_at), 23)";

        $sql = "
            SELECT {$dateExpr} AS tanggal, COUNT_BIG(*) AS total
            FROM ftw_pekerja p
            LEFT JOIN ftw_kesehatan h ON p.pekerja_id = h.pekerja_id
            LEFT JOIN ftw_antrean_kesehatan ar ON ar.kesehatan_id = h.kesehatan_id
            OUTER APPLY (
                SELECT TOP 1 a2.pekerjaan_id, a2.area_kerja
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
        ";

        $params = [];
        if ($areaKerja) {
            $sql .= " AND COALESCE(ar.area_kerja, CASE WHEN h.kesehatan_id IS NULL THEN lastar.area_kerja END) LIKE ?";
            $params[] = "%{$areaKerja}%";
        }
        if ($statusKondisi) {
            $normalized = strtoupper(trim($statusKondisi));
            if ($normalized === 'BELUM_DIPERIKSA') {
                // Status client-only: belum punya hasil pemeriksaan.
                $sql .= " AND (h.status_kondisi IS NULL OR LTRIM(RTRIM(h.status_kondisi)) = '')";
            } else {
                $sql .= " AND h.status_kondisi = ?";
                $params[] = $normalized;
            }
        }
        if ($asalNama) {
            $sql .= " AND a.nama_asal = ?";
            $params[] = $asalNama;
        }
        if ($vendorNama) {
            $sql .= " AND v.nama_vendor = ?";
            $params[] = $vendorNama;
        }
        if ($karyawanTipe) {
            $sql .= " AND k.tipe_karyawan = ?";
            $params[] = $karyawanTipe;
        }
        if ($jenisPekerjaan) {
            $sql .= " AND COALESCE(pk.jenis_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN pk2.jenis_pekerjaan END) = ?";
            $params[] = $jenisPekerjaan;
        }
        if ($search) {
            $sql .= " AND p.nama_pekerja LIKE ?";
            $params[] = "%{$search}%";
        }

        $sql .= " GROUP BY {$dateExpr} ORDER BY tanggal DESC";

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $data = [];
        foreach ($rows as $r) {
            if ($r['tanggal'] === null || $r['tanggal'] === '') {
                continue;
            }
            $data[] = [
                'tanggal' => $r['tanggal'],
                'total' => (int)$r['total'],
            ];
        }

        Response::json($data);
    }

    /**
     * Bangun SQL + params untuk export rekap (dipakai exportRekap & exportRekapKartu).
     *
     * Filter mengikuti listRekap, dengan satu catatan penting: status khusus
     * client-only 'BELUM_DIPERIKSA' berarti status_kondisi kosong/NULL
     * (lihat listRekap() -> filteredData di RekapPage.jsx), jadi diterjemahkan
     * menjadi (IS NULL OR LTRIM(RTRIM(...)) = '') bukan perbandingan literal.
     *
     * @return array{0:string,1:array} [$sql, $params]
     */
    private static function buildExportQuery(Request $request): array {
        $statusKondisi = $request->getQuery('status_kondisi');
        $asalNama = $request->getQuery('asal_nama');
        $vendorNama = $request->getQuery('vendor_nama');
        $karyawanTipe = $request->getQuery('karyawan_tipe');
        $jenisPekerjaan = $request->getQuery('jenis_pekerjaan');
        $tanggalDari = self::normalizeDate($request->getQuery('tanggal_dari'));
        $tanggalSampai = self::normalizeDate($request->getQuery('tanggal_sampai'));
        $search = $request->getQuery('search');

        $sql = "
            SELECT 
                p.nama_pekerja,
                p.tanggal_lahir,
                p.umur,
                COALESCE(ar.nama_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN lastar.nama_pekerjaan END) AS nama_pekerjaan,
                COALESCE(ar.area_kerja, CASE WHEN h.kesehatan_id IS NULL THEN lastar.area_kerja END) AS area_kerja,
                COALESCE(ar.nama_safety, CASE WHEN h.kesehatan_id IS NULL THEN lastar.nama_safety END) AS nama_safety,
                COALESCE(ar.nama_safety_vendor, CASE WHEN h.kesehatan_id IS NULL THEN lastar.nama_safety_vendor END) AS nama_safety_vendor,
                COALESCE(pk.jenis_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN pk2.jenis_pekerjaan END) AS jenis_pekerjaan,
                a.nama_asal AS asal_nama,
                v.nama_vendor AS vendor_nama,
                k.tipe_karyawan AS karyawan_tipe,
                h.status_kondisi, h.tekanan_darah, h.suhu, h.nadi, h.spo2, h.romberg_test,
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
        ";

        $params = [];
        $areaKerja = $request->getQuery('area_kerja');
        if ($areaKerja) {
            $sql .= " AND COALESCE(ar.area_kerja, CASE WHEN h.kesehatan_id IS NULL THEN lastar.area_kerja END) LIKE ?";
            $params[] = "%{$areaKerja}%";
        }
        if ($statusKondisi) {
            $normalized = strtoupper(trim($statusKondisi));
            if ($normalized === 'BELUM_DIPERIKSA') {
                // Status client-only: pekerja yang belum punya hasil pemeriksaan.
                // Konsisten dengan listRekap/filteredData (status_kondisi kosong).
                $sql .= " AND (h.status_kondisi IS NULL OR LTRIM(RTRIM(h.status_kondisi)) = '')";
            } else {
                // SARGable: UPPER(h.status_kondisi) = UPPER(?) mematikan penggunaan
                // index IX_ftw_kesehatan_status_kondisi. Kolom menyimpan nilai
                // HURUF BESAR (FIT/UNFIT/MONITOR), jadi cukup normalkan input.
                $sql .= " AND h.status_kondisi = ?";
                $params[] = $normalized;
            }
        }
        if ($asalNama) {
            $sql .= " AND a.nama_asal = ?";
            $params[] = $asalNama;
        }
        if ($vendorNama) {
            $sql .= " AND v.nama_vendor = ?";
            $params[] = $vendorNama;
        }
        if ($karyawanTipe) {
            $sql .= " AND k.tipe_karyawan = ?";
            $params[] = $karyawanTipe;
        }
        if ($jenisPekerjaan) {
            $sql .= " AND COALESCE(pk.jenis_pekerjaan, CASE WHEN h.kesehatan_id IS NULL THEN pk2.jenis_pekerjaan END) = ?";
            $params[] = $jenisPekerjaan;
        }
        // Filter tanggal mengikuti listRekap: pakai tanggal pemeriksaan bila ada,
        // jika belum diperiksa pakai tanggal input pekerja.
        if ($tanggalDari) {
            // Sama seperti listRekap: semantik zona mengikuti bucket harian
            // (CAST(<datetimeoffset> AS date)) agar list & export selalu sinkron.
            $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS date) >= CAST(? AS date)";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS date) <= CAST(? AS date)";
            $params[] = $tanggalSampai;
        }
        if ($search) {
            $sql .= " AND p.nama_pekerja LIKE ?";
            $params[] = "%{$search}%";
        }

        $sql .= " ORDER BY COALESCE(h.submitted_at, p.submitted_at) DESC, p.pekerja_id DESC";

        return [$sql, $params];
    }

    /**
     * Format nilai-nilai mentah hasil query export menjadi string siap tampil.
     * Dipakai bersama oleh exportRekap dan exportRekapKartu agar konsisten.
     *
     * @return array{romberg:string,status_dilengkapi:string,tanggal:string,tanggal_lahir:string}
     */
    private static function formatExportValues(array $r): array {
        $tanggal = 'Belum Diperiksa';
        if (!empty($r['kesehatan_submitted_at'])) {
            try {
                $dt = new \DateTime($r['kesehatan_submitted_at']);
                $dt->setTimezone(new \DateTimeZone(Constants::APP_TIMEZONE));
                $tanggal = $dt->format('d/m/Y H:i');
            } catch (\Exception $e) {
                $tanggal = 'Belum Diperiksa';
            }
        }

        $tanggalLahir = '-';
        if (!empty($r['tanggal_lahir'])) {
            try {
                $dt = new \DateTime($r['tanggal_lahir']);
                $tanggalLahir = $dt->format('d/m/Y');
            } catch (\Exception $e) {
                $tanggalLahir = '-';
            }
        }

        $romberg = $r['romberg_test'] !== null && $r['romberg_test'] !== ''
            ? (is_numeric($r['romberg_test']) ? ($r['romberg_test'] ? 'Positif' : 'Negatif') : $r['romberg_test'])
            : '';
        $statusDilengkapi = $r['status_dilengkapi'] ? 'Ya' : 'Tidak';

        return [
            'romberg' => $romberg,
            'status_dilengkapi' => $statusDilengkapi,
            'tanggal' => $tanggal,
            'tanggal_lahir' => $tanggalLahir,
        ];
    }

    public static function exportRekap(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        [$sql, $params] = self::buildExportQuery($request);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        if (count($rows) > Constants::MAX_EXPORT_ROWS) {
            Response::error('Data terlalu besar untuk diekspor sekaligus. Gunakan filter (status/asal/vendor/tipe karyawan) untuk mempersempit.', 413, 'ERR_EXPORT_TOO_LARGE');
        }

        $headers = [
            'No',
            'Nama Pekerja',
            'Tanggal Lahir',
            'Umur',
            'Jenis Pekerjaan',
            'Nama Pekerjaan',
            'Area Kerja',
            'Asal',
            'Vendor',
            'Tipe Karyawan',
            'Safety (EHFS)',
            'Safety Vendor',
            'Status Kondisi',
            'Tekanan Darah',
            'Suhu (℃)',
            'Nadi (x/menit)',
            'SpO2 (%)',
            'Romberg Test',
            'Penyakit Sekarang',
            'Riwayat Penyakit',
            'Petugas Medis',
            'Status Dilengkapi',
            'Tanggal Diperiksa',
        ];

        $dataRows = [];
        $no = 1;
        foreach ($rows as $r) {
            $fmt = self::formatExportValues($r);
            $suhu = isset($r['suhu']) && $r['suhu'] !== null ? (float)$r['suhu'] : '';
            $nadi = isset($r['nadi']) && $r['nadi'] !== null ? (int)$r['nadi'] : '';
            $spo2 = isset($r['spo2']) && $r['spo2'] !== null ? (int)$r['spo2'] : '';

            $dataRows[] = [
                $no++,
                $r['nama_pekerja'],
                $fmt['tanggal_lahir'],
                isset($r['umur']) && $r['umur'] !== null ? (int)$r['umur'] : '',
                $r['jenis_pekerjaan'] ?? '',
                $r['nama_pekerjaan'] ?? '',
                $r['area_kerja'] ?? '',
                $r['asal_nama'] ?? '',
                $r['vendor_nama'] ?? '',
                $r['karyawan_tipe'] ?? '',
                $r['nama_safety'] ?? '',
                $r['nama_safety_vendor'] ?? '',
                $r['status_kondisi'] ?? '',
                $r['tekanan_darah'] ?? '',
                $suhu,
                $nadi,
                $spo2,
                $fmt['romberg'],
                $r['penyakit_sekarang'] ?? '',
                $r['riwayat_penyakit'] ?? '',
                $r['petugas_medis'] ?? '',
                $fmt['status_dilengkapi'],
                $fmt['tanggal'],
            ];
        }

        $tempFile = tempnam(sys_get_temp_dir(), 'ftw_export_') . '.xlsx';
        $exportColWidths = [
            1 => 6,    // No
            2 => 24,   // Nama Pekerja
            3 => 15,   // Tanggal Lahir
            4 => 8,    // Umur
            5 => 18,   // Jenis Pekerjaan
            6 => 22,   // Nama Pekerjaan
            7 => 20,   // Area Kerja
            8 => 14,   // Asal
            9 => 22,   // Vendor
            10 => 18,  // Tipe Karyawan
            11 => 18,  // Safety (EHFS)
            12 => 18,  // Safety Vendor
            13 => 14,  // Status Kondisi
            14 => 16,  // Tekanan Darah
            15 => 12,  // Suhu
            16 => 16,  // Nadi
            17 => 12,  // SpO2
            18 => 14,  // Romberg Test
            19 => 30,  // Penyakit Sekarang
            20 => 30,  // Riwayat Penyakit
            21 => 20,  // Petugas Medis
            22 => 16,  // Status Dilengkapi
            23 => 18,  // Tanggal Diperiksa
        ];
        SimpleXlsx::createXlsx($tempFile, $headers, $dataRows, 'Rekap Kondisi Pekerja', $exportColWidths);
        $binary = file_get_contents($tempFile);
        @unlink($tempFile);

        if ($binary === false) {
            Response::error('Gagal membuat file export.', 500, 'ERR_EXPORT');
        }

        // Nama file: Rekap_Kondisi_Pekerja_[YYYY-MM-DD_HHMM].xlsx (tanggal & jam export).
        $exportStamp = (new \DateTime('now', new \DateTimeZone(Constants::APP_TIMEZONE)))->format('Y-m-d_Hi');
        $filename = 'Rekap_Kondisi_Pekerja_' . $exportStamp . '.xlsx';

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header("Content-Disposition: attachment; filename=\"{$filename}\"");
        header('Content-Length: ' . strlen($binary));
        echo $binary;
        exit;
    }

    /**
     * Export rekap sebagai kumpulan KARTU (satu kartu per baris rekap).
     * Filter persis sama dengan exportRekap (lihat buildExportQuery).
     */
    public static function exportRekapKartu(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        [$sql, $params] = self::buildExportQuery($request);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        if (count($rows) > Constants::MAX_EXPORT_CARDS) {
            Response::error('Data terlalu banyak untuk export kartu (maks 2.000). Persempit filter terlebih dahulu.', 413, 'ERR_EXPORT_TOO_LARGE');
        }

        $cards = [];
        $no = 1;
        foreach ($rows as $r) {
            $fmt = self::formatExportValues($r);
            $status = trim((string)($r['status_kondisi'] ?? ''));

            $dash = static fn($v): string => ($v === null || trim((string)$v) === '') ? '-' : trim((string)$v);

            $suhu = isset($r['suhu']) && $r['suhu'] !== null ? (string)(float)$r['suhu'] : '';
            $nadi = isset($r['nadi']) && $r['nadi'] !== null ? (string)(int)$r['nadi'] : '';
            $spo2 = isset($r['spo2']) && $r['spo2'] !== null ? (string)(int)$r['spo2'] : '';

            $cards[] = [
                'title' => $no++ . '. ' . ($r['nama_pekerja'] ?? ''),
                'status' => strtoupper($status),
                'fields' => [
                    ['Tanggal Lahir', $fmt['tanggal_lahir']],
                    ['Umur', isset($r['umur']) && $r['umur'] !== null ? $r['umur'] . ' tahun' : '-'],
                    ['Asal', $dash($r['asal_nama'] ?? null)],
                    ['Vendor', $dash($r['vendor_nama'] ?? null)],
                    ['Tipe Karyawan', $dash($r['karyawan_tipe'] ?? null)],
                    ['Area Kerja', $dash($r['area_kerja'] ?? null)],
                    ['Nama Pekerjaan', $dash($r['nama_pekerjaan'] ?? null)],
                    ['Tekanan Darah', $dash($r['tekanan_darah'] ?? null)],
                    ['Suhu (℃)', $dash($suhu)],
                    ['Nadi (x/menit)', $dash($nadi)],
                    ['SpO2 (%)', $dash($spo2)],
                    ['Romberg Test', $dash($fmt['romberg'])],
                    ['Penyakit Sekarang', $dash($r['penyakit_sekarang'] ?? null)],
                    ['Riwayat Penyakit', $dash($r['riwayat_penyakit'] ?? null)],
                    ['Petugas Medis', $dash($r['petugas_medis'] ?? null)],
                    ['Status Dilengkapi', $dash($fmt['status_dilengkapi'])],
                    ['Tanggal Diperiksa', $dash($fmt['tanggal'])],
                ],
            ];
        }

        $binary = SimpleXlsx::createCardsXlsxBinary($cards, 'Kartu Kesehatan');

        if ($binary === '') {
            Response::error('Gagal membuat file export.', 500, 'ERR_EXPORT');
        }

        // Nama file: Kartu_Kesehatan_Pekerja_[YYYY-MM-DD_HHMM].xlsx (tanggal & jam export).
        $exportStamp = (new \DateTime('now', new \DateTimeZone(Constants::APP_TIMEZONE)))->format('Y-m-d_Hi');
        $filename = 'Kartu_Kesehatan_Pekerja_' . $exportStamp . '.xlsx';

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header("Content-Disposition: attachment; filename=\"{$filename}\"");
        header('Content-Length: ' . strlen($binary));
        echo $binary;
        exit;
    }
}
