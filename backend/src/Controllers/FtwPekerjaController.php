<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\FtwModels;

class FtwPekerjaController
{
    private FtwModels $ftwModels;

    public function __construct()
    {
        $this->ftwModels = new FtwModels();
    }

    public function index(Request $request): void
    {
        AuthMiddleware::requireFtwMedisOrSafety($request);
        
        $filters = ['search' => $request->query('search', '')];
        $pekerja = $this->ftwModels->getPekerjaList($filters);
        
        Response::json($pekerja);
    }

    public function show(Request $request): void
    {
        AuthMiddleware::requireFtwMedisOrSafety($request);
        
        $id = (int) $request->param('pekerja_id');
        $pekerja = $this->ftwModels->getPekerjaById($id);
        
        if (!$pekerja) {
            Response::notFound('Pekerja not found');
        }
        
        Response::json($pekerja);
    }

    public function store(Request $request): void
    {
        $user = AuthMiddleware::requireFtwMedisOrSafety($request);
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'nama_pekerja'        => 'required|string|max:150',
            'umur'                => 'nullable|integer',
            'asal_id'             => 'nullable|integer',
            'karyawan_id'         => 'nullable|integer',
            'vendor_id'           => 'nullable|integer',
            'nama_pekerjaan'      => 'nullable|string',
            'pekerjaan_id'        => 'nullable|integer',
            'deskripsi_pekerjaan' => 'nullable|string',
            'area_kerja'          => 'nullable|string',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        // The user creating the worker is recorded as nama_safety
        $pekerja = $this->ftwModels->createPekerja($data, $user['nama_lengkap']);
        
        if ($pekerja) {
            Response::created($pekerja);
        } else {
            Response::error('Failed to create pekerja', 500);
        }
    }

    public function update(Request $request): void
    {
        AuthMiddleware::requireFtwMedisOrSafety($request);
        
        $id = (int) $request->param('pekerja_id');
        $data = $request->all();
        
        $existing = $this->ftwModels->getPekerjaById($id);
        
        if (!$existing) {
            Response::notFound('Pekerja not found');
        }
        
        // Merge partial payloads over the existing record (PATCH-like semantics)
        $data = array_merge($existing, $data);
        
        $errors = Validator::make($data, [
            'nama_pekerja'        => 'required|string|max:150',
            'umur'                => 'nullable|integer',
            'asal_id'             => 'nullable|integer',
            'karyawan_id'         => 'nullable|integer',
            'vendor_id'           => 'nullable|integer',
            'nama_pekerjaan'      => 'nullable|string',
            'pekerjaan_id'        => 'nullable|integer',
            'deskripsi_pekerjaan' => 'nullable|string',
            'area_kerja'          => 'nullable|string',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        $pekerja = $this->ftwModels->updatePekerja($id, $data);
        
        if ($pekerja) {
            Response::json($pekerja);
        } else {
            Response::error('Failed to update pekerja', 500);
        }
    }

    public function destroy(Request $request): void
    {
        AuthMiddleware::requireFtwMedisOrSafety($request);
        
        $id = (int) $request->param('pekerja_id');
        
        if (!$this->ftwModels->getPekerjaById($id)) {
            Response::notFound('Pekerja not found');
        }

        // Check if there are related health records. If there are, it will fail due to FK constraints.
        // We let the Database try and catch the exception if needed, or we just execute it.
        // In the original, it didn't do a manual check.
        try {
            if ($this->ftwModels->deletePekerja($id)) {
                Response::noContent();
            } else {
                Response::error('Failed to delete pekerja', 500);
            }
        } catch (\PDOException $e) {
            Response::error('Cannot delete pekerja because they have related health records.', 400);
        }
    }
}
