<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class LookupController {
    public static function getAsal(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT asal_id, nama_asal FROM ftw_asal ORDER BY nama_asal ASC");
        Response::json($stmt->fetchAll());
    }

    public static function getKaryawan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT karyawan_id, tipe_karyawan FROM ftw_karyawan ORDER BY tipe_karyawan ASC");
        Response::json($stmt->fetchAll());
    }

    public static function getVendor(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT vendor_id, nama_vendor FROM ftw_vendor ORDER BY nama_vendor ASC");
        Response::json($stmt->fetchAll());
    }

    public static function getPekerjaan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT pekerjaan_id, jenis_pekerjaan FROM ftw_pekerjaan ORDER BY jenis_pekerjaan ASC");
        Response::json($stmt->fetchAll());
    }
}
