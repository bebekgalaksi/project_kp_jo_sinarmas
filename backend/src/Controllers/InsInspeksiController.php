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
        Response::json(['data' => $inspeksi]);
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

    /** Checklist columns in display order, matching CHECKLIST_DATA items in the frontend */
    private const CHECKLIST_COLUMNS = [
        'emergency-lamp' => [
            'bersih_dari_kotoran', 'kondisi_lampu_baik', 'tidak_ada_penghalang',
            'terpasang_stabil', 'indikator_charge_menyala', 'otomatis_menyala_saat_test',
            'kedua_led_menyala', 'arah_fokus_evakuasi',
        ],
        'safety-shower' => [
            'mudah_diakses', 'main_valve_open', 'handle_shower_baik',
            'shower_menyala_otomatis', 'air_shower_jernih', 'handle_eyewash_baik',
            'eyewash_tertutup', 'penutup_eyewash_otomatis', 'eyewash_menyala_otomatis',
            'air_eyewash_jernih', 'saluran_pembuangan_lancar',
        ],
        'spill-kit' => [
            'box_kondisi_baik', 'hazmat_tersedia_baik', 'kacamata_tersedia_baik',
            'sarung_tangan_tersedia_baik', 'masker_tersedia_baik',
            'kantong_limbah_tersedia_baik', 'absorbent_pad_tersedia_baik',
        ],
    ];

    private function normalizeJenis(?string $jenis, ?string $slug): ?string
    {
        if ($jenis) {
            $map = ['emergency lamp' => 'Emergency Lamp', 'safety shower' => 'Safety Shower', 'spill kit' => 'Spill Kit'];
            return $map[strtolower(trim($jenis))] ?? null;
        }
        if ($slug) {
            // Slug form from frontend: emergency-lamp, safety-shower, spill-kit
            $norm = strtolower(str_replace(['-', '_', ' '], '', trim($slug)));
            if (str_contains($norm, 'emergency') || str_contains($norm, 'lamp')) return 'Emergency Lamp';
            if (str_contains($norm, 'shower') || str_contains($norm, 'safety')) return 'Safety Shower';
            if (str_contains($norm, 'spill') || str_contains($norm, 'kit')) return 'Spill Kit';
        }
        return null;
    }

    public function store(Request $request): void
    {
        $user = AuthMiddleware::requireInsInspektorUp($request);
        $data = $request->all();

        // Normalize legacy/frontend payload keys (mirrors old FastAPI InspeksiService.create_inspeksi)
        $jenisInspeksi = $this->normalizeJenis(
            isset($data['jenis_inspeksi']) ? (string)$data['jenis_inspeksi'] : null,
            isset($data['jenis']) ? (string)$data['jenis'] : null
        );

        $lokasiId = null;
        $lokasiListAll = $this->insModels->getLokasiList();

        if (!empty($data['lokasi_id'])) {
            $lokasi = $this->insModels->getLokasiById((int)$data['lokasi_id']);
            if ($lokasi) {
                $lokasiId = (int)$lokasi['lokasi_id'];
            }
        }
        // Fallback: resolve by lokasi name when id is missing/invalid
        if ($lokasiId === null && !empty($data['lokasi'])) {
            $namaLokasi = strtolower(trim((string)$data['lokasi']));
            foreach ($lokasiListAll as $l) {
                if (strtolower($l['nama_lokasi']) === $namaLokasi) {
                    $lokasiId = (int)$l['lokasi_id'];
                    break;
                }
            }
        }
        // Last resort: first lokasi of matching type prefix (like old API)
        if ($lokasiId === null) {
            $prefixMap = ['emergency lamp' => 'SBY_EL_', 'safety shower' => 'SBY_SS', 'spill kit' => 'SBY_SK_'];
            $prefix = $prefixMap[strtolower((string)$jenisInspeksi)] ?? null;
            foreach ($lokasiListAll as $l) {
                if ($prefix && stripos((string)$l['id_lokasi'], rtrim($prefix, '_')) !== false) {
                    $lokasiId = (int)$l['lokasi_id'];
                    break;
                }
            }
        }
        // Final fallback: first available lokasi (old API used all_l[0])
        if ($lokasiId === null && !empty($lokasiListAll)) {
            $lokasiId = (int)$lokasiListAll[0]['lokasi_id'];
        }

        $errors = Validator::make([
            'lokasi_id'       => $lokasiId,
            'jenis_inspeksi'  => $jenisInspeksi,
            'status_inspeksi' => $data['status_inspeksi'] ?? $data['status'] ?? null,
            'catatan'         => $data['catatan'] ?? null,
            'tanggal_inspeksi'=> $data['tanggal_inspeksi'] ?? null,
        ], [
            'lokasi_id'       => 'required|integer',
            'jenis_inspeksi'  => 'required|string|in:Emergency Lamp,Safety Shower,Spill Kit',
            'status_inspeksi' => 'nullable|string|in:Baik,Tidak Baik',
            'catatan'         => 'nullable|string',
            'tanggal_inspeksi'=> 'nullable|date',
        ]);

        if (!empty($errors)) {
            Response::validationError($errors);
        }

        if (!$this->insModels->getLokasiById($lokasiId)) {
            Response::error('Lokasi not found', 404);
        }

        // Determine overall status from explicit field OR hasil checklist ("No" ⇒ Tidak Baik)
        $statusVal = $data['status_inspeksi'] ?? $data['status'] ?? null;
        $hasNo = false;
        foreach (($data['hasil'] ?? []) as $h) {
            if (is_array($h) && strtolower(str_replace(' ', '', (string)($h['status'] ?? ''))) === 'no') {
                $hasNo = true;
                break;
            }
        }
        if ($hasNo || in_array(strtolower((string)$statusVal), ['tidak baik', 'tidak_baik', 'no', 'false'], true)) {
            $statusVal = 'Tidak Baik';
        } else {
            $statusVal = 'Baik';
        }

        $created = $this->insModels->createInspeksi([
            'lokasi_id'       => $lokasiId,
            'tanggal'         => $data['tanggal'] ?? date('Y-m-d'),
            'jam'             => $data['jam'] ?? date('H:i:s'),
            'jenis_inspeksi'  => $jenisInspeksi,
            'status_inspeksi' => $statusVal,
        ], $user['user_id']);

        if (!$created) {
            Response::error('Failed to create inspeksi', 500);
        }

        // Map hasil items → checklist boolean columns (index-based, same order as columns)
        $id = (int)$created['inspeksi_id'];
        $slug = isset($data['jenis']) ? strtolower((string)$data['jenis']) : null;
        $columns = self::CHECKLIST_COLUMNS[$slug] ?? null;
        if ($columns && !empty($data['hasil']) && is_array($data['hasil'])) {
            $chkData = [];
            foreach ($data['hasil'] as $idx => $h) {
                if ($idx >= count($columns)) break;
                $val = is_array($h) ? strtolower((string)($h['status'] ?? '')) : strtolower((string)$h);
                $chkData[$columns[$idx]] = $val === 'yes';
            }
            $tableName = match ($slug) {
                'emergency-lamp' => 'ins_detail_emergency_lamp',
                'safety-shower'  => 'ins_detail_safety_shower',
                'spill-kit'      => 'ins_detail_spill_kit',
                default          => null,
            };
            if ($tableName && !empty($chkData)) {
                try {
                    $this->insModels->upsertChecklist($id, $tableName, $chkData);
                } catch (\Exception $e) {
                    error_log('[InsInspeksiController] checklist upsert failed: ' . $e->getMessage());
                }
            }
        }

        // Auto-create maintenance record when result is Tidak Baik
        if ($statusVal === 'Tidak Baik') {
            try {
                if (!$this->insModels->getMaintenanceByInspeksiId($id)) {
                    $this->insModels->createMaintenance([
                        'inspeksi_id'         => $id,
                        'status_maintenance'  => 'Belum diperbaiki',
                        'tindakan_perbaikan'  => 'Menunggu tindakan perbaikan atas ketidaksesuaian hasil inspeksi.',
                    ], $user['user_id']);
                }
            } catch (\Exception $e) {
                error_log('[InsInspeksiController] auto-maintenance failed: ' . $e->getMessage());
            }
        }

        Response::created($this->insModels->getInspeksiById($id));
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
