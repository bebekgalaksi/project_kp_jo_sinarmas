<?php

declare(strict_types=1);

namespace App\Middleware;

use App\Core\Database;
use App\Core\JwtHelper;
use App\Core\Request;
use App\Core\Response;

/**
 * AuthMiddleware - JWT verification and Role-Based Access Control (RBAC).
 *
 * Mirrors the FastAPI dependency guards in app/core/deps.py.
 *
 * Usage in a controller:
 *
 *   $user = AuthMiddleware::authenticate($request);       // any logged-in user
 *   $user = AuthMiddleware::requireSuperadmin($request);
 *   $user = AuthMiddleware::requireFtwAccess($request);
 *   // etc.
 *
 * Returns the $user array on success.
 * Calls Response::unauthorized() or Response::forbidden() and exits on failure.
 */
class AuthMiddleware
{
    // -------------------------------------------------------------------------
    // Role constants — must match values in the `roles` table
    // -------------------------------------------------------------------------
    public const ROLE_SUPERADMIN         = 'superadmin';
    public const ROLE_FTW_PETUGAS_MEDIS  = 'ftw_petugas_medis';
    public const ROLE_FTW_EHFS           = 'ftw_ehfs';
    public const ROLE_FTW_SAFETY         = 'ftw_safety';
    public const ROLE_INS_SUPERVISOR     = 'ins_supervisor';
    public const ROLE_INS_INSPEKTOR      = 'ins_inspektor';
    public const ROLE_INS_USER           = 'ins_user';

    // -------------------------------------------------------------------------
    // Public guards (equivalent to FastAPI Depends())
    // -------------------------------------------------------------------------

    /**
     * Verify JWT and load user. Any authenticated user passes.
     *
     * @return array  User row with 'roles' key (array of role_name strings)
     */
    public static function authenticate(Request $request): array
    {
        $token = $request->bearerToken();
        if (!$token) {
            Response::unauthorized('Authentication token is missing.');
        }

        $payload = JwtHelper::decodeOrFail($token);

        $userId = $payload['sub'] ?? null;
        if (!$userId) {
            Response::unauthorized('Invalid token payload.');
        }

        $user = self::loadUser((int) $userId);
        if (!$user || !$user['is_active']) {
            Response::unauthorized('User not found or account is inactive.');
        }

        return $user;
    }

    /**
     * Require superadmin role.
     */
    public static function requireSuperadmin(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasRole($user, self::ROLE_SUPERADMIN)) {
            Response::forbidden('Superadmin role required.');
        }
        return $user;
    }

    /**
     * Require any FTW module role (petugas_medis, ehfs, or safety).
     */
    public static function requireFtwAccess(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_FTW_PETUGAS_MEDIS,
            self::ROLE_FTW_EHFS,
            self::ROLE_FTW_SAFETY,
        ])) {
            Response::forbidden('Fit to Work module access required.');
        }
        return $user;
    }

    /**
     * Require ftw_petugas_medis (or superadmin).
     */
    public static function requireFtwPetugasMedis(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_FTW_PETUGAS_MEDIS,
        ])) {
            Response::forbidden('Petugas Medis role required.');
        }
        return $user;
    }

    /**
     * Require ftw_petugas_medis OR ftw_safety (or superadmin).
     * Used for pekerja (worker) CRUD.
     */
    public static function requireFtwMedisOrSafety(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_FTW_PETUGAS_MEDIS,
            self::ROLE_FTW_SAFETY,
        ])) {
            Response::forbidden('Petugas Medis or Safety role required.');
        }
        return $user;
    }

    /**
     * Require ftw_petugas_medis OR ftw_ehfs (or superadmin).
     * Used for rekap (recapitulation) access.
     */
    public static function requireFtwMedisOrEhfs(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_FTW_PETUGAS_MEDIS,
            self::ROLE_FTW_EHFS,
        ])) {
            Response::forbidden('Petugas Medis or EHFS role required.');
        }
        return $user;
    }

    /**
     * Require any Inspeksi module role.
     */
    public static function requireInsAccess(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_INS_SUPERVISOR,
            self::ROLE_INS_INSPEKTOR,
            self::ROLE_INS_USER,
        ])) {
            Response::forbidden('Inspeksi module access required.');
        }
        return $user;
    }

    /**
     * Require ins_supervisor (or superadmin).
     */
    public static function requireInsSupervisor(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_INS_SUPERVISOR,
        ])) {
            Response::forbidden('Supervisor role required.');
        }
        return $user;
    }

    /**
     * Require ins_inspektor or above (supervisor, superadmin).
     */
    public static function requireInsInspektorUp(Request $request): array
    {
        $user = self::authenticate($request);
        if (!self::hasAnyRole($user, [
            self::ROLE_SUPERADMIN,
            self::ROLE_INS_SUPERVISOR,
            self::ROLE_INS_INSPEKTOR,
        ])) {
            Response::forbidden('Inspektor role or above required.');
        }
        return $user;
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    /**
     * Load a user by ID from the database, including their role names.
     *
     * @return array|null  User row with 'roles' => string[]
     */
    private static function loadUser(int $userId): ?array
    {
        // Load base user
        $user = Database::fetchOne(
            'SELECT user_id, nama_lengkap, email, password, is_active, created_at, updated_at
               FROM users
              WHERE user_id = ?',
            [$userId]
        );

        if (!$user) {
            return null;
        }

        // Load role names
        $roles = Database::fetchAll(
            'SELECT r.role_name, r.module
               FROM roles r
               JOIN user_roles ur ON ur.role_id = r.role_id
              WHERE ur.user_id = ?',
            [$userId]
        );

        $user['roles']   = array_column($roles, 'role_name');
        $user['modules'] = array_unique(array_column($roles, 'module'));

        return $user;
    }

    /**
     * Check if a user has a specific role.
     */
    private static function hasRole(array $user, string $role): bool
    {
        return in_array($role, $user['roles'] ?? [], true);
    }

    /**
     * Check if a user has at least one of the given roles.
     */
    private static function hasAnyRole(array $user, array $roles): bool
    {
        foreach ($roles as $role) {
            if (self::hasRole($user, $role)) {
                return true;
            }
        }
        return false;
    }
}
