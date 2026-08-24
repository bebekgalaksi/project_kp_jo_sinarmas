<?php

declare(strict_types=1);

use App\Controllers\FtwLookupController;
use App\Controllers\FtwPekerjaController;
use App\Controllers\FtwKesehatanController;
use App\Controllers\FtwRekapController;

/** @var \App\Core\Router $router */

// ---------------------------------------------------------------------------
// Lookup Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/fittowork/lookup/asal',      [FtwLookupController::class, 'getAsal']);
$router->get('/api/fittowork/lookup/karyawan',  [FtwLookupController::class, 'getKaryawan']);
$router->get('/api/fittowork/lookup/vendor',    [FtwLookupController::class, 'getVendor']);
$router->get('/api/fittowork/lookup/pekerjaan', [FtwLookupController::class, 'getPekerjaan']);

// ---------------------------------------------------------------------------
// Pekerja Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/fittowork/pekerja',          [FtwPekerjaController::class, 'index']);
$router->post('/api/fittowork/pekerja',         [FtwPekerjaController::class, 'store']);
$router->get('/api/fittowork/pekerja/{pekerja_id}',     [FtwPekerjaController::class, 'show']);
$router->put('/api/fittowork/pekerja/{pekerja_id}',     [FtwPekerjaController::class, 'update']);
$router->delete('/api/fittowork/pekerja/{pekerja_id}',  [FtwPekerjaController::class, 'destroy']);

// ---------------------------------------------------------------------------
// Kesehatan Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/fittowork/kesehatan',              [FtwKesehatanController::class, 'index']);
$router->post('/api/fittowork/kesehatan',             [FtwKesehatanController::class, 'store']);
$router->get('/api/fittowork/kesehatan/{kesehatan_id}',         [FtwKesehatanController::class, 'show']);
$router->put('/api/fittowork/kesehatan/{kesehatan_id}',         [FtwKesehatanController::class, 'update']);
$router->delete('/api/fittowork/kesehatan/{kesehatan_id}',      [FtwKesehatanController::class, 'destroy']);
$router->get('/api/fittowork/kesehatan/pekerja/{pekerja_id}', [FtwKesehatanController::class, 'getByPekerja']);

// ---------------------------------------------------------------------------
// Rekap Endpoints
// ---------------------------------------------------------------------------
$router->get('/api/fittowork/rekap',         [FtwRekapController::class, 'index']);
$router->get('/api/fittowork/rekap/summary', [FtwRekapController::class, 'summary']);
