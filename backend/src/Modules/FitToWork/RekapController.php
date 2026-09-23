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
    public static function listRekap(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $areaKerja = $request->getQuery('area_kerja');
        $statusKondisi = $request->getQuery('status_kondisi');
        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');
        $search = $request->getQuery('search');
        $asalNama = $request->getQuery('asal_nama');
        $vendorNama = $request->getQuery('vendor_nama');
        $karyawanTipe = $request->getQuery('karyawan_tipe');

        $sql = "
            SELECT 
                p.pekerja_id, p.nama_pekerja, p.area_kerja, p.nama_pekerjaan, p.submitted_at,
                a.nama_asal AS asal_nama,
                v.nama_vendor AS vendor_nama,
                k.tipe_karyawan AS karyawan_tipe,
                h.kesehatan_id, h.status_kondisi, h.tekanan_darah, h.suhu, h.nadi, h.spo2, h.romberg_test,
                h.penyakit_sekarang, h.riwayat_penyakit, h.petugas_medis, h.status_dilengkapi,
                h.submitted_at AS kesehatan_submitted_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_kesehatan h ON p.pekerja_id = h.pekerja_id
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            WHERE 1=1
        ";

        $params = [];
        if ($areaKerja) {
            $sql .= " AND p.area_kerja LIKE ?";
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
            // SARGable: COALESCE + CAST membuat index tidak terpakai.
            // Bandingkan tiap kolom secara langsung dengan range tanggal.
            $sql .= " AND (h.submitted_at >= CAST(? AS date) OR (h.submitted_at IS NULL AND p.submitted_at >= CAST(? AS date)))";
            $params[] = $tanggalDari;
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $sql .= " AND (h.submitted_at < DATEADD(day, 1, CAST(? AS date)) OR (h.submitted_at IS NULL AND p.submitted_at < DATEADD(day, 1, CAST(? AS date))))";
            $params[] = $tanggalSampai;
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
            $fromPos = strpos($sql, 'FROM ftw_pekerja p');
            $orderPos = strpos($sql, ' ORDER BY ');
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
                'area_kerja' => $r['area_kerja'] ?? null,
                'nama_pekerjaan' => $r['nama_pekerjaan'] ?? null,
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

        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');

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

    public static function exportRekap(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $statusKondisi = $request->getQuery('status_kondisi');
        $asalNama = $request->getQuery('asal_nama');
        $vendorNama = $request->getQuery('vendor_nama');
        $karyawanTipe = $request->getQuery('karyawan_tipe');
        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');
        $search = $request->getQuery('search');

        $sql = "
            SELECT
                p.nama_pekerja, p.area_kerja, p.nama_pekerjaan,
                a.nama_asal AS asal_nama,
                v.nama_vendor AS vendor_nama,
                k.tipe_karyawan AS karyawan_tipe,
                h.status_kondisi, h.tekanan_darah, h.suhu, h.nadi, h.spo2, h.romberg_test,
                h.penyakit_sekarang, h.riwayat_penyakit, h.petugas_medis, h.status_dilengkapi,
                h.submitted_at AS kesehatan_submitted_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_kesehatan h ON p.pekerja_id = h.pekerja_id
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            WHERE 1=1
        ";

        $params = [];
        if ($statusKondisi) {
            // SARGable: UPPER(h.status_kondisi) = UPPER(?) mematikan penggunaan
            // index IX_ftw_kesehatan_status_kondisi. Kolom menyimpan nilai
            // HURUF BESAR (FIT/UNFIT/MONITOR), jadi cukup normalkan input.
            $normalized = strtoupper(trim($statusKondisi));
            $sql .= " AND h.status_kondisi = ?";
            $params[] = $normalized;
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
        // Filter tanggal mengikuti listRekap: pakai tanggal pemeriksaan bila ada,
        // jika belum diperiksa pakai tanggal input pekerja.
        if ($tanggalDari) {
            $sql .= " AND (h.submitted_at >= CAST(? AS date) OR (h.submitted_at IS NULL AND p.submitted_at >= CAST(? AS date)))";
            $params[] = $tanggalDari;
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $sql .= " AND (h.submitted_at < DATEADD(day, 1, CAST(? AS date)) OR (h.submitted_at IS NULL AND p.submitted_at < DATEADD(day, 1, CAST(? AS date))))";
            $params[] = $tanggalSampai;
            $params[] = $tanggalSampai;
        }
        if ($search) {
            $sql .= " AND p.nama_pekerja LIKE ?";
            $params[] = "%{$search}%";
        }

        $sql .= " ORDER BY COALESCE(h.submitted_at, p.submitted_at) DESC, p.pekerja_id DESC";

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
            'Area Kerja',
            'Nama Pekerjaan',
            'Asal',
            'Vendor',
            'Tipe Karyawan',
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
            $tanggal = $r['kesehatan_submitted_at']
                ? date('d/m/Y H:i', strtotime($r['kesehatan_submitted_at']))
                : 'Belum Diperiksa';
            $suhu = isset($r['suhu']) && $r['suhu'] !== null ? (float)$r['suhu'] : '';
            $nadi = isset($r['nadi']) && $r['nadi'] !== null ? (int)$r['nadi'] : '';
            $spo2 = isset($r['spo2']) && $r['spo2'] !== null ? (int)$r['spo2'] : '';
            $romberg = $r['romberg_test'] !== null && $r['romberg_test'] !== ''
                ? (is_numeric($r['romberg_test']) ? ($r['romberg_test'] ? 'Positif' : 'Negatif') : $r['romberg_test'])
                : '';
            $statusDilengkapi = $r['status_dilengkapi'] ? 'Ya' : 'Tidak';

            $dataRows[] = [
                $no++,
                $r['nama_pekerja'],
                $r['area_kerja'] ?? '',
                $r['nama_pekerjaan'] ?? '',
                $r['asal_nama'] ?? '',
                $r['vendor_nama'] ?? '',
                $r['karyawan_tipe'] ?? '',
                $r['status_kondisi'] ?? '',
                $r['tekanan_darah'] ?? '',
                $suhu,
                $nadi,
                $spo2,
                $romberg,
                $r['penyakit_sekarang'] ?? '',
                $r['riwayat_penyakit'] ?? '',
                $r['petugas_medis'] ?? '',
                $statusDilengkapi,
                $tanggal,
            ];
        }

        $tempFile = tempnam(sys_get_temp_dir(), 'ftw_export_') . '.xlsx';
        $exportColWidths = [
            1 => 6,    // No
            2 => 24,   // Nama Pekerja
            3 => 18,   // Area Kerja
            4 => 24,   // Nama Pekerjaan
            5 => 18,   // Asal
            6 => 24,   // Vendor
            7 => 18,   // Tipe Karyawan
            8 => 14,   // Status Kondisi
            9 => 14,   // Tekanan Darah
            10 => 12,  // Suhu
            11 => 16,  // Nadi
            12 => 12,  // SpO2
            13 => 14,  // Romberg Test
            14 => 30,  // Penyakit Sekarang
            15 => 30,  // Riwayat Penyakit
            16 => 20,  // Petugas Medis
            17 => 16,  // Status Dilengkapi
            18 => 18,  // Tanggal Diperiksa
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
}
