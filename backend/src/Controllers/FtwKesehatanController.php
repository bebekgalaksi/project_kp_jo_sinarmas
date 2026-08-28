<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\FtwModels;

class FtwKesehatanController
{
    private FtwModels $ftwModels;

    public function __construct()
    {
        $this->ftwModels = new FtwModels();
    }

    public function index(Request $request): void
    {
        AuthMiddleware::requireFtwPetugasMedis($request);
        Response::json($this->ftwModels->getKesehatanList());
    }

    public function show(Request $request): void
    {
        AuthMiddleware::requireFtwPetugasMedis($request);
        
        $id = (int) $request->param('kesehatan_id');
        $kesehatan = $this->ftwModels->getKesehatanById($id);
        
        if (!$kesehatan) {
            Response::notFound('Kesehatan data not found');
        }
        
        Response::json($kesehatan);
    }

    public function getByPekerja(Request $request): void
    {
        AuthMiddleware::requireFtwPetugasMedis($request);
        
        $pekerjaId = (int) $request->param('pekerja_id');
        Response::json($this->ftwModels->getKesehatanByPekerjaId($pekerjaId));
    }

    public function store(Request $request): void
    {
        $user = AuthMiddleware::requireFtwPetugasMedis($request);
        $data = $request->all();

        // Normalize status_kondisi to uppercase to match DB values (FIT/UNFIT/MONITOR)
        if (isset($data['status_kondisi']) && is_string($data['status_kondisi'])) {
            $data['status_kondisi'] = strtoupper(trim($data['status_kondisi']));
        }

        $errors = Validator::make($data, [
            'pekerja_id'        => 'required|integer',
            'tekanan_darah'     => 'nullable|string|max:50',
            'romberg_test'      => 'nullable|string|max:50',
            'suhu'              => 'nullable|numeric',
            'nadi'              => 'nullable|integer',
            'spo2'              => 'nullable|integer',
            'penyakit_sekarang' => 'nullable|string',
            'riwayat_penyakit'  => 'nullable|string',
            'status_kondisi'    => 'required|string|in:FIT,UNFIT,MONITOR',
            'status_dilengkapi' => 'nullable|boolean',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        // Verify pekerja exists
        if (!$this->ftwModels->getPekerjaById((int)$data['pekerja_id'])) {
            Response::error('Pekerja not found', 404);
        }

        // The user creating the record is the petugas medis
        $kesehatan = $this->ftwModels->createKesehatan($data, $user['nama_lengkap']);
        
        if ($kesehatan) {
            Response::created($kesehatan);
        } else {
            Response::error('Failed to create kesehatan record', 500);
        }
    }

    public function update(Request $request): void
    {
        AuthMiddleware::requireFtwPetugasMedis($request);
        
        $id = (int) $request->param('kesehatan_id');
        $data = $request->all();

        // Normalize status_kondisi to uppercase to match DB values (FIT/UNFIT/MONITOR)
        if (isset($data['status_kondisi']) && is_string($data['status_kondisi'])) {
            $data['status_kondisi'] = strtoupper(trim($data['status_kondisi']));
        }

        $errors = Validator::make($data, [
            'pekerja_id'        => 'required|integer',
            'tekanan_darah'     => 'nullable|string|max:50',
            'romberg_test'      => 'nullable|string|max:50',
            'suhu'              => 'nullable|numeric',
            'nadi'              => 'nullable|integer',
            'spo2'              => 'nullable|integer',
            'penyakit_sekarang' => 'nullable|string',
            'riwayat_penyakit'  => 'nullable|string',
            'status_kondisi'    => 'required|string|in:FIT,UNFIT,MONITOR',
            'status_dilengkapi' => 'nullable|boolean',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->ftwModels->getKesehatanById($id)) {
            Response::notFound('Kesehatan data not found');
        }

        // Verify pekerja exists
        if (!$this->ftwModels->getPekerjaById((int)$data['pekerja_id'])) {
            Response::error('Pekerja not found', 404);
        }

        $kesehatan = $this->ftwModels->updateKesehatan($id, $data);
        
        if ($kesehatan) {
            Response::json($kesehatan);
        } else {
            Response::error('Failed to update kesehatan record', 500);
        }
    }

    public function destroy(Request $request): void
    {
        AuthMiddleware::requireFtwPetugasMedis($request);
        
        $id = (int) $request->param('kesehatan_id');
        
        if (!$this->ftwModels->getKesehatanById($id)) {
            Response::notFound('Kesehatan data not found');
        }

        if ($this->ftwModels->deleteKesehatan($id)) {
            Response::noContent();
        } else {
            Response::error('Failed to delete kesehatan record', 500);
        }
    }
}
