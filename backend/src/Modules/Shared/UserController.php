<?php

namespace App\Modules\Shared;

use App\Config\Database;
use App\Core\Auth;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class UserController {
    private static function getUserDetails(PDO $pdo, int $userId): ?array {
        $stmt = $pdo->prepare("SELECT user_id, nama_lengkap, email, is_active FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        if (!$user) {
            return null;
        }

        $stmtRoles = $pdo->prepare("
            SELECT r.role_name 
            FROM user_roles ur
            JOIN roles r ON ur.role_id = r.role_id
            WHERE ur.user_id = ?
        ");
        $stmtRoles->execute([$userId]);
        $roles = $stmtRoles->fetchAll(PDO::FETCH_COLUMN);

        $modules = [];
        foreach ($roles as $r) {
            if ($r === 'superadmin' || str_starts_with($r, 'ftw_')) {
                $modules[] = 'fittowork';
            }
        }
        $modules = array_values(array_unique($modules));
        sort($modules);

        return [
            'user_id' => (int)$user['user_id'],
            'nama_lengkap' => $user['nama_lengkap'],
            'email' => $user['email'] ?? null,
            'is_active' => (bool)$user['is_active'],
            'roles' => $roles,
            'modules' => $modules
        ];
    }

    public static function listUsers(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireSuperadmin($user);

        $page = max(1, (int)$request->getQuery('page', 1));
        $size = max(1, min(100, (int)$request->getQuery('size', 20)));
        $search = $request->getQuery('search');
        $skip = ($page - 1) * $size;

        $pdo = Database::getConnection();
        
        $whereSql = "WHERE 1=1";
        $params = [];
        if ($search) {
            $whereSql .= " AND (nama_lengkap LIKE ? OR email LIKE ?)";
            $params[] = "%{$search}%";
            $params[] = "%{$search}%";
        }

        // Count total
        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM users {$whereSql}");
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        // Query with pagination
        $sql = "
            SELECT user_id 
            FROM users 
            {$whereSql} 
            ORDER BY user_id ASC
            OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
        ";
        $stmt = $pdo->prepare($sql);
        $idx = 1;
        foreach ($params as $p) {
            $stmt->bindValue($idx++, $p);
        }
        $stmt->bindValue($idx++, $skip, PDO::PARAM_INT);
        $stmt->bindValue($idx++, $size, PDO::PARAM_INT);
        $stmt->execute();
        $userIds = $stmt->fetchAll(PDO::FETCH_COLUMN);

        $data = [];
        if (!empty($userIds)) {
            $idPlaceholders = implode(',', array_fill(0, count($userIds), '?'));
            $detailsStmt = $pdo->prepare("
                SELECT u.user_id, u.nama_lengkap, u.email, u.is_active, r.role_name
                FROM users u
                LEFT JOIN user_roles ur ON ur.user_id = u.user_id
                LEFT JOIN roles r ON ur.role_id = r.role_id
                WHERE u.user_id IN ({$idPlaceholders})
                ORDER BY u.user_id ASC
            ");
            $detailsStmt->execute(array_map('intval', $userIds));

            $grouped = [];
            foreach ($detailsStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
                $uid = (int)$row['user_id'];
                if (!isset($grouped[$uid])) {
                    $grouped[$uid] = [
                        'user_id' => $uid,
                        'nama_lengkap' => $row['nama_lengkap'],
                        'email' => $row['email'] ?? null,
                        'is_active' => (bool)$row['is_active'],
                        'roles' => []
                    ];
                }
                if ($row['role_name'] !== null && $row['role_name'] !== '') {
                    $grouped[$uid]['roles'][] = $row['role_name'];
                }
            }

            foreach ($userIds as $uid) {
                $uid = (int)$uid;
                if (!isset($grouped[$uid])) {
                    continue;
                }
                $entry = $grouped[$uid];
                $modules = [];
                foreach ($entry['roles'] as $r) {
                    if ($r === 'superadmin' || str_starts_with($r, 'ftw_')) {
                        $modules[] = 'fittowork';
                    }
                }
                $modules = array_values(array_unique($modules));
                sort($modules);

                $entry['roles'] = array_values(array_unique($entry['roles']));
                $entry['modules'] = $modules;
                $data[] = $entry;
            }
        }

        Response::json([
            'data' => $data,
            'total' => $total,
            'page' => $page,
            'size' => $size
        ]);
    }

    public static function createUser(Request $request): void {
        $currentUser = Middleware::authenticate($request);
        Middleware::requireSuperadmin($currentUser);

        $body = $request->getBody();
        $namaLengkap = trim($body['nama_lengkap'] ?? '');
        $email = isset($body['email']) && trim($body['email']) !== '' ? trim($body['email']) : null;
        $password = trim($body['password'] ?? '');

        // Support both "role": "Inspektor" (single) and "roles": ["..."]
        $rolesInput = [];
        if (!empty($body['roles']) && is_array($body['roles'])) {
            $rolesInput = $body['roles'];
        } elseif (!empty($body['role'])) {
            $rolesInput = [$body['role']];
        }

        if (!$namaLengkap) {
            Response::validation("Nama lengkap wajib diisi.");
        }
        if (!$password) {
            Response::validation("Password wajib diisi.");
        }
        if (empty($rolesInput)) {
            Response::conflict("User harus memiliki minimal satu role.");
        }

        $pdo = Database::getConnection();

        // Check duplicate nama_lengkap
        $stmt = $pdo->prepare("SELECT user_id FROM users WHERE nama_lengkap = ?");
        $stmt->execute([$namaLengkap]);
        if ($stmt->fetch()) {
            Response::conflict("Nama lengkap '{$namaLengkap}' sudah digunakan. Gunakan nama lain atau tambahkan pembeda.");
        }

        if ($email) {
            $stmtEmail = $pdo->prepare("SELECT user_id FROM users WHERE email = ?");
            $stmtEmail->execute([$email]);
            if ($stmtEmail->fetch()) {
                Response::conflict("Email '{$email}' sudah terdaftar.");
            }
        }

        // Map role names (case-insensitive or alias support)
        $roleIds = [];
        foreach ($rolesInput as $rName) {
            $stmtRole = $pdo->prepare("
                SELECT role_id FROM roles 
                WHERE LOWER(role_name) = LOWER(?) 
                   OR LOWER(description) = LOWER(?)
            ");
            $stmtRole->execute([$rName, $rName]);
            $roleId = $stmtRole->fetchColumn();
            if (!$roleId) {
                $alias = strtolower($rName);
                if (str_contains($alias, 'superadmin') || str_contains($alias, 'master') || str_contains($alias, 'admin')) $target = 'superadmin';
                elseif (str_contains($alias, 'medis') || str_contains($alias, 'dokter') || str_contains($alias, 'perawat')) $target = 'ftw_petugas_medis';
                elseif (str_contains($alias, 'ehfs')) $target = 'ftw_ehfs';
                else $target = 'ftw_petugas_medis';

                $stmtRole->execute([$target, $target]);
                $roleId = $stmtRole->fetchColumn();
            }

            if ($roleId) {
                $roleIds[] = (int)$roleId;
            }
        }

        if (empty($roleIds)) {
            // Default to ftw_petugas_medis or superadmin
            $stmtDef = $pdo->query("SELECT TOP 1 role_id FROM roles WHERE role_name = 'ftw_petugas_medis'");
            $roleIds[] = (int)$stmtDef->fetchColumn();
        }

        // Insert User
        $hashedPassword = Auth::hashPassword($password);
        $stmtInsert = $pdo->prepare("
            INSERT INTO users (nama_lengkap, email, password, is_active, created_at, updated_at)
            OUTPUT INSERTED.user_id
            VALUES (?, ?, ?, 1, SYSDATETIMEOFFSET(), SYSDATETIMEOFFSET())
        ");
        $stmtInsert->execute([$namaLengkap, $email, $hashedPassword]);
        $newUserId = (int)$stmtInsert->fetchColumn();

        // Assign Roles
        $stmtAssign = $pdo->prepare("INSERT INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, SYSDATETIMEOFFSET())");
        foreach (array_unique($roleIds) as $rId) {
            $stmtAssign->execute([$newUserId, $rId]);
        }

        $res = self::getUserDetails($pdo, $newUserId);
        Response::json($res, 201);
    }

    public static function getUser(Request $request, int $userId): void {
        $currentUser = Middleware::authenticate($request);
        Middleware::requireSuperadmin($currentUser);

        $pdo = Database::getConnection();
        $user = self::getUserDetails($pdo, $userId);
        if (!$user) {
            Response::notFound("User dengan ID {$userId}");
        }
        Response::json($user);
    }

    public static function updateUser(Request $request, int $userId): void {
        $currentUser = Middleware::authenticate($request);
        Middleware::requireSuperadmin($currentUser);

        $pdo = Database::getConnection();
        $existing = self::getUserDetails($pdo, $userId);
        if (!$existing) {
            Response::notFound("User dengan ID {$userId}");
        }

        $body = $request->getBody();
        $namaLengkap = isset($body['nama_lengkap']) ? trim($body['nama_lengkap']) : $existing['nama_lengkap'];
        $email = array_key_exists('email', $body) ? (trim($body['email'] ?? '') ?: null) : $existing['email'];
        $isActive = array_key_exists('is_active', $body) ? (bool)$body['is_active'] : $existing['is_active'];
        $password = isset($body['password']) && trim($body['password']) !== '' ? trim($body['password']) : null;

        if ($namaLengkap !== $existing['nama_lengkap']) {
            $stmt = $pdo->prepare("SELECT user_id FROM users WHERE nama_lengkap = ? AND user_id != ?");
            $stmt->execute([$namaLengkap, $userId]);
            if ($stmt->fetch()) {
                Response::conflict("Nama lengkap '{$namaLengkap}' sudah digunakan.");
            }
        }

        if ($password) {
            $hashedPassword = Auth::hashPassword($password);
            $stmtUpdate = $pdo->prepare("
                UPDATE users 
                SET nama_lengkap = ?, email = ?, password = ?, is_active = ?, updated_at = SYSDATETIMEOFFSET()
                WHERE user_id = ?
            ");
            $stmtUpdate->execute([$namaLengkap, $email, $hashedPassword, $isActive ? 1 : 0, $userId]);
        } else {
            $stmtUpdate = $pdo->prepare("
                UPDATE users 
                SET nama_lengkap = ?, email = ?, is_active = ?, updated_at = SYSDATETIMEOFFSET()
                WHERE user_id = ?
            ");
            $stmtUpdate->execute([$namaLengkap, $email, $isActive ? 1 : 0, $userId]);
        }

        // Roles update if provided
        $rolesInput = null;
        if (isset($body['roles']) && is_array($body['roles'])) {
            $rolesInput = $body['roles'];
        } elseif (isset($body['role'])) {
            $rolesInput = [$body['role']];
        }

        if ($rolesInput !== null) {
            $pdo->prepare("DELETE FROM user_roles WHERE user_id = ?")->execute([$userId]);
            $stmtRole = $pdo->prepare("SELECT role_id FROM roles WHERE LOWER(role_name) = LOWER(?) OR LOWER(description) = LOWER(?)");
            $stmtAssign = $pdo->prepare("INSERT INTO user_roles (user_id, role_id, assigned_at) VALUES (?, ?, SYSDATETIMEOFFSET())");
            foreach ($rolesInput as $rName) {
                $stmtRole->execute([$rName, $rName]);
                $rId = $stmtRole->fetchColumn();
                if (!$rId) {
                    $alias = strtolower($rName);
                    if (str_contains($alias, 'superadmin') || str_contains($alias, 'master') || str_contains($alias, 'admin')) $target = 'superadmin';
                    elseif (str_contains($alias, 'medis') || str_contains($alias, 'dokter') || str_contains($alias, 'perawat')) $target = 'ftw_petugas_medis';
                    elseif (str_contains($alias, 'ehfs')) $target = 'ftw_ehfs';
                    elseif (str_contains($alias, 'safety')) $target = 'ftw_safety';
                    else $target = 'ftw_petugas_medis';
                    $stmtRole->execute([$target, $target]);
                    $rId = $stmtRole->fetchColumn();
                }
                if ($rId) {
                    $stmtAssign->execute([$userId, (int)$rId]);
                }
            }
        }

        $updated = self::getUserDetails($pdo, $userId);
        Response::json($updated);
    }

    public static function deleteUser(Request $request, int $userId): void {
        $currentUser = Middleware::authenticate($request);
        Middleware::requireSuperadmin($currentUser);

        if ((int)$currentUser['user_id'] === $userId) {
            Response::forbidden("Tidak dapat menghapus akun Anda sendiri.");
        }

        $pdo = Database::getConnection();
        $existing = self::getUserDetails($pdo, $userId);
        if (!$existing) {
            Response::notFound("User dengan ID {$userId}");
        }

        $pdo->prepare("DELETE FROM user_roles WHERE user_id = ?")->execute([$userId]);
        $pdo->prepare("DELETE FROM users WHERE user_id = ?")->execute([$userId]);

        Response::json(["success" => true, "message" => "User ID {$userId} berhasil dihapus."]);
    }
}
