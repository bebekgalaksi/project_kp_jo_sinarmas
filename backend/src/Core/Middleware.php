<?php

namespace App\Core;

use App\Config\Database;
use PDO;

class Middleware {
    // Menggunakan App\Core\Constants (namespace sama, tanpa import).
    public static function authenticate(Request $request): array {
        $authHeader = $request->getHeader('authorization');
        $token = null;
        if ($authHeader && preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
            $token = trim($matches[1]);
        } elseif ($request->getQuery('token')) {
            $token = trim((string)$request->getQuery('token'));
        }

        if (!$token) {
            Response::unauthorized("Header Authorization dengan Bearer Token diperlukan.");
        }
        $payload = Auth::verifyAccessToken($token);
        $userId = $payload['sub'] ?? null;

        if (!$userId) {
            Response::unauthorized("Token tidak memiliki identitas pengguna yang valid.");
        }

        // 1. Fast Path: Stateless authentication langsung dari payload JWT terverifikasi (0 DB queries)
        if (isset($payload['roles']) && isset($payload['nama_lengkap'])) {
            return [
                'user_id' => (int)$userId,
                'nama_lengkap' => $payload['nama_lengkap'],
                'email' => $payload['email'] ?? null,
                'is_active' => true,
                'roles' => (array)$payload['roles'],
                'modules' => isset($payload['modules']) ? (array)$payload['modules'] : []
            ];
        }

        // 2. Fallback Path: Query database dalam 1 query tunggal (Single JOIN)
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT u.user_id, u.nama_lengkap, u.email, u.is_active, u.password, r.role_name
            FROM users u
            LEFT JOIN user_roles ur ON ur.user_id = u.user_id
            LEFT JOIN roles r ON ur.role_id = r.role_id
            WHERE u.user_id = ?
        ");
        $stmt->execute([(int)$userId]);
        $rows = $stmt->fetchAll();

        if (empty($rows) || !$rows[0]['is_active']) {
            Response::unauthorized("Pengguna tidak ditemukan atau tidak aktif.");
        }

        $user = [
            'user_id' => (int)$rows[0]['user_id'],
            'nama_lengkap' => $rows[0]['nama_lengkap'],
            'email' => $rows[0]['email'] ?? null,
            'is_active' => (bool)$rows[0]['is_active'],
            'password' => $rows[0]['password']
        ];

        $roles = [];
        foreach ($rows as $r) {
            if (!empty($r['role_name'])) {
                $roles[] = $r['role_name'];
            }
        }
        $roles = array_values(array_unique($roles));

        $modules = [];
        foreach ($roles as $r) {
            if (Constants::isFtwRole($r)) {
                $modules[] = Constants::MODULE_FITTOWORK;
            } elseif (Constants::isInspeksiRole($r)) {
                $modules[] = Constants::MODULE_INSPEKSI;
            }
        }
        $modules = array_values(array_unique($modules));
        sort($modules);

        $user['roles'] = $roles;
        $user['modules'] = $modules;
        return $user;
    }

    public static function requireRoles(array $user, array $allowedRoles): array {
        $userRoles = $user['roles'] ?? [];
        $hasRole = false;
        foreach ($allowedRoles as $allowed) {
            if (in_array($allowed, $userRoles, true)) {
                $hasRole = true;
                break;
            }
        }
        if (!$hasRole) {
            $roleStr = implode(', ', $userRoles) ?: 'none';
            Response::forbidden("Akses ditolak. Role Anda ({$roleStr}) tidak diizinkan untuk fitur ini.");
        }
        return $user;
    }

    public static function requireSuperadmin(array $user): array {
        return self::requireRoles($user, [Constants::ROLE_SUPERADMIN]);
    }

    public static function requireFtwAccess(array $user): array {
        return self::requireRoles($user, Constants::ftwRoles());
    }

    public static function requireFtwPetugasMedis(array $user): array {
        return self::requireRoles($user, [
            Constants::ROLE_SUPERADMIN,
            Constants::ROLE_FTW_PETUGAS_MEDIS,
        ]);
    }

    /**
     * Akses pengelolaan data pekerja (tulis/ubah/hapus). Hanya petugas medis
     * dan superadmin. Role ftw_ehfs sengaja TIDAK disertakan karena hanya
     * diberi akses rekap (lihat deskripsi role di dump.sql).
     */
    public static function requireFtwMedisOrSafety(array $user): array {
        return self::requireRoles($user, [
            Constants::ROLE_SUPERADMIN,
            Constants::ROLE_FTW_PETUGAS_MEDIS,
        ]);
    }

    public static function requireFtwMedisOrEhfs(array $user): array {
        return self::requireRoles($user, [
            Constants::ROLE_SUPERADMIN,
            Constants::ROLE_FTW_PETUGAS_MEDIS,
            Constants::ROLE_FTW_EHFS,
        ]);
    }
}
