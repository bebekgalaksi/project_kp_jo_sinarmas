<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class PekerjaController {
    private static function formatPekerja(array $row): array {
        return [
            'pekerja_id' => (int)$row['pekerja_id'],
            'nama_pekerja' => $row['nama_pekerja'],
            'umur' => isset($row['umur']) && $row['umur'] !== null ? (int)$row['umur'] : null,
            'asal_id' => isset($row['asal_id']) && $row['asal_id'] !== null ? (int)$row['asal_id'] : null,
            'asal_nama' => $row['asal_nama'] ?? null,
            'nama_asal' => $row['asal_nama'] ?? null,
            'karyawan_id' => isset($row['karyawan_id']) && $row['karyawan_id'] !== null ? (int)$row['karyawan_id'] : null,
            'karyawan_tipe' => $row['karyawan_tipe'] ?? null,
            'tipe_karyawan' => $row['karyawan_tipe'] ?? null,
            'vendor_id' => isset($row['vendor_id']) && $row['vendor_id'] !== null ? (int)$row['vendor_id'] : null,
            'vendor_nama' => $row['vendor_nama'] ?? null,
            'nama_vendor' => $row['vendor_nama'] ?? null,
            'nama_pekerjaan' => $row['nama_pekerjaan'] ?? null,
            'pekerjaan_id' => isset($row['pekerjaan_id']) && $row['pekerjaan_id'] !== null ? (int)$row['pekerjaan_id'] : null,
            'jenis_pekerjaan' => $row['jenis_pekerjaan'] ?? null,
            'deskripsi_pekerjaan' => $row['deskripsi_pekerjaan'] ?? null,
            'area_kerja' => $row['area_kerja'] ?? null,
            'nama_safety' => $row['nama_safety'] ?? null,
            'submitted_at' => $row['submitted_at'] ?? null,
            'status_upload' => $row['status_upload'] ?? null,
            'total_kesehatan' => isset($row['total_kesehatan']) ? (int)$row['total_kesehatan'] : 0,
            'latest_status_kondisi' => $row['latest_status_kondisi'] ?? null,
            'latest_kesehatan_at' => $row['latest_kesehatan_at'] ?? null
        ];
    }

    public static function listPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $areaKerja = $request->getQuery('area_kerja');
        $statusUpload = $request->getQuery('status_upload');
        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');

        $where = ["1=1"];
        $params = [];

        if ($areaKerja) {
            $where[] = "p.area_kerja LIKE ?";
            $params[] = "%{$areaKerja}%";
        }
        if ($statusUpload) {
            $where[] = "p.status_upload = ?";
            $params[] = $statusUpload;
        }
        if ($tanggalDari) {
            $where[] = "CAST(p.submitted_at AS DATE) >= ?";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            $where[] = "CAST(p.submitted_at AS DATE) <= ?";
            $params[] = $tanggalSampai;
        }

        $whereSql = implode(" AND ", $where);
        $pdo = Database::getConnection();
        $sql = "
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan,
                   (SELECT COUNT(*) FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id) AS total_kesehatan,
                   (SELECT TOP 1 h.status_kondisi FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id ORDER BY h.submitted_at DESC, h.kesehatan_id DESC) AS latest_status_kondisi,
                   (SELECT TOP 1 h.submitted_at FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id ORDER BY h.submitted_at DESC, h.kesehatan_id DESC) AS latest_kesehatan_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            WHERE {$whereSql}
            ORDER BY p.submitted_at DESC
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $data = array_map([self::class, 'formatPekerja'], $rows);
        Response::json($data);
    }

    public static function getPekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $sql = "
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan,
                   (SELECT COUNT(*) FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id) AS total_kesehatan,
                   (SELECT TOP 1 h.status_kondisi FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id ORDER BY h.submitted_at DESC, h.kesehatan_id DESC) AS latest_status_kondisi,
                   (SELECT TOP 1 h.submitted_at FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id ORDER BY h.submitted_at DESC, h.kesehatan_id DESC) AS latest_kesehatan_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            WHERE p.pekerja_id = ?
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$pekerjaId]);
        $row = $stmt->fetch();

        if (!$row) {
            Response::notFound("Pekerja");
        }

        Response::json(self::formatPekerja($row));
    }

    public static function createPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $body = $request->getBody();
        $namaPekerja = trim($body['nama_pekerja'] ?? '');
        if (!$namaPekerja) {
            Response::validation("Nama pekerja wajib diisi.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            INSERT INTO ftw_pekerja (
                nama_pekerja, umur, asal_id, karyawan_id, vendor_id,
                nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja,
                nama_safety, submitted_at, status_upload
            )
            OUTPUT INSERTED.*
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, SYSDATETIMEOFFSET(), ?)
        ");
        $stmt->execute([
            $namaPekerja,
            isset($body['umur']) && $body['umur'] !== '' ? (int)$body['umur'] : null,
            isset($body['asal_id']) && $body['asal_id'] !== '' ? (int)$body['asal_id'] : null,
            isset($body['karyawan_id']) && $body['karyawan_id'] !== '' ? (int)$body['karyawan_id'] : null,
            isset($body['vendor_id']) && $body['vendor_id'] !== '' ? (int)$body['vendor_id'] : null,
            $body['nama_pekerjaan'] ?? null,
            isset($body['pekerjaan_id']) && $body['pekerjaan_id'] !== '' ? (int)$body['pekerjaan_id'] : null,
            $body['deskripsi_pekerjaan'] ?? null,
            $body['area_kerja'] ?? null,
            $body['nama_safety'] ?? $user['nama_lengkap'],
            $body['status_upload'] ?? 'Manual'
        ]);
        $row = $stmt->fetch();

        Response::json(self::formatPekerja($row), 201);
    }

    public static function updatePekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ftw_pekerja WHERE pekerja_id = ?");
        $stmt->execute([$pekerjaId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Pekerja");
        }

        $body = $request->getBody();
        $fields = [
            'nama_pekerja', 'umur', 'asal_id', 'karyawan_id', 'vendor_id',
            'nama_pekerjaan', 'pekerjaan_id', 'deskripsi_pekerjaan', 'area_kerja',
            'nama_safety', 'status_upload'
        ];

        $updates = [];
        $params = [];
        foreach ($fields as $f) {
            if (array_key_exists($f, $body)) {
                $updates[] = "{$f} = ?";
                $params[] = $body[$f];
            }
        }

        if (!empty($updates)) {
            $params[] = $pekerjaId;
            $updateSql = implode(", ", $updates);
            $pdo->prepare("UPDATE ftw_pekerja SET {$updateSql} WHERE pekerja_id = ?")->execute($params);
        }

        $stmt = $pdo->prepare("SELECT * FROM ftw_pekerja WHERE pekerja_id = ?");
        $stmt->execute([$pekerjaId]);
        $row = $stmt->fetch();

        Response::json(self::formatPekerja($row));
    }

    public static function deletePekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT pekerja_id FROM ftw_pekerja WHERE pekerja_id = ?");
        $stmt->execute([$pekerjaId]);
        if (!$stmt->fetch()) {
            Response::notFound("Pekerja");
        }

        // Delete health records first
        $pdo->prepare("DELETE FROM ftw_kesehatan WHERE pekerja_id = ?")->execute([$pekerjaId]);
        $pdo->prepare("DELETE FROM ftw_pekerja WHERE pekerja_id = ?")->execute([$pekerjaId]);

        Response::json(["success" => true, "message" => "Pekerja berhasil dihapus."], 200);
    }
}
