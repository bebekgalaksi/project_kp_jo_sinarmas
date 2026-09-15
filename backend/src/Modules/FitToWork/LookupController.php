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
        $data = array_map(function($r) {
            return [
                'asal_id' => (int)$r['asal_id'],
                'nama_asal' => $r['nama_asal']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    public static function getKaryawan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT karyawan_id, tipe_karyawan FROM ftw_karyawan ORDER BY tipe_karyawan ASC");
        $data = array_map(function($r) {
            return [
                'karyawan_id' => (int)$r['karyawan_id'],
                'tipe_karyawan' => $r['tipe_karyawan']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    public static function getVendor(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT vendor_id, nama_vendor FROM ftw_vendor ORDER BY nama_vendor ASC");
        $data = array_map(function($r) {
            return [
                'vendor_id' => (int)$r['vendor_id'],
                'nama_vendor' => $r['nama_vendor']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    public static function getPekerjaan(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->query("SELECT pekerjaan_id, jenis_pekerjaan FROM ftw_pekerjaan ORDER BY jenis_pekerjaan ASC");
        $data = array_map(function($r) {
            return [
                'pekerjaan_id' => (int)$r['pekerjaan_id'],
                'jenis_pekerjaan' => $r['jenis_pekerjaan']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    /**
     * Daftar user aktif dengan role EHFS (Petugas Safety) untuk dropdown Nama Petugas Safety.
     * Bisa diakses oleh pengguna yang mengelola data pekerja (medis / safety / superadmin).
     */
    public static function getSafetyUsers(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $sql = "
            SELECT u.user_id, u.nama_lengkap
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.user_id
            JOIN roles r ON r.role_id = ur.role_id
            WHERE u.is_active = 1 AND r.role_name = 'ftw_ehfs'
            ORDER BY u.nama_lengkap ASC
        ";
        $stmt = $pdo->query($sql);
        $data = array_map(function($r) {
            return [
                'user_id' => (int)$r['user_id'],
                'nama_lengkap' => $r['nama_lengkap']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    /**
     * Daftar user aktif dengan role Petugas Medis untuk dropdown Nama Petugas Medis.
     */
    public static function getPetugasMedisUsers(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $sql = "
            SELECT u.user_id, u.nama_lengkap
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.user_id
            JOIN roles r ON r.role_id = ur.role_id
            WHERE u.is_active = 1 AND r.role_name = 'ftw_petugas_medis'
            ORDER BY u.nama_lengkap ASC
        ";
        $stmt = $pdo->query($sql);
        $data = array_map(function($r) {
            return [
                'user_id' => (int)$r['user_id'],
                'nama_lengkap' => $r['nama_lengkap']
            ];
        }, $stmt->fetchAll());
        Response::json($data);
    }

    /**
     * Mengambil seluruh data lookup master data (asal, karyawan, vendor, pekerjaan, safety, medis)
     * dalam 1 kali request untuk menghilangkan bottleneck multiple HTTP roundtrips.
     */
    public static function getAllLookups(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $pdo = Database::getConnection();

        $asal = array_map(function($r) {
            return ['asal_id' => (int)$r['asal_id'], 'nama_asal' => $r['nama_asal']];
        }, $pdo->query("SELECT asal_id, nama_asal FROM ftw_asal ORDER BY nama_asal ASC")->fetchAll());

        $karyawan = array_map(function($r) {
            return ['karyawan_id' => (int)$r['karyawan_id'], 'tipe_karyawan' => $r['tipe_karyawan']];
        }, $pdo->query("SELECT karyawan_id, tipe_karyawan FROM ftw_karyawan ORDER BY tipe_karyawan ASC")->fetchAll());

        $vendor = array_map(function($r) {
            return ['vendor_id' => (int)$r['vendor_id'], 'nama_vendor' => $r['nama_vendor']];
        }, $pdo->query("SELECT vendor_id, nama_vendor FROM ftw_vendor ORDER BY nama_vendor ASC")->fetchAll());

        $pekerjaan = array_map(function($r) {
            return ['pekerjaan_id' => (int)$r['pekerjaan_id'], 'jenis_pekerjaan' => $r['jenis_pekerjaan']];
        }, $pdo->query("SELECT pekerjaan_id, jenis_pekerjaan FROM ftw_pekerjaan ORDER BY jenis_pekerjaan ASC")->fetchAll());

        $safety = array_map(function($r) {
            return ['user_id' => (int)$r['user_id'], 'nama_lengkap' => $r['nama_lengkap']];
        }, $pdo->query("
            SELECT u.user_id, u.nama_lengkap
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.user_id
            JOIN roles r ON r.role_id = ur.role_id
            WHERE u.is_active = 1 AND r.role_name = 'ftw_ehfs'
            ORDER BY u.nama_lengkap ASC
        ")->fetchAll());

        $medis = array_map(function($r) {
            return ['user_id' => (int)$r['user_id'], 'nama_lengkap' => $r['nama_lengkap']];
        }, $pdo->query("
            SELECT u.user_id, u.nama_lengkap
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.user_id
            JOIN roles r ON r.role_id = ur.role_id
            WHERE u.is_active = 1 AND r.role_name = 'ftw_petugas_medis'
            ORDER BY u.nama_lengkap ASC
        ")->fetchAll());

        header('Cache-Control: private, max-age=60');
        Response::json([
            'asal' => $asal,
            'karyawan' => $karyawan,
            'vendor' => $vendor,
            'pekerjaan' => $pekerjaan,
            'safety' => $safety,
            'medis' => $medis,
        ]);
    }
}
