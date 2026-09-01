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
            $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS DATE) >= ?";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $sql .= " AND CAST(COALESCE(h.submitted_at, p.submitted_at) AS DATE) <= ?";
            $params[] = $tanggalSampai;
        }

        $sql .= " ORDER BY COALESCE(h.submitted_at, p.submitted_at) DESC, p.pekerja_id DESC";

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
                'romberg_test' => isset($r['romberg_test']) && $r['romberg_test'] !== null ? (bool)$r['romberg_test'] : null,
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
        $paramsDateP = [];
        if ($tanggalDari) {
            $whereDateP .= " AND CAST(submitted_at AS DATE) >= ?";
            $paramsDateP[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $whereDateP .= " AND CAST(submitted_at AS DATE) <= ?";
            $paramsDateP[] = $tanggalSampai;
        }

        $pdo = Database::getConnection();

        // Total pekerja
        $stmtTotal = $pdo->prepare("SELECT COUNT(pekerja_id) FROM ftw_pekerja WHERE {$whereDateP}");
        $stmtTotal->execute($paramsDateP);
        $totalPekerja = (int)$stmtTotal->fetchColumn();

        // Fit, Unfit, Monitor
        $getStatusCount = function(string $statusVal) use ($pdo, $tanggalDari, $tanggalSampai): int {
            $sql = "
                SELECT COUNT(p.pekerja_id) 
                FROM ftw_pekerja p
                JOIN ftw_kesehatan h ON p.pekerja_id = h.pekerja_id
                WHERE h.status_kondisi = ?
            ";
            $params = [$statusVal];
            if ($tanggalDari) {
                $sql .= " AND CAST(p.submitted_at AS DATE) >= ?";
                $params[] = $tanggalDari;
            }
            if ($tanggalSampai) {
                $sql .= " AND CAST(p.submitted_at AS DATE) <= ?";
                $params[] = $tanggalSampai;
            }
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            return (int)$stmt->fetchColumn();
        };

        $fit = $getStatusCount('Fit');
        $unfit = $getStatusCount('Unfit');
        $monitor = $getStatusCount('Monitor');
        $belumDiperiksa = max(0, $totalPekerja - ($fit + $unfit + $monitor));

        Response::json([
            'total_pekerja' => $totalPekerja,
            'fit' => $fit,
            'unfit' => $unfit,
            'monitor' => $monitor,
            'belum_diperiksa' => $belumDiperiksa
        ]);
    }
}
