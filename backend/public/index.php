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
use App\Modules\FitToWork\AntreanKesehatanController;
use App\Modules\FitToWork\RekapController;
use App\Modules\FitToWork\MasterDataController;
use Dotenv\Dotenv;
use App\Core\Env;
use App\Core\Constants;

// Initialize & load environment variables via phpdotenv
Env::load();

// Set default timezone aplikasi ke WIB (Asia/Jakarta / GMT+7)
date_default_timezone_set(Constants::APP_TIMEZONE);

// Global CORS headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
header('Access-Control-Expose-Headers: Content-Disposition, X-Server-Date');
header('Access-Control-Max-Age: 86400');
header('X-Server-Date: ' . date('Y-m-d'));

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$request = new Request();
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

// The app can be deployed under a subpath (e.g. /ehfs or /ehfs/fittowork). Strip that
// base path so route matching always sees the canonical '/api/...' paths.
// Configure via APP_BASE_PATH in .env (empty = served from domain root).
$basePath = rtrim((string) Env::get('APP_BASE_PATH', ''), '/');
if (str_starts_with($uri, '/ehfs/fittowork')) {
    $uri = substr($uri, strlen('/ehfs/fittowork'));
} elseif (str_starts_with($uri, '/ehfs')) {
    $uri = substr($uri, strlen('/ehfs'));
} elseif ($basePath !== '' && str_starts_with($uri, $basePath)) {
    $uri = substr($uri, strlen($basePath));
}

$uri = rtrim($uri, '/');
if ($uri === '') {
    $uri = '/';
}

try {
    // 1. Health check & Docs (docs_routes_patched)
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/health' || $uri === '/api/health')) {
        Response::json([
            'status' => 'ok',
            'message' => 'Backend Fit to Work is running gracefully.'
        ]);
    }
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/docs' || $uri === '/docs/' || $uri === '/api/docs' || $uri === '/api/docs/')) {
        DocsController::renderSwaggerUI();
    }
    if (($method === 'GET' || $method === 'HEAD') && ($uri === '/docs/openapi.json' || $uri === '/api/openapi.json' || $uri === '/api/docs/openapi.json')) {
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
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/all') {
        LookupController::getAllLookups($request);
    }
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
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/safety') {
        LookupController::getSafetyUsers($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/medis') {
        LookupController::getPetugasMedisUsers($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/lookup/area') {
        LookupController::getAreaKerja($request);
    }

    // 5. Fit to Work - Pekerja
    if ($method === 'GET' && $uri === '/api/fittowork/pekerja') {
        PekerjaController::listPekerja($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/pekerja') {
        PekerjaController::createPekerja($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/pekerja/template') {
        PekerjaController::downloadTemplate($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/pekerja/import') {
        PekerjaController::importPekerja($request);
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
    if (preg_match('#^/api/fittowork/kesehatan/(?:pekerja|riwayat)/(\d+)$#', $uri, $m)) {
        if ($method === 'GET') KesehatanController::getByPekerja($request, (int)$m[1]);
    }
    if (preg_match('#^/api/fittowork/kesehatan/(\d+)$#', $uri, $m)) {
        $kesehatanId = (int)$m[1];
        if ($method === 'GET') KesehatanController::getKesehatan($request, $kesehatanId);
        if ($method === 'PUT') KesehatanController::updateKesehatan($request, $kesehatanId);
        if ($method === 'DELETE') KesehatanController::deleteKesehatan($request, $kesehatanId);
    }

    // 7. Fit to Work - Antrean Kesehatan
    // Catatan: rute literal (/scope-options, /template, /import) didaftarkan
    // SEBELUM rute regex /antrean/{id} agar tidak tertelan sebagai id.
    if ($method === 'GET' && $uri === '/api/fittowork/antrean') {
        AntreanKesehatanController::listAntrean($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/antrean/summary') {
        AntreanKesehatanController::summaryAntrean($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/antrean/scope-options') {
        AntreanKesehatanController::scopeOptions($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/antrean/template') {
        AntreanKesehatanController::downloadTemplate($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/antrean') {
        AntreanKesehatanController::createAntrean($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/antrean/import') {
        AntreanKesehatanController::importAntrean($request);
    }
    if ($method === 'DELETE' && $uri === '/api/fittowork/antrean/reset') {
        AntreanKesehatanController::resetAntrean($request);
    }
    if (preg_match('#^/api/fittowork/antrean/(\d+)$#', $uri, $m)) {
        if ($method === 'DELETE') AntreanKesehatanController::deleteAntrean($request, (int)$m[1]);
    }

    // 8. Fit to Work - Rekap
    if ($method === 'GET' && $uri === '/api/fittowork/rekap') {
        RekapController::listRekap($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/rekap/export') {
        RekapController::exportRekap($request);
    }
    if ($method === 'GET' && ($uri === '/api/fittowork/rekap/export-kartu' || $uri === '/api/fittowork/rekap/export/kartu')) {
        RekapController::exportRekapKartu($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/rekap/summary') {
        RekapController::rekapSummary($request);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/rekap/dates') {
        RekapController::rekapDates($request);
    }

    // 8. Fit to Work - Master Data (Vendor & Tipe Karyawan)
    if ($method === 'GET' && $uri === '/api/fittowork/master/vendor') {
        MasterDataController::listVendors($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/master/vendor') {
        MasterDataController::createVendor($request);
    }
    if (preg_match('#^/api/fittowork/master/vendor/(\d+)$#', $uri, $m)) {
        $vendorId = (int)$m[1];
        if ($method === 'PUT') MasterDataController::updateVendor($request, $vendorId);
        if ($method === 'DELETE') MasterDataController::deleteVendor($request, $vendorId);
    }
    if ($method === 'GET' && $uri === '/api/fittowork/master/karyawan') {
        MasterDataController::listKaryawan($request);
    }
    if ($method === 'POST' && $uri === '/api/fittowork/master/karyawan') {
        MasterDataController::createKaryawan($request);
    }
    if (preg_match('#^/api/fittowork/master/karyawan/(\d+)$#', $uri, $m)) {
        $karyawanId = (int)$m[1];
        if ($method === 'PUT') MasterDataController::updateKaryawan($request, $karyawanId);
        if ($method === 'DELETE') MasterDataController::deleteKaryawan($request, $karyawanId);
    }

    // 404 Route Not Found
    Response::error("Rute {$method} {$uri} tidak ditemukan.", 404, 'ERR_NOT_FOUND');

} catch (\Throwable $e) {
    // Detail exception hanya ke log server; respons ke client dibuat generik
    // agar tidak membocorkan path, query, atau struktur internal.
    error_log("Unhandled Exception at {$method} {$uri}: " . $e->getMessage() . "\n" . $e->getTraceAsString());

    $debug = (string) Env::get('APP_DEBUG', '') === '1';
    $message = $debug
        ? ("Terjadi kesalahan internal server: " . $e->getMessage())
        : "Terjadi kesalahan internal server. Silakan hubungi administrator.";

    Response::error($message, 500, 'ERR_INTERNAL_SERVER');
}
