<?php

namespace App\Modules\Inspeksi;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class MaintenanceController {
    public static function parseStatus(string $val): string {
        $v = strtolower(trim($val));
        if (in_array($v, ['selesai', 'sudah diperbaiki', 'sudah_diperbaiki', 'sudah'])) {
            return 'Sudah diperbaiki';
        }
        return 'Belum diperbaiki';
    }

    public static function formatMaintenance(array $row): array {
        return [
            'maintenance_id' => (int)$row['maintenance_id'],
            'inspeksi_id' => isset($row['inspeksi_id']) ? (int)$row['inspeksi_id'] : null,
            'user_id' => isset($row['user_id']) ? (int)$row['user_id'] : null,
            'tanggal_perbaikan' => $row['tanggal_perbaikan'] ?? null,
            'waktu_perbaikan' => $row['waktu_perbaikan'] ?? null,
            'status_maintenance' => $row['status_maintenance'] ?? 'Belum diperbaiki',
            'tindakan_perbaikan' => $row['tindakan_perbaikan'] ?? null,
            'nama_petugas' => $row['nama_petugas'] ?? null,
            'hasil_gambar' => $row['hasil_gambar'] ?? null
        ];
    }

    public static function listMaintenance(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $skip = max(0, (int)$request->getQuery('skip', 0));
        $limit = max(1, min(100, (int)$request->getQuery('limit', 50)));

        $pdo = Database::getConnection();
        $sql = "
            SELECT * FROM ins_maintenance
            ORDER BY maintenance_id DESC
            OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->bindValue(1, $skip, PDO::PARAM_INT);
        $stmt->bindValue(2, $limit, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        $data = array_map([self::class, 'formatMaintenance'], $rows);
        Response::json(['data' => $data]);
    }

    public static function getMaintenance(Request $request, int $maintenanceId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::notFound("Maintenance dengan ID {$maintenanceId}");
        }
        Response::json(self::formatMaintenance($row));
    }

    public static function createMaintenance(Request $request, ?int $routeInspeksiId = null): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $body = $request->getBody();
        $inspeksiId = $routeInspeksiId ?: (int)($body['inspeksi_id'] ?? 0);

        if (!$inspeksiId) {
            Response::validation("ID Inspeksi wajib disertakan untuk membuat maintenance.");
        }

        $pdo = Database::getConnection();
        $stmtCheck = $pdo->prepare("SELECT inspeksi_id FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmtCheck->execute([$inspeksiId]);
        if (!$stmtCheck->fetch()) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        $userId = !empty($body['user_id']) ? (int)$body['user_id'] : (int)$user['user_id'];
        $statusMaintenance = self::parseStatus($body['status_maintenance'] ?? 'Belum diperbaiki');
        $tindakanPerbaikan = $body['tindakan_perbaikan'] ?? 'Perbaikan rutin';
        $namaPetugas = $body['nama_petugas'] ?? ($user['nama_lengkap'] ?? '');
        $tanggalPerbaikan = $body['tanggal_perbaikan'] ?? null;
        $waktuPerbaikan = $body['waktu_perbaikan'] ?? null;

        $stmtInsert = $pdo->prepare("
            INSERT INTO ins_maintenance (
                inspeksi_id, user_id, tanggal_perbaikan, waktu_perbaikan, status_maintenance, 
                tindakan_perbaikan, nama_petugas
            )
            OUTPUT INSERTED.*
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmtInsert->execute([$inspeksiId, $userId, $tanggalPerbaikan, $waktuPerbaikan, $statusMaintenance, $tindakanPerbaikan, $namaPetugas]);
        $row = $stmtInsert->fetch();

        Response::json(self::formatMaintenance($row), 201);
    }

    public static function updateMaintenance(Request $request, int $maintenanceId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Maintenance dengan ID {$maintenanceId}");
        }

        $body = $request->getBody();
        $fields = ['tanggal_perbaikan', 'waktu_perbaikan', 'status_maintenance', 'tindakan_perbaikan', 'nama_petugas', 'hasil_gambar'];

        $updates = [];
        $params = [];
        foreach ($fields as $f) {
            if (array_key_exists($f, $body)) {
                $val = $body[$f];
                if ($f === 'status_maintenance' && $val !== null) {
                    $val = self::parseStatus($val);
                }
                $updates[] = "{$f} = ?";
                $params[] = $val;
            }
        }

        if (!empty($updates)) {
            $params[] = $maintenanceId;
            $updateSql = implode(", ", $updates);
            $pdo->prepare("UPDATE ins_maintenance SET {$updateSql} WHERE maintenance_id = ?")->execute($params);
        }

        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $row = $stmt->fetch();

        Response::json(self::formatMaintenance($row));
    }

    public static function patchStatus(Request $request, int $maintenanceId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Maintenance dengan ID {$maintenanceId}");
        }

        $body = $request->getBody();
        $status = self::parseStatus($body['status_maintenance'] ?? 'Belum diperbaiki');

        $stmtUpdate = $pdo->prepare("UPDATE ins_maintenance SET status_maintenance = ? WHERE maintenance_id = ?");
        $stmtUpdate->execute([$status, $maintenanceId]);

        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $row = $stmt->fetch();

        Response::json(self::formatMaintenance($row));
    }

    public static function uploadGambar(Request $request, int $maintenanceId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Maintenance dengan ID {$maintenanceId}");
        }

        $file = $request->getFile('file') ?? ($request->getFile('bukti_gambar') ?? null);
        if (!$file || empty($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            Response::validation("File gambar tidak valid.");
        }

        $uploadDir = __DIR__ . '/../../../inspeksi_temuan';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }

        $filename = InspeksiController::secureFilename($file['name']);
        move_uploaded_file($file['tmp_name'], $uploadDir . '/' . $filename);

        $stmtUpdate = $pdo->prepare("UPDATE ins_maintenance SET hasil_gambar = ? WHERE maintenance_id = ?");
        $stmtUpdate->execute([$filename, $maintenanceId]);

        $stmt = $pdo->prepare("SELECT * FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        $row = $stmt->fetch();

        Response::json(self::formatMaintenance($row));
    }

    public static function deleteMaintenance(Request $request, int $maintenanceId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT maintenance_id FROM ins_maintenance WHERE maintenance_id = ?");
        $stmt->execute([$maintenanceId]);
        if (!$stmt->fetch()) {
            Response::notFound("Maintenance dengan ID {$maintenanceId}");
        }

        $pdo->prepare("DELETE FROM ins_maintenance WHERE maintenance_id = ?")->execute([$maintenanceId]);
        Response::json(["success" => true, "message" => "Maintenance dengan ID {$maintenanceId} berhasil dihapus."]);
    }
}
