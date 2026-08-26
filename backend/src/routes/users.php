<?php

declare(strict_types=1);

use App\Controllers\UserController;
use App\Controllers\RoleController;

/** @var \App\Core\Router $router */

$router->get('/api/admin/users',          [UserController::class, 'index']);
$router->post('/api/admin/users',         [UserController::class, 'store']);
$router->get('/api/admin/users/{user_id}',    [UserController::class, 'show']);
$router->put('/api/admin/users/{user_id}',    [UserController::class, 'update']);
$router->delete('/api/admin/users/{user_id}', [UserController::class, 'destroy']);

$router->get('/api/admin/roles',          [RoleController::class, 'index']);
