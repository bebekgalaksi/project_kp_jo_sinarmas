<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Helpers\FileUpload;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\InsModels;

class InsMaintenanceController
{
    private InsModels $insModels;

    public function __construct()
    {
        $this->insModels = new InsModels();
    }

    public function index(Request $request): void
    {
        AuthMiddleware::requireInsAccess($request);
        
        $filters = [
            'status_maintenance' => $request->query('status_maintenance'),
        ];
        
        $maintenance = $this->insModels->getMaintenanceList($filters);
        Response::json(['data' => $maintenance]);
    }

    public function show(Request $request): void
    {
        AuthMiddleware::requireInsAccess($request);
        
        $id = (int) $request->param('maintenance_id');
        $maintenance = $this->insModels->getMaintenanceById($id);
        
        if (!$maintenance) {
            Response::notFound('Maintenance record not found');
        }
        
        Response::json($maintenance);
    }

    public function store(Request $request): void
    {
        $user = AuthMiddleware::requireInsInspektorUp($request);
        
        // This endpoint supports two ways to create maintenance:
        // 1. Direct POST to /api/inspeksi/maintenance (data in body)
        // 2. POST to /api/inspeksi/inspeksi/{id}/maintenance (inspeksi_id in URL)
        
        $data = $request->all();
        $routeId = $request->param('id');
        
        if ($routeId !== null) {
            $data['inspeksi_id'] = (int) $routeId;
        }
        
        $errors = Validator::make($data, [
            'inspeksi_id'         => 'required|integer',
            'tanggal_perbaikan'   => 'nullable|date',
            'waktu_perbaikan'     => 'nullable|string',
            'tindakan_perbaikan'  => 'nullable|string',
            'nama_petugas'        => 'nullable|string',
            'status_maintenance'  => 'nullable|string|in:Belum diperbaiki,Sudah diperbaiki',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->insModels->getInspeksiById((int)$data['inspeksi_id'])) {
            Response::error('Inspeksi not found', 404);
        }

        // Check if maintenance already exists for this inspection
        $existing = $this->insModels->getMaintenanceByInspeksiId((int)$data['inspeksi_id']);
        if ($existing) {
            Response::error('Maintenance record already exists for this inspection', 400);
        }

        $maintenance = $this->insModels->createMaintenance($data, (int)$user['user_id']);
        
        if ($maintenance) {
            Response::created($maintenance);
        } else {
            Response::error('Failed to create maintenance record', 500);
        }
    }

    public function update(Request $request): void
    {
        AuthMiddleware::requireInsInspektorUp($request);
        
        $id = (int) $request->param('maintenance_id');
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'tanggal_perbaikan'   => 'nullable|date',
            'waktu_perbaikan'     => 'nullable|string',
            'tindakan_perbaikan'  => 'nullable|string',
            'nama_petugas'        => 'nullable|string',
            'status_maintenance'  => 'nullable|string|in:Belum diperbaiki,Sudah diperbaiki',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->insModels->getMaintenanceById($id)) {
            Response::notFound('Maintenance record not found');
        }

        $maintenance = $this->insModels->updateMaintenance($id, $data);
        
        if (isset($data['status_maintenance'])) {
            $this->insModels->updateMaintenanceStatus($id, $data['status_maintenance']);
            // Refetch
            $maintenance = $this->insModels->getMaintenanceById($id);
        }
        
        if ($maintenance) {
            Response::json($maintenance);
        } else {
            Response::error('Failed to update maintenance record', 500);
        }
    }

    public function updateStatus(Request $request): void
    {
        AuthMiddleware::requireInsInspektorUp($request);
        
        $id = (int) $request->param('maintenance_id');
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'status_maintenance' => 'required|string|in:Belum diperbaiki,Sudah diperbaiki',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->insModels->getMaintenanceById($id)) {
            Response::notFound('Maintenance record not found');
        }

        $maintenance = $this->insModels->updateMaintenanceStatus($id, $data['status_maintenance']);
        
        if ($maintenance) {
            Response::json($maintenance);
        } else {
            Response::error('Failed to update maintenance status', 500);
        }
    }

    public function uploadGambar(Request $request): void
    {
        AuthMiddleware::requireInsInspektorUp($request);
        
        $id = (int) $request->param('maintenance_id');
        $maintenance = $this->insModels->getMaintenanceById($id);
        
        if (!$maintenance) {
            Response::notFound('Maintenance record not found');
        }

        if (!$request->isMultipart()) {
            Response::error('Request must be multipart/form-data', 400);
        }

        $fileEntry = $request->file('hasil_gambar') ?? $request->file('file');
        if (!$fileEntry || $fileEntry['error'] === UPLOAD_ERR_NO_FILE) {
            Response::error('Hasil gambar (file) is required', 400);
        }

        // Save new file
        $filename = FileUpload::save($fileEntry, 'maintenance');
        
        // Update DB
        if ($this->insModels->updateMaintenancePhoto($id, $filename)) {
            // Delete old file if exists
            if (!empty($maintenance['hasil_gambar'])) {
                FileUpload::delete($maintenance['hasil_gambar']);
            }
            
            Response::json($this->insModels->getMaintenanceById($id));
        } else {
            // Rollback file upload if DB fails
            FileUpload::delete($filename);
            Response::error('Failed to update maintenance photo in database', 500);
        }
    }

    public function destroy(Request $request): void
    {
        AuthMiddleware::requireInsSupervisor($request);
        
        $id = (int) $request->param('maintenance_id');
        $maintenance = $this->insModels->getMaintenanceById($id);
        
        if (!$maintenance) {
            Response::notFound('Maintenance record not found');
        }

        // Delete photo
        if (!empty($maintenance['bukti_gambar'])) {
            FileUpload::delete($maintenance['bukti_gambar']);
        }

        if ($this->insModels->deleteMaintenance($id)) {
            Response::noContent();
        } else {
            Response::error('Failed to delete maintenance record', 500);
        }
    }
}
