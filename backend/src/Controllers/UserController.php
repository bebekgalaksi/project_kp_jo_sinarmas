<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\UserModel;

class UserController
{
    private UserModel $userModel;

    public function __construct()
    {
        $this->userModel = new UserModel();
    }

    /**
     * GET /api/admin/users
     */
    public function index(Request $request): void
    {
        AuthMiddleware::requireSuperadmin($request);
        
        $users = $this->userModel->getAllUsers();
        
        // Remove passwords from response
        foreach ($users as &$user) {
            unset($user['password']);
        }
        
        $page = (int) ($request->query('page', 1));
        $size = (int) ($request->query('size', 10));
        $search = $request->query('search', '');
        
        if ($search !== '') {
            $search = strtolower($search);
            $users = array_filter($users, function($user) use ($search) {
                return str_contains(strtolower($user['nama_lengkap']), $search) || 
                       str_contains(strtolower($user['email'] ?? ''), $search);
            });
            $users = array_values($users); // re-index
        }
        
        $total = count($users);
        $offset = ($page - 1) * $size;
        $paginatedUsers = array_slice($users, $offset, $size);

        Response::json([
            'data' => $paginatedUsers,
            'total' => $total,
            'page' => $page,
            'size' => $size
        ]);
    }

    /**
     * GET /api/admin/users/{user_id}
     */
    public function show(Request $request): void
    {
        AuthMiddleware::requireSuperadmin($request);
        
        $userId = (int) $request->param('user_id');
        $user = $this->userModel->getById($userId);
        
        if (!$user) {
            Response::notFound('User not found');
        }
        
        unset($user['password']);
        Response::json($user);
    }

    /**
     * POST /api/admin/users
     */
    public function store(Request $request): void
    {
        AuthMiddleware::requireSuperadmin($request);
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'nama_lengkap' => 'required|string|max:150',
            'email'        => 'nullable|email|max:150',
            'password'     => 'required|string|min:3',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        // Check if name is taken
        if ($this->userModel->getByNamaLengkap($data['nama_lengkap'])) {
            Response::error('Nama Lengkap already exists', 400);
        }

        $roles = $data['roles'] ?? [];
        // If roles is missing from request but single 'role' is provided
        if (empty($roles) && !empty($data['role'])) {
            $roles = [$data['role']];
        }
        
        if (!is_array($roles)) {
            Response::error('Roles must be an array of strings', 400);
        }

        $user = $this->userModel->createUser($data, $roles);
        
        if ($user) {
            unset($user['password']);
            // Add single role to response for backward compatibility
            if (!isset($user['role']) && !empty($user['roles'])) {
                $user['role'] = $user['roles'][0];
            }
            Response::created(['detail' => 'User created successfully', 'data' => $user]);
        } else {
            Response::error('Failed to create user', 500);
        }
    }

    /**
     * PUT /api/admin/users/{user_id}
     */
    public function update(Request $request): void
    {
        AuthMiddleware::requireSuperadmin($request);
        
        $userId = (int) $request->param('user_id');
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'nama_lengkap' => 'required|string|max:150',
            'email'        => 'nullable|email|max:150',
            'password'     => 'nullable|string|min:3', // optional on update
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        // Check if user exists
        $existing = $this->userModel->getById($userId);
        if (!$existing) {
            Response::notFound('User not found');
        }

        // Check if new name is taken by someone else
        $conflict = $this->userModel->getByNamaLengkap($data['nama_lengkap']);
        if ($conflict && $conflict['user_id'] !== $userId) {
            Response::error('Nama Lengkap already exists', 400);
        }

        $roles = $data['roles'] ?? [];
        // If roles is missing from request but single 'role' is provided
        if (empty($roles) && !empty($data['role'])) {
            $roles = [$data['role']];
        }
        
        if (!is_array($roles)) {
            Response::error('Roles must be an array of strings', 400);
        }

        $user = $this->userModel->updateUser($userId, $data, $roles);
        
        if ($user) {
            unset($user['password']);
            // Add single role to response for backward compatibility
            if (!isset($user['role']) && !empty($user['roles'])) {
                $user['role'] = $user['roles'][0];
            }
            Response::json(['detail' => 'User updated successfully', 'data' => $user]);
        } else {
            Response::error('Failed to update user', 500);
        }
    }

    /**
     * DELETE /api/admin/users/{user_id}
     */
    public function destroy(Request $request): void
    {
        // Require superadmin role and we also check they can't delete themselves
        $currentUser = AuthMiddleware::requireSuperadmin($request);
        
        $userId = (int) $request->param('user_id');
        
        if ($userId === (int)$currentUser['user_id']) {
            Response::error('You cannot delete your own account', 400);
        }

        if (!$this->userModel->getById($userId)) {
            Response::notFound('User not found');
        }

        if ($this->userModel->deleteUser($userId)) {
            Response::noContent();
        } else {
            Response::error('Failed to delete user', 500);
        }
    }
}
