<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Core\JwtHelper;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\UserModel;

class AuthController
{
    private UserModel $userModel;

    public function __construct()
    {
        $this->userModel = new UserModel();
    }

    /**
     * POST /api/auth/login
     */
    public function login(Request $request): void
    {
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'nama_lengkap' => 'required|string',
            'password'     => 'required|string',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        $user = $this->userModel->getByNamaLengkap($data['nama_lengkap']);

        // Check if user exists and password matches (plaintext comparison as in original Python code)
        if (!$user || $user['password'] !== $data['password']) {
            Response::error('Incorrect nama_lengkap or password', 400);
        }

        if (!$user['is_active']) {
            Response::error('Inactive user', 400);
        }

        // Generate JWT
        $payload = [
            'sub'     => (string) $user['user_id'],
            'roles'   => $user['roles'],
            'modules' => $user['modules']
        ];
        
        $token = JwtHelper::encode($payload);

        // Remove password from response
        unset($user['password']);

        // Return exact shape expected by React frontend
        Response::json([
            'access_token' => $token,
            'token_type'   => 'bearer',
            'user'         => $user
        ]);
    }

    /**
     * GET /api/auth/me
     */
    public function me(Request $request): void
    {
        $user = AuthMiddleware::authenticate($request);
        
        // Remove password from response
        unset($user['password']);
        
        Response::json($user);
    }

    /**
     * PUT /api/auth/profile
     */
    public function updateProfile(Request $request): void
    {
        $user = AuthMiddleware::authenticate($request);
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'nama_lengkap' => 'required|string|max:150',
            'email'        => 'nullable|email|max:150',
            'password'     => 'nullable|string|min:3',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        // Verify if new nama_lengkap or email is already taken by another user
        $existingUser = $this->userModel->getByNamaLengkap($data['nama_lengkap']);
        if ($existingUser && $existingUser['user_id'] !== $user['user_id']) {
            Response::error('Nama Lengkap already exists', 400);
        }

        $success = $this->userModel->updateProfile(
            $user['user_id'], 
            $data['nama_lengkap'], 
            $data['email'] ?? null,
            $data['password'] ?? null
        );

        if ($success) {
            $updatedUser = $this->userModel->getById($user['user_id']);
            unset($updatedUser['password']);
            Response::json($updatedUser);
        } else {
            Response::error('Failed to update profile', 500);
        }
    }

    /**
     * POST /api/auth/change-password
     */
    public function changePassword(Request $request): void
    {
        $user = AuthMiddleware::authenticate($request);
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'current_password' => 'required|string',
            'new_password'     => 'required|string|min:3',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        // Check current password
        if ($user['password'] !== $data['current_password']) {
            Response::error('Incorrect current password', 400);
        }

        $success = $this->userModel->updatePassword(
            $user['user_id'], 
            $data['new_password']
        );

        if ($success) {
            Response::json(['message' => 'Password updated successfully']);
        } else {
            Response::error('Failed to update password', 500);
        }
    }
}
