<?php

namespace App\Modules\Inspeksi;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class LokasiController {
    private static function formatLokasi(array $row): array {
        return [
            'lokasi_id' => (int)$row['lokasi_id'],
            'nama_lokasi' => $row['nama_lokasi'],
            'id_lokasi' => $row['id_lokasi'] ?? '0'
        ];
    }

    public static function listLokasi(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT * FROM ins_lokasi ORDER BY lokasi_id ASC");
        $rows = $stmt->fetchAll();
        Response::json(array_map([self::class, 'formatLokasi'], $rows));
    }

    public static function getLokasi(Request $request, int $lokasiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_lokasi WHERE lokasi_id = ?");
        $stmt->execute([$lokasiId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::notFound("Lokasi");
        }
        Response::json(self::formatLokasi($row));
    }

    public static function createLokasi(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsSupervisor($user);

        $body = $request->getBody();
        $namaLokasi = trim($body['nama_lokasi'] ?? '');
        if (!$namaLokasi) {
            Response::validation("Nama lokasi wajib diisi.");
        }

        $idLokasi = $body['id_lokasi'] ?? '0';

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            INSERT INTO ins_lokasi (nama_lokasi, id_lokasi)
            OUTPUT INSERTED.*
            VALUES (?, ?)
        ");
        $stmt->execute([$namaLokasi, $idLokasi]);
        $row = $stmt->fetch();

        Response::json(self::formatLokasi($row), 201);
    }

    public static function updateLokasi(Request $request, int $lokasiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsSupervisor($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_lokasi WHERE lokasi_id = ?");
        $stmt->execute([$lokasiId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Lokasi");
        }

        $body = $request->getBody();
        $namaLokasi = isset($body['nama_lokasi']) ? trim($body['nama_lokasi']) : $existing['nama_lokasi'];
        $idLokasi = array_key_exists('id_lokasi', $body) ? $body['id_lokasi'] : $existing['id_lokasi'];

        $stmtUpdate = $pdo->prepare("
            UPDATE ins_lokasi
            SET nama_lokasi = ?, id_lokasi = ?
            WHERE lokasi_id = ?
        ");
        $stmtUpdate->execute([$namaLokasi, $idLokasi, $lokasiId]);

        $stmt = $pdo->prepare("SELECT * FROM ins_lokasi WHERE lokasi_id = ?");
        $stmt->execute([$lokasiId]);
        $row = $stmt->fetch();

        Response::json(self::formatLokasi($row));
    }

    public static function deleteLokasi(Request $request, int $lokasiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsSupervisor($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT lokasi_id FROM ins_lokasi WHERE lokasi_id = ?");
        $stmt->execute([$lokasiId]);
        if (!$stmt->fetch()) {
            Response::notFound("Lokasi");
        }

        $pdo->prepare("DELETE FROM ins_lokasi WHERE lokasi_id = ?")->execute([$lokasiId]);
        Response::json(["status" => "success", "message" => "Lokasi dengan ID {$lokasiId} berhasil dihapus."]);
    }
}
