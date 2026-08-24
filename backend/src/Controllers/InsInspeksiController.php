<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Helpers\FileUpload;
use App\Helpers\Validator;
use App\Middleware\AuthMiddleware;
use App\Models\InsModels;

class InsInspeksiController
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
            'jenis_inspeksi' => $request->query('jenis_inspeksi'),
            'start_date'     => $request->query('start_date'),
            'end_date'       => $request->query('end_date'),
        ];
        
        $inspeksi = $this->insModels->getInspeksiList($filters);
        Response::json($inspeksi);
    }

    public function show(Request $request): void
    {
        AuthMiddleware::requireInsAccess($request);
        
        $id = (int) $request->param('inspeksi_id');
        $inspeksi = $this->insModels->getInspeksiById($id);
        
        if (!$inspeksi) {
            Response::notFound('Inspeksi not found');
        }
        
        Response::json($inspeksi);
    }

    public function store(Request $request): void
    {
        $user = AuthMiddleware::requireInsInspektorUp($request);
        $data = $request->all();
        
        $errors = Validator::make($data, [
            'lokasi_id'       => 'required|integer',
            'jenis_inspeksi'  => 'required|string|in:Emergency Lamp,Safety Shower,Spill Kit',
            'status_inspeksi' => 'nullable|string|in:Baik,Tidak Baik',
            'catatan'         => 'nullable|string',
            'tanggal_inspeksi'=> 'nullable|date',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->insModels->getLokasiById((int)$data['lokasi_id'])) {
            Response::error('Lokasi not found', 404);
        }

        $inspeksi = $this->insModels->createInspeksi($data, $user['user_id']);
        
        if ($inspeksi) {
            Response::created($inspeksi);
        } else {
            Response::error('Failed to create inspeksi', 500);
        }
    }

    public function destroy(Request $request): void
    {
        AuthMiddleware::requireInsSupervisor($request);
        
        $id = (int) $request->param('inspeksi_id');
        $inspeksi = $this->insModels->getInspeksiById($id);
        
        if (!$inspeksi) {
            Response::notFound('Inspeksi not found');
        }

        // Delete associated photos before deleting the DB record
        foreach ($inspeksi['temuan'] ?? [] as $temuan) {
            if (!empty($temuan['bukti_gambar'])) {
                FileUpload::delete($temuan['bukti_gambar']);
            }
        }
        
        if (!empty($inspeksi['maintenance']['bukti_gambar'])) {
            FileUpload::delete($inspeksi['maintenance']['bukti_gambar']);
        }

        if ($this->insModels->deleteInspeksi($id)) {
            Response::noContent();
        } else {
            Response::error('Failed to delete inspeksi', 500);
        }
    }

    // =========================================================================
    // CHECKLISTS
    // =========================================================================

    public function updateChecklist(Request $request): void
    {
        AuthMiddleware::requireInsInspektorUp($request);
        
        $id = (int) $request->param('inspeksi_id');
        $type = $request->param('type'); // emergency-lamp, safety-shower, spill-kit
        $data = $request->all();
        
        $inspeksi = $this->insModels->getInspeksiById($id);
        if (!$inspeksi) {
            Response::notFound('Inspeksi not found');
        }

        $tableName = match ($type) {
            'emergency-lamp' => 'ins_detail_emergency_lamp',
            'safety-shower'  => 'ins_detail_safety_shower',
            'spill-kit'      => 'ins_detail_spill_kit',
            default          => null,
        };

        if (!$tableName) {
            Response::error('Invalid checklist type', 400);
        }

        if ($this->insModels->upsertChecklist($id, $tableName, $data)) {
            // Also update the overall inspection status if provided
            if (isset($data['status_inspeksi'])) {
                $this->insModels->updateInspeksiStatus($id, $data['status_inspeksi']);
                
                // If status changed to Tidak Baik and no maintenance exists, create one
                if ($data['status_inspeksi'] === 'Tidak Baik') {
                    $existingMaintenance = $this->insModels->getMaintenanceByInspeksiId($id);
                    if (!$existingMaintenance) {
                        $user = AuthMiddleware::requireInsInspektorUp($request);
                        $this->insModels->createMaintenance([
                            'inspeksi_id' => $id,
                            'status_maintenance' => 'Belum diperbaiki',
                        ], (int)$user['user_id']);
                    }
                }
            }
            
            // Return updated inspection
            Response::json($this->insModels->getInspeksiById($id));
        } else {
            Response::error('Failed to save checklist', 500);
        }
    }

    // =========================================================================
    // TEMUAN (FINDINGS)
    // =========================================================================

    public function addTemuan(Request $request): void
    {
        AuthMiddleware::requireInsInspektorUp($request);
        
        $id = $request->param('inspeksi_id');
        if ($id === null) {
            $id = $request->input('inspeksi_id');
        }
        $id = (int) $id;

        if (!$this->insModels->getInspeksiById($id)) {
            Response::notFound('Inspeksi not found');
        }

        if (!$request->isMultipart()) {
            Response::error('Request must be multipart/form-data', 400);
        }

        $variabel_inspeksi = $request->input('variabel_inspeksi', '');
        $catatan = $request->input('catatan', '');
        
        if (empty($variabel_inspeksi)) {
            Response::error('Variabel inspeksi is required', 400);
        }

        $fileEntry = $request->file('bukti_gambar');
        if (!$fileEntry || $fileEntry['error'] === UPLOAD_ERR_NO_FILE) {
            Response::error('Bukti gambar is required', 400);
        }

        // Save file
        $filename = FileUpload::save($fileEntry, 'temuan');
        
        // Save to DB
        $data = [
            'variabel_inspeksi' => $variabel_inspeksi,
            'catatan'           => $catatan
        ];
        
        $temuan = $this->insModels->createTemuan($id, $data, $filename);
        
        if ($temuan) {
            Response::created($temuan);
        } else {
            // Rollback file upload if DB fails
            FileUpload::delete($filename);
            Response::error('Failed to save temuan to database', 500);
        }
    }
}
