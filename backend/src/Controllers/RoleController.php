<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Middleware\AuthMiddleware;
use App\Models\RoleModel;

class RoleController
{
    private RoleModel $roleModel;

    public function __construct()
    {
        $this->roleModel = new RoleModel();
    }

    /**
     * GET /api/admin/roles
     */
    public function index(Request $request): void
    {
        AuthMiddleware::requireSuperadmin($request);
        
        $roles = $this->roleModel->getAllRoles();

        Response::json([
            'data' => $roles
        ]);
    }
}
