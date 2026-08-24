<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\InsModels;

class InsLokasiController
{
    private InsModels $insModels;

    public function __construct()
    {
        $this->insModels = new InsModels();
    }

    public function index(Request $request): void
    {
        AuthMiddleware::requireInsAccess($request);
        Response::json($this->insModels->getLokasiList());
    }

    public function show(Request $request): void
    {
        AuthMiddleware::requireInsAccess($request);
        
        $id = (int) $request->param('lokasi_id');
        $lokasi = $this->insModels->getLokasiById($id);
        
        if (!$lokasi) {
            Response::notFound('Lokasi not found');
        }
        
        Response::json($lokasi);
    }

    public function store(Request $request): void
    {
        AuthMiddleware::requireInsSupervisor($request);
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'id_lokasi'     => 'required|string|max:50',
            'nama_lokasi'   => 'required|string|max:255',
            'detail_lokasi' => 'nullable|string',
            'jenis_lokasi'  => 'nullable|string',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        $lokasi = $this->insModels->createLokasi($data);
        
        if ($lokasi) {
            Response::created($lokasi);
        } else {
            Response::error('Failed to create lokasi', 500);
        }
    }

    public function update(Request $request): void
    {
        AuthMiddleware::requireInsSupervisor($request);
        
        $id = (int) $request->param('lokasi_id');
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'id_lokasi'     => 'required|string|max:50',
            'nama_lokasi'   => 'required|string|max:255',
            'detail_lokasi' => 'nullable|string',
            'jenis_lokasi'  => 'nullable|string',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->insModels->getLokasiById($id)) {
            Response::notFound('Lokasi not found');
        }

        $lokasi = $this->insModels->updateLokasi($id, $data);
        
        if ($lokasi) {
            Response::json($lokasi);
        } else {
            Response::error('Failed to update lokasi', 500);
        }
    }

    public function destroy(Request $request): void
    {
        AuthMiddleware::requireInsSupervisor($request);
        
        $id = (int) $request->param('lokasi_id');
        
        if (!$this->insModels->getLokasiById($id)) {
            Response::notFound('Lokasi not found');
        }

        try {
            if ($this->insModels->deleteLokasi($id)) {
                Response::noContent();
            } else {
                Response::error('Failed to delete lokasi', 500);
            }
        } catch (\PDOException $e) {
            Response::error('Cannot delete lokasi because it is referenced by inspections.', 400);
        }
    }
}
