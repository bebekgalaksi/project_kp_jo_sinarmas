<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

/**
 * CRUD untuk data master FTW: Nama Vendor (ftw_vendor) & Tipe Karyawan (ftw_karyawan).
 */
class MasterDataController {

    /* ───────────────────────── VENDOR ───────────────────────── */

    public static function listVendors(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("
            SELECT v.vendor_id, v.nama_vendor, COUNT(p.pekerja_id) AS used_count
            FROM ftw_vendor v
            LEFT JOIN ftw_pekerja p ON p.vendor_id = v.vendor_id
            GROUP BY v.vendor_id, v.nama_vendor
            ORDER BY v.nama_vendor ASC
        ");
        $data = array_map(function ($r) {
            return [
                'vendor_id' => (int)$r['vendor_id'],
                'nama_vendor' => $r['nama_vendor'],
                'used_count' => (int)$r['used_count']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    private static function vendorUsedCount(int $vendorId): ?int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM ftw_pekerja WHERE vendor_id = ?");
        $stmt->execute([$vendorId]);
        return (int)$stmt->fetchColumn();
    }

    public static function createVendor(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $body = $request->getBody();
        $nama = trim($body['nama_vendor'] ?? '');
        if (!$nama) {
            Response::validation("Nama vendor wajib diisi.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT vendor_id FROM ftw_vendor WHERE LOWER(nama_vendor) = LOWER(?)");
        $stmt->execute([$nama]);
        if ($stmt->fetch()) {
            Response::conflict("Nama vendor '{$nama}' sudah ada.");
        }

        $insert = $pdo->prepare("
            INSERT INTO ftw_vendor (nama_vendor)
            OUTPUT INSERTED.*
            VALUES (?)
        ");
        $insert->execute([$nama]);
        $row = $insert->fetch();

        Response::json([
            'vendor_id' => (int)$row['vendor_id'],
            'nama_vendor' => $row['nama_vendor'],
            'used_count' => 0
        ], 201);
    }

    public static function updateVendor(Request $request, int $vendorId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT vendor_id, nama_vendor FROM ftw_vendor WHERE vendor_id = ?");
        $stmt->execute([$vendorId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Vendor dengan ID {$vendorId}");
        }

        $body = $request->getBody();
        $nama = trim($body['nama_vendor'] ?? '');
        if ($nama === '') {
            Response::validation("Nama vendor wajib diisi.");
        }

        $dup = $pdo->prepare("SELECT vendor_id FROM ftw_vendor WHERE LOWER(nama_vendor) = LOWER(?) AND vendor_id != ?");
        $dup->execute([$nama, $vendorId]);
        if ($dup->fetch()) {
            Response::conflict("Nama vendor '{$nama}' sudah ada.");
        }

        $pdo->prepare("UPDATE ftw_vendor SET nama_vendor = ? WHERE vendor_id = ?")->execute([$nama, $vendorId]);

        Response::json([
            'vendor_id' => $vendorId,
            'nama_vendor' => $nama,
            'used_count' => self::vendorUsedCount($vendorId)
        ]);
    }

    public static function deleteVendor(Request $request, int $vendorId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT vendor_id, nama_vendor FROM ftw_vendor WHERE vendor_id = ?");
        $stmt->execute([$vendorId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Vendor dengan ID {$vendorId}");
        }

        $used = self::vendorUsedCount($vendorId);
        if ($used > 0) {
            Response::conflict("Vendor '{$existing['nama_vendor']}' masih dipakai oleh {$used} data pekerja. Tidak dapat dihapus.");
        }

        $pdo->prepare("DELETE FROM ftw_vendor WHERE vendor_id = ?")->execute([$vendorId]);
        Response::json(["success" => true, "message" => "Vendor '{$existing['nama_vendor']}' berhasil dihapus."]);
    }

    /* ───────────────────── TIPE KARYAWAN ───────────────────── */

    public static function listKaryawan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("
            SELECT k.karyawan_id, k.tipe_karyawan, COUNT(p.pekerja_id) AS used_count
            FROM ftw_karyawan k
            LEFT JOIN ftw_pekerja p ON p.karyawan_id = k.karyawan_id
            GROUP BY k.karyawan_id, k.tipe_karyawan
            ORDER BY k.tipe_karyawan ASC
        ");
        $data = array_map(function ($r) {
            return [
                'karyawan_id' => (int)$r['karyawan_id'],
                'tipe_karyawan' => $r['tipe_karyawan'],
                'used_count' => (int)$r['used_count']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    private static function karyawanUsedCount(int $karyawanId): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM ftw_pekerja WHERE karyawan_id = ?");
        $stmt->execute([$karyawanId]);
        return (int)$stmt->fetchColumn();
    }

    public static function createKaryawan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $body = $request->getBody();
        $tipe = trim($body['tipe_karyawan'] ?? '');
        if (!$tipe) {
            Response::validation("Tipe karyawan wajib diisi.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT karyawan_id FROM ftw_karyawan WHERE LOWER(tipe_karyawan) = LOWER(?)");
        $stmt->execute([$tipe]);
        if ($stmt->fetch()) {
            Response::conflict("Tipe karyawan '{$tipe}' sudah ada.");
        }

        $insert = $pdo->prepare("
            INSERT INTO ftw_karyawan (tipe_karyawan)
            OUTPUT INSERTED.*
            VALUES (?)
        ");
        $insert->execute([$tipe]);
        $row = $insert->fetch();

        Response::json([
            'karyawan_id' => (int)$row['karyawan_id'],
            'tipe_karyawan' => $row['tipe_karyawan'],
            'used_count' => 0
        ], 201);
    }

    public static function updateKaryawan(Request $request, int $karyawanId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT karyawan_id, tipe_karyawan FROM ftw_karyawan WHERE karyawan_id = ?");
        $stmt->execute([$karyawanId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Tipe karyawan dengan ID {$karyawanId}");
        }

        $body = $request->getBody();
        $tipe = trim($body['tipe_karyawan'] ?? '');
        if ($tipe === '') {
            Response::validation("Tipe karyawan wajib diisi.");
        }

        $dup = $pdo->prepare("SELECT karyawan_id FROM ftw_karyawan WHERE LOWER(tipe_karyawan) = LOWER(?) AND karyawan_id != ?");
        $dup->execute([$tipe, $karyawanId]);
        if ($dup->fetch()) {
            Response::conflict("Tipe karyawan '{$tipe}' sudah ada.");
        }

        $pdo->prepare("UPDATE ftw_karyawan SET tipe_karyawan = ? WHERE karyawan_id = ?")->execute([$tipe, $karyawanId]);

        Response::json([
            'karyawan_id' => $karyawanId,
            'tipe_karyawan' => $tipe,
            'used_count' => self::karyawanUsedCount($karyawanId)
        ]);
    }

    public static function deleteKaryawan(Request $request, int $karyawanId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT karyawan_id, tipe_karyawan FROM ftw_karyawan WHERE karyawan_id = ?");
        $stmt->execute([$karyawanId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Tipe karyawan dengan ID {$karyawanId}");
        }

        $used = self::karyawanUsedCount($karyawanId);
        if ($used > 0) {
            Response::conflict("Tipe karyawan '{$existing['tipe_karyawan']}' masih dipakai oleh {$used} data pekerja. Tidak dapat dihapus.");
        }

        $pdo->prepare("DELETE FROM ftw_karyawan WHERE karyawan_id = ?")->execute([$karyawanId]);
        Response::json(["success" => true, "message" => "Tipe karyawan '{$existing['tipe_karyawan']}' berhasil dihapus."]);
    }
}
