<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class RekapController {
    public static function listRekap(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $areaKerja = $request->getQuery('area_kerja');
        $statusKondisi = $request->getQuery('status_kondisi');
        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');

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
            $sql .= " AND h.status_kondisi = ?";
            $params[] = $statusKondisi;
        }
        if ($tanggalDari) {
            $dtDari = trim($tanggalDari);
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dtDari)) {
                $sql .= " AND COALESCE(h.submitted_at, p.submitted_at) >= ?";
                $params[] = "{$dtDari} 00:00:00";
            } else {
                $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS DATE) >= ?";
                $params[] = $dtDari;
            }
        }
        if ($tanggalSampai) {
            $dtSampai = trim($tanggalSampai);
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dtSampai)) {
                $sql .= " AND COALESCE(h.submitted_at, p.submitted_at) <= ?";
                $params[] = "{$dtSampai} 23:59:59.999";
            } else {
                $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS DATE) <= ?";
                $params[] = $dtSampai;
            }
        }

        $sql .= " ORDER BY COALESCE(h.submitted_at, p.submitted_at) DESC, p.pekerja_id DESC";

        $page = (int)$request->getQuery('page', 0);
        $size = (int)$request->getQuery('size', 0);
        if ($size > 0) {
            $skip = max(0, ($page > 0 ? $page - 1 : 0) * $size);
            $sql .= " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";
            $params[] = $skip;
            $params[] = $size;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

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

        Response::json($data);
    }

    public static function rekapSummary(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrEhfs($user);

        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');

        $whereDateP = "1=1";
        $params = [];
        if ($tanggalDari) {
            $whereDateP .= " AND CAST(p.submitted_at AS DATE) >= ?";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $whereDateP .= " AND CAST(p.submitted_at AS DATE) <= ?";
            $params[] = $tanggalSampai;
        }

        $pdo = Database::getConnection();

        // Single optimized aggregation query using CTE to get latest health status per worker
        $sql = "
            WITH LatestKesehatan AS (
                SELECT 
                    pekerja_id, 
                    status_kondisi,
                    ROW_NUMBER() OVER (PARTITION BY pekerja_id ORDER BY submitted_at DESC, kesehatan_id DESC) AS rn
                FROM ftw_kesehatan
            )
            SELECT 
                COUNT(p.pekerja_id) AS total_pekerja,
                COUNT(CASE WHEN UPPER(lk.status_kondisi) = 'FIT' THEN 1 END) AS fit,
                COUNT(CASE WHEN UPPER(lk.status_kondisi) = 'UNFIT' THEN 1 END) AS unfit,
                COUNT(CASE WHEN UPPER(lk.status_kondisi) = 'MONITOR' THEN 1 END) AS monitor,
                COUNT(CASE WHEN lk.status_kondisi IS NULL THEN 1 END) AS belum_diperiksa
            FROM ftw_pekerja p
            LEFT JOIN LatestKesehatan lk ON p.pekerja_id = lk.pekerja_id AND lk.rn = 1
            WHERE {$whereDateP}
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $row = $stmt->fetch();

        $totalPekerja = (int)($row['total_pekerja'] ?? 0);
        $fit = (int)($row['fit'] ?? 0);
        $unfit = (int)($row['unfit'] ?? 0);
        $monitor = (int)($row['monitor'] ?? 0);
        $belumDiperiksa = (int)($row['belum_diperiksa'] ?? 0);

        Response::json([
            'total_pekerja' => $totalPekerja,
            'fit' => $fit,
            'unfit' => $unfit,
            'monitor' => $monitor,
            'belum_diperiksa' => $belumDiperiksa
        ]);
    }
}
