<?php

declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

class UserModel
{
    /**
     * Get a user by ID, including their assigned roles and modules.
     */
    public function getById(int $id): ?array
    {
        $sql = "
            SELECT user_id, nama_lengkap, email, password, is_active, created_at, updated_at
            FROM users
            WHERE user_id = :id
        ";
        
        $user = Database::fetchOne($sql, ['id' => $id]);
        
        if (!$user) {
            return null;
        }

        // Fetch roles
        $rolesSql = "
            SELECT r.role_name, r.module
            FROM roles r
            JOIN user_roles ur ON r.role_id = ur.role_id
            WHERE ur.user_id = :id
        ";
        
        $roles = Database::fetchAll($rolesSql, ['id' => $id]);
        
        $user['roles'] = array_map(fn($r) => $r['role_name'], $roles);
        $user['modules'] = array_values(array_unique(array_map(fn($r) => $r['module'], $roles)));
        
        // Convert integer/boolean types appropriately if PDO didn't
        $user['user_id'] = (int) $user['user_id'];
        $user['is_active'] = (bool) $user['is_active'];

        return $user;
    }

    /**
     * Get a user by nama_lengkap (used for login).
     */
    public function getByNamaLengkap(string $namaLengkap): ?array
    {
        $sql = "SELECT user_id FROM users WHERE nama_lengkap = :nama";
        $result = Database::fetchOne($sql, ['nama' => $namaLengkap]);
        
        if (!$result) {
            return null;
        }
        
        return $this->getById((int)$result['user_id']);
    }

    /**
     * Update user profile.
     */
    public function updateProfile(int $id, string $namaLengkap, ?string $email, ?string $password = null): bool
    {
        $sql = "
            UPDATE users 
            SET nama_lengkap = :nama, 
                email = :email,
                updated_at = GETDATE()
        ";
        
        $params = [
            'nama' => $namaLengkap,
            'email' => $email,
            'id' => $id
        ];

        if ($password !== null) {
            $sql .= ", password = :password";
            $params['password'] = $password;
        }

        $sql .= " WHERE user_id = :id";
        
        $affected = Database::execute($sql, $params);
        
        return $affected > 0;
    }

    /**
     * Update user password.
     */
    public function updatePassword(int $id, string $newPassword): bool
    {
        $sql = "
            UPDATE users 
            SET password = :password,
                updated_at = GETDATE()
            WHERE user_id = :id
        ";
        
        $affected = Database::execute($sql, [
            'password' => $newPassword,
            'id' => $id
        ]);
        
        return $affected > 0;
    }

    /**
     * Get all users (Admin view).
     */
    public function getAllUsers(): array
    {
        $sql = "
            SELECT user_id, nama_lengkap, email, is_active, created_at, updated_at
            FROM users
            ORDER BY created_at DESC
        ";
        
        $users = Database::fetchAll($sql);
        
        // Fetch all user roles mapping
        $rolesSql = "
            SELECT ur.user_id, r.role_name, r.module
            FROM roles r
            JOIN user_roles ur ON r.role_id = ur.role_id
        ";
        $rolesData = Database::fetchAll($rolesSql);
        
        // Group roles by user_id
        $userRoles = [];
        foreach ($rolesData as $row) {
            $uid = (int) $row['user_id'];
            if (!isset($userRoles[$uid])) {
                $userRoles[$uid] = ['roles' => [], 'modules' => []];
            }
            $userRoles[$uid]['roles'][] = $row['role_name'];
            if (!in_array($row['module'], $userRoles[$uid]['modules'], true)) {
                $userRoles[$uid]['modules'][] = $row['module'];
            }
        }
        
        // Attach roles to users
        foreach ($users as &$user) {
            $uid = (int) $user['user_id'];
            $user['user_id'] = $uid;
            $user['is_active'] = (bool) $user['is_active'];
            $user['roles'] = $userRoles[$uid]['roles'] ?? [];
            $user['modules'] = $userRoles[$uid]['modules'] ?? [];
            // Adding a single `role` field based on `roles` to match the frontend expectations
            $user['role'] = !empty($user['roles']) ? $user['roles'][0] : 'User';
        }
        
        return $users;
    }

    /**
     * Create a new user and assign roles.
     */
    public function createUser(array $data, array $roleNames): ?array
    {
        Database::beginTransaction();
        
        try {
            // Insert user
            $sql = "
                INSERT INTO users (nama_lengkap, email, password, is_active)
                VALUES (:nama, :email, :pass, :active)
            ";
            
            Database::execute($sql, [
                'nama'   => $data['nama_lengkap'],
                'email'  => $data['email'] ?? null,
                'pass'   => $data['password'],
                'active' => (int) ($data['is_active'] ?? 1)
            ]);
            
            $userId = Database::lastInsertId();
            
            // Assign roles
            $this->assignRoles($userId, $roleNames);
            
            Database::commit();
            
            return $this->getById($userId);
        } catch (\Exception $e) {
            Database::rollback();
            error_log('[UserModel] Create user failed: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Update a user and their roles.
     */
    public function updateUser(int $userId, array $data, array $roleNames): ?array
    {
        Database::beginTransaction();
        
        try {
            // Update user
            $sql = "
                UPDATE users 
                SET nama_lengkap = :nama, 
                    email = :email, 
                    is_active = :active,
                    updated_at = GETDATE()
            ";
            
            $params = [
                'nama'   => $data['nama_lengkap'],
                'email'  => $data['email'] ?? null,
                'active' => (int) ($data['is_active'] ?? 1),
                'id'     => $userId
            ];
            
            // Update password only if provided
            if (!empty($data['password'])) {
                $sql .= ", password = :pass ";
                $params['pass'] = $data['password'];
            }
            
            $sql .= " WHERE user_id = :id";
            
            Database::execute($sql, $params);
            
            // Re-assign roles
            $this->assignRoles($userId, $roleNames);
            
            Database::commit();
            
            return $this->getById($userId);
        } catch (\Exception $e) {
            Database::rollback();
            error_log('[UserModel] Update user failed: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Delete a user.
     */
    public function deleteUser(int $userId): bool
    {
        // Role assignments will be deleted automatically due to ON DELETE CASCADE
        $sql = "DELETE FROM users WHERE user_id = :id";
        return Database::execute($sql, ['id' => $userId]) > 0;
    }

    /**
     * Assign roles to a user by role names.
     */
    private function assignRoles(int $userId, array $roleNames): void
    {
        // Remove existing roles
        Database::execute("DELETE FROM user_roles WHERE user_id = :id", ['id' => $userId]);
        
        if (empty($roleNames)) {
            return;
        }
        
        // Find role IDs
        $placeholders = implode(',', array_fill(0, count($roleNames), '?'));
        $sql = "SELECT role_id FROM roles WHERE role_name IN ($placeholders)";
        $roles = Database::fetchAll($sql, $roleNames);
        
        // Insert new roles
        foreach ($roles as $role) {
            Database::execute(
                "INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", 
                [$userId, $role['role_id']]
            );
        }
    }
}
