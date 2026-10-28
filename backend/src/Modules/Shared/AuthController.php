<?php

namespace App\Modules\Shared;

use App\Config\Database;
use App\Core\Auth;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class AuthController {
    private static function formatUserResponse(array $user): array {
        return [
            'user_id' => (int)$user['user_id'],
            'nama_lengkap' => $user['nama_lengkap'],
            'email' => $user['email'] ?? null,
            'is_active' => (bool)$user['is_active'],
            'roles' => $user['roles'] ?? [],
            'modules' => $user['modules'] ?? []
        ];
    }

    public static function login(Request $request): void {
        $body = $request->getBody();
        $namaLengkap = trim((string)($body['nama_lengkap'] ?? $body['username'] ?? ''));
        $password = trim((string)($body['password'] ?? ''));

        if (!$namaLengkap || !$password) {
            Response::unauthorized("Nama pengguna atau kata sandi tidak cocok.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT user_id, nama_lengkap, email, is_active, password FROM users WHERE nama_lengkap = ?");
        $stmt->execute([$namaLengkap]);
        $user = $stmt->fetch();

        if (!$user) {
            Response::unauthorized("Nama pengguna atau kata sandi tidak cocok.");
        }
        if (!$user['is_active']) {
            Response::unauthorized("Akun tidak aktif. Hubungi administrator.");
        }
        if (!Auth::verifyPassword($password, (string)($user['password'] ?? ''))) {
            Response::unauthorized("Nama pengguna atau kata sandi tidak cocok.");
        }

        // Auto-rehash legacy plaintext or outdated password hashes
        if ($user['password'] === $password || password_needs_rehash($user['password'], PASSWORD_DEFAULT)) {
            try {
                $rehashed = Auth::hashPassword($password);
                $stmtRehash = $pdo->prepare("UPDATE users SET password = ? WHERE user_id = ?");
                $stmtRehash->execute([$rehashed, (int)$user['user_id']]);
                $user['password'] = $rehashed;
            } catch (\Throwable $e) {
                error_log("Failed to auto-rehash password: " . $e->getMessage());
            }
        }

        // Fetch roles & modules
        $stmtRoles = $pdo->prepare("
            SELECT r.role_name 
            FROM user_roles ur
            JOIN roles r ON ur.role_id = r.role_id
            WHERE ur.user_id = ?
        ");
        $stmtRoles->execute([(int)$user['user_id']]);
        $roles = $stmtRoles->fetchAll(PDO::FETCH_COLUMN);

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

        $claims = [
            'nama_lengkap' => $user['nama_lengkap'],
            'email' => $user['email'] ?? null,
            'roles' => $roles,
            'modules' => $modules,
        ];
        $token = Auth::createAccessToken($user['user_id'], null, $claims);
        Response::json([
            'access_token' => $token,
            'token_type' => 'bearer',
            'user' => self::formatUserResponse($user)
        ]);
    }

    public static function me(Request $request): void {
        $currentUser = Middleware::authenticate($request);
        Response::json(self::formatUserResponse($currentUser));
    }

    public static function changePassword(Request $request): void {
        $currentUser = Middleware::authenticate($request);
        $body = $request->getBody();
        $newPassword = trim($body['new_password'] ?? '');

        if (!$newPassword) {
            Response::validation("Password baru tidak boleh kosong.");
        }

        $hashedPassword = Auth::hashPassword($newPassword);
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("UPDATE users SET password = ?, updated_at = SYSDATETIMEOFFSET() WHERE user_id = ?");
        $stmt->execute([$hashedPassword, (int)$currentUser['user_id']]);

        $currentUser['password'] = $hashedPassword;
        Response::json(self::formatUserResponse($currentUser));
    }

    public static function updateProfile(Request $request): void {
        $currentUser = Middleware::authenticate($request);
        $body = $request->getBody();
        $pdo = Database::getConnection();

        $namaLengkap = isset($body['nama_lengkap']) ? trim($body['nama_lengkap']) : null;
        $email = isset($body['email']) ? trim($body['email']) : null;
        $password = isset($body['password']) ? trim($body['password']) : null;

        if ($namaLengkap && $namaLengkap !== $currentUser['nama_lengkap']) {
            $stmtCheck = $pdo->prepare("SELECT user_id FROM users WHERE nama_lengkap = ? AND user_id != ?");
            $stmtCheck->execute([$namaLengkap, (int)$currentUser['user_id']]);
            if ($stmtCheck->fetch()) {
                Response::conflict("Nama lengkap '{$namaLengkap}' sudah digunakan.");
            }
            $currentUser['nama_lengkap'] = $namaLengkap;
        }

        if ($email !== null) {
            $currentUser['email'] = $email ?: null;
        }

        if ($password) {
            $hashedPassword = Auth::hashPassword($password);
            $stmtUpdate = $pdo->prepare("
                UPDATE users 
                SET nama_lengkap = ?, email = ?, password = ?, updated_at = SYSDATETIMEOFFSET() 
                WHERE user_id = ?
            ");
            $stmtUpdate->execute([
                $currentUser['nama_lengkap'],
                $currentUser['email'],
                $hashedPassword,
                (int)$currentUser['user_id']
            ]);
        } else {
            $stmtUpdate = $pdo->prepare("
                UPDATE users 
                SET nama_lengkap = ?, email = ?, updated_at = SYSDATETIMEOFFSET() 
                WHERE user_id = ?
            ");
            $stmtUpdate->execute([
                $currentUser['nama_lengkap'],
                $currentUser['email'],
                (int)$currentUser['user_id']
            ]);
        }

        Response::json(self::formatUserResponse($currentUser));
    }
}
