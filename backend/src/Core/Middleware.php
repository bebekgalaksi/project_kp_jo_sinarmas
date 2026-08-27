<?php

namespace App\Core;

use App\Config\Database;
use PDO;

class Middleware {
    public static function authenticate(Request $request): array {
        $authHeader = $request->getHeader('authorization');
        if (!$authHeader || !preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
            Response::unauthorized("Header Authorization dengan Bearer Token diperlukan.");
        }

        $token = trim($matches[1]);
        $payload = Auth::verifyAccessToken($token);
        $userId = $payload['sub'] ?? null;

        if (!$userId) {
            Response::unauthorized("Token tidak memiliki identitas pengguna yang valid.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT user_id, nama_lengkap, email, is_active, password FROM users WHERE user_id = ?");
        $stmt->execute([(int)$userId]);
        $user = $stmt->fetch();

        if (!$user || !$user['is_active']) {
            Response::unauthorized("Pengguna tidak ditemukan atau tidak aktif.");
        }

        // Fetch user roles
        $stmtRoles = $pdo->prepare("
            SELECT r.role_name, r.module 
            FROM user_roles ur
            JOIN roles r ON ur.role_id = r.role_id
            WHERE ur.user_id = ?
        ");
        $stmtRoles->execute([(int)$userId]);
        $rolesData = $stmtRoles->fetchAll();

        $roles = array_column($rolesData, 'role_name');
        $modules = [];
        foreach ($roles as $r) {
            if ($r === 'superadmin') {
                $modules[] = 'fittowork';
                $modules[] = 'inspeksi';
            } elseif (str_starts_with($r, 'ftw_')) {
                $modules[] = 'fittowork';
            } elseif (str_starts_with($r, 'ins_')) {
                $modules[] = 'inspeksi';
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
        return self::requireRoles($user, ['superadmin']);
    }

    public static function requireFtwAccess(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ftw_petugas_medis', 'ftw_ehfs', 'ftw_safety']);
    }

    public static function requireFtwPetugasMedis(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ftw_petugas_medis']);
    }

    public static function requireFtwMedisOrSafety(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ftw_petugas_medis', 'ftw_safety']);
    }

    public static function requireFtwMedisOrEhfs(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ftw_petugas_medis', 'ftw_ehfs']);
    }

    public static function requireInsAccess(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ins_supervisor', 'ins_inspektor', 'ins_user']);
    }

    public static function requireInsSupervisor(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ins_supervisor']);
    }

    public static function requireInsInspektorUp(array $user): array {
        return self::requireRoles($user, ['superadmin', 'ins_supervisor', 'ins_inspektor']);
    }
}
