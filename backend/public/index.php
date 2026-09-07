<?php

require_once __DIR__ . '/../vendor/autoload.php';

use App\Core\Request;
use App\Core\Response;
use App\Core\DocsController;
use App\Modules\Shared\AuthController;
use App\Modules\Shared\UserController;
use App\Modules\FitToWork\LookupController;
use App\Modules\FitToWork\PekerjaController;
use App\Modules\FitToWork\KesehatanController;
use App\Modules\FitToWork\RekapController;
use Dotenv\Dotenv;

// Load .env if present
$envFile = __DIR__ . '/../.env';
if (!file_exists($envFile)) {
    $envFile = __DIR__ . '/../../.env';
}
if (file_exists($envFile)) {
    $dotenv = Dotenv::createUnsafeImmutable(dirname($envFile), basename($envFile));
    $dotenv->safeLoad();
}

// Global CORS headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
header('Access-Control-Max-Age: 86400');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$request = new Request();
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$uri = rtrim($uri, '/');
if (preg_match('#(/api(?:/.*)?|/health|/docs(?:/.*)?)#', $uri, $matches)) {
    $uri = $matches[1];
}
if ($uri === '') {
    $uri = '/';
}

try {
    // 1. Health check & Docs
    if (($method === 'GET' || $method === 'HEAD') && $uri === '/health') {
        Response::json([
            'status' => 'ok',
            'message' => 'Backend Fit to Work is running gracefully.'
        ]);
    }
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/docs' || $uri === '/docs/' || $uri === '/api/docs')) {
        DocsController::renderSwaggerUI();
    }
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/docs/openapi.json' || $uri === '/api/openapi.json')) {
        DocsController::renderOpenApiJson();
    }

    // 2. Auth Endpoints
    if ($method === 'POST' && $uri === '/api/auth/login') {
        AuthController::login($request);
    }
    if ($method === 'GET' && $uri === '/api/auth/me') {
        AuthController::me($request);
    }
    if ($method === 'POST' && $uri === '/api/auth/change-password') {
        AuthController::changePassword($request);
    }
    if ($method === 'PUT' && $uri === '/api/auth/profile') {
        AuthController::updateProfile($request);
    }

    // 3. Admin User Management
    if ($method === 'GET' && $uri === '/api/admin/users') {
        UserController::listUsers($request);
    }
    if ($method === 'POST' && $uri === '/api/admin/users') {
        UserController::createUser($request);
    }
    if (preg_match('#^/api/admin/users/(\d+)$#', $uri, $m)) {
        $userId = (int)$m[1];
        if ($method === 'GET') UserController::getUser($request, $userId);
        if ($method === 'PUT') UserController::updateUser($request, $userId);
        if ($method === 'DELETE') UserController::deleteUser($request, $userId);
    }

    // 4. Fit to Work - Lookups
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/asal') {
        LookupController::getAsal($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/karyawan') {
        LookupController::getKaryawan($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/vendor') {
        LookupController::getVendor($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/pekerjaan') {
        LookupController::getPekerjaan($request);
    }

    // 5. Fit to Work - Pekerja
    if ($method === 'GET' && $uri === '/api/fittowork/pekerja/template') {
        PekerjaController::downloadTemplate($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/pekerja/import') {
        PekerjaController::importPekerja($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/pekerja') {
        PekerjaController::listPekerja($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/pekerja') {
        PekerjaController::createPekerja($request);
    }
    if (preg_match('#^/api/fittowork/pekerja/(\d+)$#', $uri, $m)) {
        $pekerjaId = (int)$m[1];
        if ($method === 'GET') PekerjaController::getPekerja($request, $pekerjaId);
        if ($method === 'PUT') PekerjaController::updatePekerja($request, $pekerjaId);
        if ($method === 'DELETE') PekerjaController::deletePekerja($request, $pekerjaId);
    }

    // 6. Fit to Work - Kesehatan
    if ($method === 'GET' && $uri === '/api/fittowork/kesehatan') {
        KesehatanController::listKesehatan($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/kesehatan') {
        KesehatanController::createKesehatan($request);
    }
    if (preg_match('#^/api/fittowork/kesehatan/pekerja/(\d+)$#', $uri, $m)) {
        if ($method === 'GET') KesehatanController::getByPekerja($request, (int)$m[1]);
    }
    if (preg_match('#^/api/fittowork/kesehatan/(\d+)$#', $uri, $m)) {
        $kesehatanId = (int)$m[1];
        if ($method === 'GET') KesehatanController::getKesehatan($request, $kesehatanId);
        if ($method === 'PUT') KesehatanController::updateKesehatan($request, $kesehatanId);
        if ($method === 'DELETE') KesehatanController::deleteKesehatan($request, $kesehatanId);
    }

    // 7. Fit to Work - Rekap
    if ($method === 'GET' && $uri === '/api/fittowork/rekap') {
        RekapController::listRekap($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/rekap/summary') {
        RekapController::rekapSummary($request);
    }

    // 404 Route Not Found
    Response::error("Rute {$method} {$uri} tidak ditemukan.", 404, 'ERR_NOT_FOUND');

} catch (\Throwable $e) {
    error_log("Unhandled Exception at {$method} {$uri}: " . $e->getMessage() . "\n" . $e->getTraceAsString());
    $isDev = in_array(strtolower(getenv('APP_ENV') ?: 'production'), ['local', 'development', 'dev'], true);
    $msg = $isDev ? ("Terjadi kesalahan internal server: " . $e->getMessage()) : "Terjadi kesalahan internal pada server. Silakan hubungi administrator.";
    Response::error($msg, 500, 'ERR_INTERNAL_SERVER');
}
