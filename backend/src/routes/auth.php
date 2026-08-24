<?php

declare(strict_types=1);

use App\Controllers\AuthController;

/** @var \App\Core\Router $router */

$router->post('/api/auth/login',           [AuthController::class, 'login']);
$router->get('/api/auth/me',               [AuthController::class, 'me']);
$router->put('/api/auth/profile',          [AuthController::class, 'updateProfile']);
$router->post('/api/auth/change-password', [AuthController::class, 'changePassword']);
