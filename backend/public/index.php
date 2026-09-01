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
use App\Modules\Inspeksi\LokasiController;
use App\Modules\Inspeksi\InspeksiController;
use App\Modules\Inspeksi\MaintenanceController;
use Dotenv\Dotenv;

// Load .env if present
$envFile = __DIR__ . '/../.env';
if (!file_exists($envFile)) {
    $envFile = __DIR__ . '/../../.env';
}
if (file_exists($envFile)) {
    $dotenv = Dotenv::createImmutable(dirname($envFile), basename($envFile));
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
if ($uri === '') {
    $uri = '/';
}

// 1. Static file serving for /static/inspeksi_temuan/...
if (str_starts_with($uri, '/static/inspeksi_temuan/')) {
    $filename = basename($uri);
    $filePath = __DIR__ . '/../inspeksi_temuan/' . $filename;
    if (file_exists($filePath) && is_file($filePath)) {
        $mime = mime_content_type($filePath) ?: 'application/octet-stream';
        header("Content-Type: {$mime}");
        header("Content-Length: " . filesize($filePath));
        readfile($filePath);
        exit;
    }
    Response::notFound("File");
}

try {
    // 2. Health check & Docs
    if (($method === 'GET' || $method === 'HEAD') && $uri === '/health') {
        Response::json([
            'status' => 'ok',
            'message' => 'Backend is running gracefully.'
        ]);
    }
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/docs' || $uri === '/docs/' || $uri === '/api/docs')) {
        DocsController::renderSwaggerUI();
    }
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/docs/openapi.json' || $uri === '/api/openapi.json')) {
        DocsController::renderOpenApiJson();
    }

    // 3. Auth Endpoints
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

    // 4. Admin User Management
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

    // 5. Fit to Work - Lookups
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

    // 6. Fit to Work - Pekerja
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

    // 7. Fit to Work - Kesehatan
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

    // 8. Fit to Work - Rekap
    if ($method === 'GET' && $uri === '/api/fittowork/rekap') {
        RekapController::listRekap($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/rekap/summary') {
        RekapController::rekapSummary($request);
    }

    // 9. Inspeksi - Lokasi
    if ($method === 'GET' && $uri === '/api/inspeksi/lokasi') {
        LokasiController::listLokasi($request);
    }
    if ($method === 'POST' && $uri === '/api/inspeksi/lokasi') {
        LokasiController::createLokasi($request);
    }
    if (preg_match('#^/api/inspeksi/lokasi/(\d+)$#', $uri, $m)) {
        $lokasiId = (int)$m[1];
        if ($method === 'GET') LokasiController::getLokasi($request, $lokasiId);
        if ($method === 'PUT') LokasiController::updateLokasi($request, $lokasiId);
        if ($method === 'DELETE') LokasiController::deleteLokasi($request, $lokasiId);
    }

    // 10. Inspeksi - Temuan Aliases
    if ($method === 'POST' && ($uri === '/api/add_inspeksi_temuan' || $uri === '/api/inspeksi/add_inspeksi_temuan')) {
        InspeksiController::addTemuan($request);
    }

    // 11. Inspeksi - Inspeksi Main
    if ($method === 'GET' && $uri === '/api/inspeksi/inspeksi') {
        InspeksiController::listInspeksi($request);
    }
    if ($method === 'POST' && $uri === '/api/inspeksi/inspeksi') {
        InspeksiController::createInspeksi($request);
    }
    if (preg_match('#^/api/inspeksi/inspeksi/(\d+)$#', $uri, $m)) {
        $inspeksiId = (int)$m[1];
        if ($method === 'GET') InspeksiController::getDetailInspeksi($request, $inspeksiId);
        if ($method === 'DELETE') InspeksiController::deleteInspeksi($request, $inspeksiId);
    }
    if (preg_match('#^/api/inspeksi/inspeksi/(\d+)/emergency-lamp$#', $uri, $m)) {
        if ($method === 'PUT') InspeksiController::saveEmergencyLamp($request, (int)$m[1]);
    }
    if (preg_match('#^/api/inspeksi/inspeksi/(\d+)/safety-shower$#', $uri, $m)) {
        if ($method === 'PUT') InspeksiController::saveSafetyShower($request, (int)$m[1]);
    }
    if (preg_match('#^/api/inspeksi/inspeksi/(\d+)/spill-kit$#', $uri, $m)) {
        if ($method === 'PUT') InspeksiController::saveSpillKit($request, (int)$m[1]);
    }
    if (preg_match('#^/api/inspeksi/inspeksi/(\d+)/temuan$#', $uri, $m)) {
        if ($method === 'POST') InspeksiController::addTemuan($request, (int)$m[1]);
    }
    if (preg_match('#^/api/inspeksi/inspeksi/(\d+)/maintenance$#', $uri, $m)) {
        if ($method === 'POST') MaintenanceController::createMaintenance($request, (int)$m[1]);
    }

    // 12. Inspeksi - Maintenance
    if ($method === 'GET' && $uri === '/api/inspeksi/maintenance') {
        MaintenanceController::listMaintenance($request);
    }
    if ($method === 'POST' && $uri === '/api/inspeksi/maintenance') {
        MaintenanceController::createMaintenance($request);
    }
    if (preg_match('#^/api/inspeksi/maintenance/(\d+)$#', $uri, $m)) {
        $maintId = (int)$m[1];
        if ($method === 'GET') MaintenanceController::getMaintenance($request, $maintId);
        if ($method === 'PUT') MaintenanceController::updateMaintenance($request, $maintId);
        if ($method === 'DELETE') MaintenanceController::deleteMaintenance($request, $maintId);
    }
    if (preg_match('#^/api/inspeksi/maintenance/(\d+)/status$#', $uri, $m)) {
        if ($method === 'PATCH' || $method === 'PUT') MaintenanceController::patchStatus($request, (int)$m[1]);
    }
    if (preg_match('#^/api/inspeksi/maintenance/(\d+)/upload_gambar$#', $uri, $m)) {
        if ($method === 'POST') MaintenanceController::uploadGambar($request, (int)$m[1]);
    }

    // 404 Route Not Found
    Response::error("Rute {$method} {$uri} tidak ditemukan.", 404, 'ERR_NOT_FOUND');

} catch (\Throwable $e) {
    error_log("Unhandled Exception at {$method} {$uri}: " . $e->getMessage() . "\n" . $e->getTraceAsString());
    Response::error("Terjadi kesalahan internal server: " . $e->getMessage(), 500, 'ERR_INTERNAL_SERVER');
}
