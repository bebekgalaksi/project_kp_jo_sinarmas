<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Constants;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class KesehatanController {
    private static function formatKesehatan(array $row): array {
        return [
            'kesehatan_id' => (int)$row['kesehatan_id'],
            'pekerja_id' => (int)$row['pekerja_id'],
            'status_kondisi' => $row['status_kondisi'] ?? null,
            'tekanan_darah' => $row['tekanan_darah'] ?? null,
            'suhu' => isset($row['suhu']) && $row['suhu'] !== null ? (float)$row['suhu'] : null,
            'nadi' => isset($row['nadi']) && $row['nadi'] !== null ? (int)$row['nadi'] : null,
            'spo2' => isset($row['spo2']) && $row['spo2'] !== null ? (int)$row['spo2'] : null,
            'romberg_test' => $row['romberg_test'] ?? null,
            'penyakit_sekarang' => $row['penyakit_sekarang'] ?? null,
            'riwayat_penyakit' => $row['riwayat_penyakit'] ?? null,
            'petugas_medis' => $row['petugas_medis'] ?? null,
            'submitted_at' => $row['submitted_at'] ?? null,
            'status_dilengkapi' => isset($row['status_dilengkapi']) ? (bool)$row['status_dilengkapi'] : false
        ];
    }

    public static function listKesehatan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();

        $pageParam = $request->getQuery('page');
        $sizeParam = $request->getQuery('size');
        $paginationRequested = ($pageParam !== null || $sizeParam !== null);

        if ($paginationRequested) {
            $page = max(1, (int)($pageParam ?? 1));
            $size = max(1, min(100, (int)($sizeParam ?? 20)));
            $skip = ($page - 1) * $size;

            $countStmt = $pdo->query("SELECT COUNT(*) FROM ftw_kesehatan");
            $total = (int)$countStmt->fetchColumn();

            $sql = "
                SELECT * FROM ftw_kesehatan
                ORDER BY kesehatan_id DESC
                OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
            ";
            $stmt = $pdo->prepare($sql);
            $stmt->bindValue(1, $skip, PDO::PARAM_INT);
            $stmt->bindValue(2, $size, PDO::PARAM_INT);
            $stmt->execute();
            $rows = $stmt->fetchAll();

            Response::json([
                'data' => array_map([self::class, 'formatKesehatan'], $rows),
                'total' => $total,
                'page' => $page,
                'size' => $size
            ]);
        }

        // Legacy path: no pagination params -> plain array, capped at 50 rows.
        $stmt = $pdo->query("SELECT TOP " . Constants::LEGACY_LIST_LIMIT . " * FROM ftw_kesehatan ORDER BY kesehatan_id DESC");
        $rows = $stmt->fetchAll();
        Response::json(array_map([self::class, 'formatKesehatan'], $rows));
    }

    public static function getByPekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ftw_kesehatan WHERE pekerja_id = ? ORDER BY kesehatan_id DESC");
        $stmt->execute([$pekerjaId]);
        $rows = $stmt->fetchAll();
        Response::json(array_map([self::class, 'formatKesehatan'], $rows));
    }

    public static function getKesehatan(Request $request, int $kesehatanId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ftw_kesehatan WHERE kesehatan_id = ?");
        $stmt->execute([$kesehatanId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::notFound("Data kesehatan");
        }
        Response::json(self::formatKesehatan($row));
    }

    public static function createKesehatan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $body = $request->getBody();
        $pekerjaId = (int)($body['pekerja_id'] ?? 0);
        if (!$pekerjaId) {
            Response::validation("ID Pekerja wajib diisi.");
        }

        $petugasMedis = $body['petugas_medis'] ?? $user['nama_lengkap'];

        $romberg = $body['romberg_test'] ?? Constants::ROMBERG_NEGATIF;
        if (is_bool($romberg)) {
            $romberg = $romberg ? Constants::ROMBERG_NEGATIF : Constants::ROMBERG_POSITIF;
        }

        $statusDilengkapi = 1;
        if (array_key_exists('status_dilengkapi', $body)) {
            $statusDilengkapi = ($body['status_dilengkapi'] === true || $body['status_dilengkapi'] === 1 || $body['status_dilengkapi'] === '1' || $body['status_dilengkapi'] === 'Lengkap') ? 1 : 0;
        }

        $submittedAt = null;
        if (!empty($body['submitted_at'])) {
            try {
                // submitted_at dikirim frontend sebagai waktu lokal (WIB) tanpa offset.
                // Interpretasikan langsung sebagai Asia/Jakarta — jangan parse sebagai
                // UTC dulu (default timezone server) lalu dikonversi, karena itu akan
                // menggeser waktu +7 jam.
                $dt = new \DateTime($body['submitted_at'], new \DateTimeZone(Constants::APP_TIMEZONE));
                $submittedAt = $dt->format('Y-m-d H:i:s.u P');
            } catch (\Exception $e) {
                $submittedAt = null;
            }
        }

        $pdo = Database::getConnection();
        if ($submittedAt !== null) {
            $sql = "
                INSERT INTO ftw_kesehatan (
                    pekerja_id, status_kondisi, tekanan_darah, suhu, nadi, spo2,
                    romberg_test, penyakit_sekarang, riwayat_penyakit, petugas_medis,
                    submitted_at, status_dilengkapi
                )
                OUTPUT INSERTED.*
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ";
            $params = [
                $pekerjaId,
                $body['status_kondisi'] ?? Constants::STATUS_FIT,
                $body['tekanan_darah'] ?? null,
                isset($body['suhu']) && $body['suhu'] !== '' ? (float)$body['suhu'] : null,
                isset($body['nadi']) && $body['nadi'] !== '' ? (int)$body['nadi'] : null,
                isset($body['spo2']) && $body['spo2'] !== '' ? (int)$body['spo2'] : null,
                (string)$romberg,
                $body['penyakit_sekarang'] ?? null,
                $body['riwayat_penyakit'] ?? null,
                $petugasMedis,
                $submittedAt,
                $statusDilengkapi
            ];
        } else {
            $sql = "
                INSERT INTO ftw_kesehatan (
                    pekerja_id, status_kondisi, tekanan_darah, suhu, nadi, spo2,
                    romberg_test, penyakit_sekarang, riwayat_penyakit, petugas_medis,
                    submitted_at, status_dilengkapi
                )
                OUTPUT INSERTED.*
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, SWITCHOFFSET(SYSDATETIMEOFFSET(), ?), ?)
            ";
            $params = [
                $pekerjaId,
                $body['status_kondisi'] ?? Constants::STATUS_FIT,
                $body['tekanan_darah'] ?? null,
                isset($body['suhu']) && $body['suhu'] !== '' ? (float)$body['suhu'] : null,
                isset($body['nadi']) && $body['nadi'] !== '' ? (int)$body['nadi'] : null,
                isset($body['spo2']) && $body['spo2'] !== '' ? (int)$body['spo2'] : null,
                (string)$romberg,
                $body['penyakit_sekarang'] ?? null,
                $body['riwayat_penyakit'] ?? null,
                $petugasMedis,
                Constants::APP_UTC_OFFSET,
                $statusDilengkapi
            ];
        }

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $row = $stmt->fetch();

        // Update worker's status_upload to 'uploaded'
        $pdo->prepare("UPDATE ftw_pekerja SET status_upload = ? WHERE pekerja_id = ?")->execute([Constants::UPLOAD_UPLOADED, $pekerjaId]);

        Response::json(self::formatKesehatan($row), 201);
    }

    public static function updateKesehatan(Request $request, int $kesehatanId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ftw_kesehatan WHERE kesehatan_id = ?");
        $stmt->execute([$kesehatanId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Data kesehatan");
        }

        $body = $request->getBody();
        $fields = [
            'status_kondisi', 'tekanan_darah', 'suhu', 'nadi', 'spo2',
            'romberg_test', 'penyakit_sekarang', 'riwayat_penyakit',
            'petugas_medis', 'status_dilengkapi', 'submitted_at'
        ];

        $updates = [];
        $params = [];
        foreach ($fields as $f) {
            if (array_key_exists($f, $body)) {
                $val = $body[$f];
                if ($f === 'romberg_test' && is_bool($val)) {
                    $val = $val ? Constants::ROMBERG_NEGATIF : Constants::ROMBERG_POSITIF;
                }
                if ($f === 'status_dilengkapi') {
                    $val = ($val === true || $val === 1 || $val === '1' || $val === 'Lengkap') ? 1 : 0;
                }
                if ($f === 'submitted_at') {
                    if (!empty($val)) {
                        try {
                            // submitted_at dikirim frontend sebagai waktu lokal (WIB)
                            // tanpa offset. Interpretasikan langsung sebagai Asia/Jakarta.
                            $dt = new \DateTime($val, new \DateTimeZone(Constants::APP_TIMEZONE));
                            $val = $dt->format('Y-m-d H:i:s.u P');
                        } catch (\Exception $e) {
                            $val = $existing['submitted_at'];
                        }
                    } else {
                        $val = $existing['submitted_at'];
                    }
                }
                $updates[] = "{$f} = ?";
                $params[] = $val;
            }
        }

        if (!empty($updates)) {
            $params[] = $kesehatanId;
            $updateSql = implode(", ", $updates);
            $pdo->prepare("UPDATE ftw_kesehatan SET {$updateSql} WHERE kesehatan_id = ?")->execute($params);
        }

        $stmt = $pdo->prepare("SELECT * FROM ftw_kesehatan WHERE kesehatan_id = ?");
        $stmt->execute([$kesehatanId]);
        $row = $stmt->fetch();

        Response::json(self::formatKesehatan($row));
    }

    public static function deleteKesehatan(Request $request, int $kesehatanId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT kesehatan_id, pekerja_id FROM ftw_kesehatan WHERE kesehatan_id = ?");
        $stmt->execute([$kesehatanId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::notFound("Data kesehatan");
        }

        $pekerjaId = (int)$row['pekerja_id'];

        $pdo->prepare("DELETE FROM ftw_kesehatan WHERE kesehatan_id = ?")->execute([$kesehatanId]);

        // Check if worker still has any health records left
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM ftw_kesehatan WHERE pekerja_id = ?");
        $countStmt->execute([$pekerjaId]);
        $remaining = (int)$countStmt->fetchColumn();

        if ($remaining === 0) {
            $pdo->prepare("UPDATE ftw_pekerja SET status_upload = ? WHERE pekerja_id = ?")->execute([Constants::UPLOAD_PENDING, $pekerjaId]);
        }

        Response::json([
            "success" => true,
            "message" => "Data kesehatan berhasil dihapus.",
            "remaining_count" => $remaining
        ], 200);
    }
}
