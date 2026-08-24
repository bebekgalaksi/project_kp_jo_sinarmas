<?php

declare(strict_types=1);

use App\Controllers\InsLokasiController;
use App\Controllers\InsInspeksiController;
use App\Controllers\InsMaintenanceController;

/** @var \App\Core\Router $router */

// ---------------------------------------------------------------------------
// Lokasi Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/inspeksi/lokasi',         [InsLokasiController::class, 'index']);
$router->post('/api/inspeksi/lokasi',        [InsLokasiController::class, 'store']);
$router->get('/api/inspeksi/lokasi/{lokasi_id}',    [InsLokasiController::class, 'show']);
$router->put('/api/inspeksi/lokasi/{lokasi_id}',    [InsLokasiController::class, 'update']);
$router->delete('/api/inspeksi/lokasi/{lokasi_id}', [InsLokasiController::class, 'destroy']);

// ---------------------------------------------------------------------------
// Inspeksi Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/inspeksi/inspeksi',         [InsInspeksiController::class, 'index']);
$router->post('/api/inspeksi/inspeksi',        [InsInspeksiController::class, 'store']);
$router->get('/api/inspeksi/inspeksi/{inspeksi_id}',    [InsInspeksiController::class, 'show']);
$router->delete('/api/inspeksi/inspeksi/{inspeksi_id}', [InsInspeksiController::class, 'destroy']);

// Checklist Endpoints (dynamic based on type)
$router->put('/api/inspeksi/inspeksi/{inspeksi_id}/{type}', [InsInspeksiController::class, 'updateChecklist']);

// Temuan Endpoints
$router->post('/api/inspeksi/inspeksi/{inspeksi_id}/temuan', [InsInspeksiController::class, 'addTemuan']);
$router->post('/api/inspeksi/add_inspeksi_temuan',  [InsInspeksiController::class, 'addTemuan']); // Legacy support

// Create Maintenance from Inspeksi
$router->post('/api/inspeksi/inspeksi/{inspeksi_id}/maintenance', [InsMaintenanceController::class, 'store']);

// ---------------------------------------------------------------------------
// Maintenance Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/inspeksi/maintenance',                    [InsMaintenanceController::class, 'index']);
$router->post('/api/inspeksi/maintenance',                   [InsMaintenanceController::class, 'store']);
$router->get('/api/inspeksi/maintenance/{maintenance_id}',               [InsMaintenanceController::class, 'show']);
$router->put('/api/inspeksi/maintenance/{maintenance_id}',               [InsMaintenanceController::class, 'update']);
$router->patch('/api/inspeksi/maintenance/{maintenance_id}/status',      [InsMaintenanceController::class, 'updateStatus']);
$router->post('/api/inspeksi/maintenance/{maintenance_id}/upload_gambar',[InsMaintenanceController::class, 'uploadGambar']);
$router->delete('/api/inspeksi/maintenance/{maintenance_id}',            [InsMaintenanceController::class, 'destroy']);
