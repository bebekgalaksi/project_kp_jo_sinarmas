<?php

declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

class InsModels
{
    // =========================================================================
    // LOKASI
    // =========================================================================

    public function getLokasiList(): array
    {
        $sql = "SELECT lokasi_id, id_lokasi, nama_lokasi FROM ins_lokasi ORDER BY nama_lokasi ASC";
        $results = Database::fetchAll($sql);
        
        foreach ($results as &$row) {
            $row['lokasi_id'] = (int) $row['lokasi_id'];
        }
        return $results;
    }

    public function getLokasiById(int $id): ?array
    {
        $sql = "SELECT lokasi_id, id_lokasi, nama_lokasi FROM ins_lokasi WHERE lokasi_id = :id";
        $result = Database::fetchOne($sql, ['id' => $id]);
        
        if ($result) {
            $result['lokasi_id'] = (int) $result['lokasi_id'];
        }
        return $result;
    }

    public function createLokasi(array $data): ?array
    {
        $sql = "
            INSERT INTO ins_lokasi (id_lokasi, nama_lokasi)
            VALUES (:id_lokasi, :nama)
        ";
        
        try {
            Database::execute($sql, [
                'id_lokasi' => $data['id_lokasi'],
                'nama'      => $data['nama_lokasi'],
            ]);
            
            $id = Database::lastInsertId();
            return $this->getLokasiById($id);
        } catch (\Exception $e) {
            error_log('[InsModels] createLokasi failed: ' . $e->getMessage());
            return null;
        }
    }

    public function updateLokasi(int $id, array $data): ?array
    {
        $sql = "
            UPDATE ins_lokasi
            SET id_lokasi = :id_lokasi,
                nama_lokasi = :nama
            WHERE lokasi_id = :id
        ";
        
        try {
            Database::execute($sql, [
                'id_lokasi' => $data['id_lokasi'],
                'nama'      => $data['nama_lokasi'],
                'id'        => $id,
            ]);
            
            return $this->getLokasiById($id);
        } catch (\Exception $e) {
            error_log('[InsModels] updateLokasi failed: ' . $e->getMessage());
            return null;
        }
    }

    public function deleteLokasi(int $id): bool
    {
        return Database::execute("DELETE FROM ins_lokasi WHERE lokasi_id = :id", ['id' => $id]) > 0;
    }

    // =========================================================================
    // INSPEKSI CORE
    // =========================================================================

    public function getInspeksiList(array $filters = []): array
    {
        $sql = "
            SELECT 
                i.inspeksi_id, i.lokasi_id, i.user_id, i.tanggal, i.jam, i.jenis_inspeksi,
                i.status_inspeksi,
                l.id_lokasi, l.nama_lokasi,
                u.nama_lengkap as inspektor_name
            FROM ins_inspeksi i
            JOIN ins_lokasi l ON i.lokasi_id = l.lokasi_id
            JOIN users u ON i.user_id = u.user_id
            WHERE 1=1
        ";
        
        $params = [];
        
        if (!empty($filters['jenis_inspeksi'])) {
            $sql .= " AND i.jenis_inspeksi = :jenis";
            $params['jenis'] = $filters['jenis_inspeksi'];
        }
        
        if (!empty($filters['start_date']) && !empty($filters['end_date'])) {
            $sql .= " AND CAST(i.tanggal AS DATE) BETWEEN :start AND :end";
            $params['start'] = $filters['start_date'];
            $params['end']   = $filters['end_date'];
        }
        
        $sql .= " ORDER BY i.tanggal DESC, i.jam DESC";
        
        $results = Database::fetchAll($sql, $params);
        return array_map([$this, 'castInspeksi'], $results);
    }

    public function getInspeksiById(int $id): ?array
    {
        $sql = "
            SELECT 
                i.inspeksi_id, i.lokasi_id, i.user_id, i.tanggal, i.jam, i.jenis_inspeksi,
                i.status_inspeksi,
                l.id_lokasi, l.nama_lokasi,
                u.nama_lengkap as inspektor_name
            FROM ins_inspeksi i
            JOIN ins_lokasi l ON i.lokasi_id = l.lokasi_id
            JOIN users u ON i.user_id = u.user_id
            WHERE i.inspeksi_id = :id
        ";
        
        $inspeksi = Database::fetchOne($sql, ['id' => $id]);
        if (!$inspeksi) {
            return null;
        }
        
        $inspeksi = $this->castInspeksi($inspeksi);
        
        // Load relationships (eager loading analog)
        $inspeksi['lokasi'] = [
            'lokasi_id' => (int) $inspeksi['lokasi_id'],
            'id_lokasi' => $inspeksi['id_lokasi'],
            'nama_lokasi' => $inspeksi['nama_lokasi']
        ];
        
        $inspeksi['temuan'] = $this->getTemuanByInspeksiId($id);
        
        // Note: Checklists and Maintenance are fetched conditionally by the service in the original code,
        // but we'll include them here for a complete nested response.
        $jenis = $inspeksi['jenis_inspeksi'];
        if ($jenis === 'Emergency Lamp') {
            $inspeksi['checklist'] = $this->getChecklist($id, 'ins_detail_emergency_lamp');
        } elseif ($jenis === 'Safety Shower') {
            $inspeksi['checklist'] = $this->getChecklist($id, 'ins_detail_safety_shower');
        } elseif ($jenis === 'Spill Kit') {
            $inspeksi['checklist'] = $this->getChecklist($id, 'ins_detail_spill_kit');
        } else {
            $inspeksi['checklist'] = null;
        }
        
        $inspeksi['maintenance'] = $this->getMaintenanceByInspeksiId($id);

        return $inspeksi;
    }

    public function createInspeksi(array $data, int $userId): ?array
    {
        $sql = "
            INSERT INTO ins_inspeksi (lokasi_id, user_id, tanggal, jam, jenis_inspeksi, status_inspeksi)
            VALUES (:lokasi, :user, :tanggal, :jam, :jenis, :status)
        ";
        
        try {
            Database::execute($sql, [
                'lokasi'  => $data['lokasi_id'],
                'user'    => $userId,
                'tanggal' => $data['tanggal'] ?? date('Y-m-d'),
                'jam'     => $data['jam'] ?? date('H:i:s'),
                'jenis'   => $data['jenis_inspeksi'],
                'status'  => $data['status_inspeksi'] ?? 'Baik'
            ]);
            
            $id = Database::lastInsertId();
            return $this->getInspeksiById($id);
        } catch (\Exception $e) {
            error_log('[InsModels] createInspeksi failed: ' . $e->getMessage());
            return null;
        }
    }

    public function updateInspeksiStatus(int $id, string $status): bool
    {
        $sql = "UPDATE ins_inspeksi SET status_inspeksi = :status WHERE inspeksi_id = :id";
        return Database::execute($sql, ['status' => $status, 'id' => $id]) > 0;
    }

    public function deleteInspeksi(int $id): bool
    {
        // Temuan and Checklists are deleted via ON DELETE CASCADE in the DB schema
        return Database::execute("DELETE FROM ins_inspeksi WHERE inspeksi_id = :id", ['id' => $id]) > 0;
    }

    // =========================================================================
    // CHECKLISTS
    // =========================================================================

    public function getChecklist(int $inspeksiId, string $tableName): ?array
    {
        $allowed = ['ins_detail_emergency_lamp', 'ins_detail_safety_shower', 'ins_detail_spill_kit'];
        if (!in_array($tableName, $allowed, true)) {
            return null;
        }

        $sql = "SELECT * FROM {$tableName} WHERE inspeksi_id = :id";
        $result = Database::fetchOne($sql, ['id' => $inspeksiId]);
        
        if ($result) {
            // Cast all boolean fields and ID fields
            foreach ($result as $key => $value) {
                if ($key === 'el_id' || $key === 'ss_id' || $key === 'sk_id' || $key === 'inspeksi_id') {
                    $result[$key] = (int) $value;
                } else {
                    $result[$key] = (bool) $value;
                }
            }
        }
        
        return $result;
    }

    public function upsertChecklist(int $inspeksiId, string $tableName, array $data): bool
    {
        $allowed = ['ins_detail_emergency_lamp', 'ins_detail_safety_shower', 'ins_detail_spill_kit'];
        if (!in_array($tableName, $allowed, true)) {
            return false;
        }

        // Check if exists
        $existing = $this->getChecklist($inspeksiId, $tableName);
        
        if ($existing) {
            // Update
            $setClause = [];
            $params = ['id' => $inspeksiId];
            
            foreach ($data as $key => $value) {
                // Ensure we only update valid boolean fields
                if (array_key_exists($key, $existing) && !in_array($key, ['el_id', 'ss_id', 'sk_id', 'inspeksi_id'])) {
                    $setClause[] = "{$key} = :{$key}";
                    $params[$key] = $value ? 1 : 0; // MSSQL bit
                }
            }
            
            if (empty($setClause)) return true; // Nothing to update
            
            $sql = "UPDATE {$tableName} SET " . implode(', ', $setClause) . " WHERE inspeksi_id = :id";
            return Database::execute($sql, $params) >= 0;
            
        } else {
            // Insert
            $columns = ['inspeksi_id'];
            $placeholders = [':inspeksi_id'];
            $params = ['inspeksi_id' => $inspeksiId];
            
            foreach ($data as $key => $value) {
                // don't insert ID fields
                if (!in_array($key, ['el_id', 'ss_id', 'sk_id', 'inspeksi_id'])) {
                    $columns[] = $key;
                    $placeholders[] = ":{$key}";
                    $params[$key] = $value ? 1 : 0;
                }
            }
            
            $sql = "INSERT INTO {$tableName} (" . implode(', ', $columns) . ") VALUES (" . implode(', ', $placeholders) . ")";
            return Database::execute($sql, $params) > 0;
        }
    }

    // =========================================================================
    // TEMUAN (FINDINGS)
    // =========================================================================

    public function getTemuanByInspeksiId(int $inspeksiId): array
    {
        $sql = "SELECT temuan_id, inspeksi_id, variabel_inspeksi, catatan, bukti_gambar, submitted_at FROM ins_temuan WHERE inspeksi_id = :id";
        $results = Database::fetchAll($sql, ['id' => $inspeksiId]);
        
        foreach ($results as &$row) {
            $row['temuan_id'] = (int) $row['temuan_id'];
            $row['inspeksi_id'] = (int) $row['inspeksi_id'];
        }
        return $results;
    }

    public function createTemuan(int $inspeksiId, array $data, string $filename): ?array
    {
        $sql = "
            INSERT INTO ins_temuan (inspeksi_id, variabel_inspeksi, catatan, bukti_gambar)
            VALUES (:id, :variabel, :catatan, :foto)
        ";
        
        try {
            Database::execute($sql, [
                'id'       => $inspeksiId,
                'variabel' => $data['variabel_inspeksi'] ?? null,
                'catatan'  => $data['catatan'] ?? null,
                'foto'     => $filename
            ]);
            
            $id = Database::lastInsertId();
            
            // Re-fetch to return
            $sqlFetch = "SELECT temuan_id, inspeksi_id, variabel_inspeksi, catatan, bukti_gambar, submitted_at FROM ins_temuan WHERE temuan_id = :id";
            $result = Database::fetchOne($sqlFetch, ['id' => $id]);
            
            if ($result) {
                $result['temuan_id'] = (int) $result['temuan_id'];
                $result['inspeksi_id'] = (int) $result['inspeksi_id'];
            }
            return $result;
            
        } catch (\Exception $e) {
            error_log('[InsModels] createTemuan failed: ' . $e->getMessage());
            return null;
        }
    }

    // =========================================================================
    // MAINTENANCE
    // =========================================================================

    public function getMaintenanceList(array $filters = []): array
    {
        $sql = "
            SELECT 
                m.maintenance_id, m.inspeksi_id, m.user_id, m.tanggal_perbaikan, m.waktu_perbaikan, m.tindakan_perbaikan, m.nama_petugas,
                m.status_perbaikan as status_maintenance, m.hasil_gambar as bukti_gambar, m.submitted_at,
                i.jenis_inspeksi, i.tanggal, i.lokasi_id,
                l.nama_lokasi, l.id_lokasi
            FROM ins_maintenance m
            JOIN ins_inspeksi i ON m.inspeksi_id = i.inspeksi_id
            JOIN ins_lokasi l ON i.lokasi_id = l.lokasi_id
            WHERE 1=1
        ";
        
        $params = [];
        
        if (!empty($filters['status_maintenance'])) {
            $sql .= " AND m.status_perbaikan = :status";
            $params['status'] = $filters['status_maintenance'];
        }
        
        $sql .= " ORDER BY m.submitted_at DESC";
        
        $results = Database::fetchAll($sql, $params);
        return array_map([$this, 'castMaintenance'], $results);
    }

    public function getMaintenanceById(int $id): ?array
    {
        $sql = "
            SELECT 
                m.maintenance_id, m.inspeksi_id, m.user_id, m.tanggal_perbaikan, m.waktu_perbaikan, m.tindakan_perbaikan, m.nama_petugas,
                m.status_perbaikan as status_maintenance, m.hasil_gambar as bukti_gambar, m.submitted_at,
                i.jenis_inspeksi, i.tanggal, i.lokasi_id,
                l.nama_lokasi, l.id_lokasi
            FROM ins_maintenance m
            JOIN ins_inspeksi i ON m.inspeksi_id = i.inspeksi_id
            JOIN ins_lokasi l ON i.lokasi_id = l.lokasi_id
            WHERE m.maintenance_id = :id
        ";
        
        $result = Database::fetchOne($sql, ['id' => $id]);
        return $result ? $this->castMaintenance($result) : null;
    }

    public function getMaintenanceByInspeksiId(int $inspeksiId): ?array
    {
        $sql = "
            SELECT 
                m.maintenance_id, m.inspeksi_id, m.user_id, m.tanggal_perbaikan, m.waktu_perbaikan, m.tindakan_perbaikan, m.nama_petugas,
                m.status_perbaikan as status_maintenance, m.hasil_gambar as bukti_gambar, m.submitted_at
            FROM ins_maintenance m
            WHERE m.inspeksi_id = :id
        ";
        
        $result = Database::fetchOne($sql, ['id' => $inspeksiId]);
        if ($result) {
            $result['maintenance_id'] = (int) $result['maintenance_id'];
            $result['inspeksi_id'] = (int) $result['inspeksi_id'];
            $result['user_id'] = (int) $result['user_id'];
        }
        return $result;
    }

    public function createMaintenance(array $data, int $userId): ?array
    {
        $sql = "
            INSERT INTO ins_maintenance (inspeksi_id, user_id, tanggal_perbaikan, waktu_perbaikan, tindakan_perbaikan, nama_petugas, status_perbaikan)
            VALUES (:inspeksi, :user_id, :tanggal_perbaikan, :waktu_perbaikan, :tindakan_perbaikan, :nama_petugas, :status)
        ";
        
        try {
            Database::execute($sql, [
                'inspeksi'           => $data['inspeksi_id'],
                'user_id'            => $userId,
                'tanggal_perbaikan'  => $data['tanggal_perbaikan'] ?? null,
                'waktu_perbaikan'    => $data['waktu_perbaikan'] ?? null,
                'tindakan_perbaikan' => $data['tindakan_perbaikan'] ?? null,
                'nama_petugas'       => $data['nama_petugas'] ?? null,
                'status'             => $data['status_maintenance'] ?? 'Belum diperbaiki',
            ]);
            
            $id = Database::lastInsertId();
            return $this->getMaintenanceById($id);
        } catch (\Exception $e) {
            error_log('[InsModels] createMaintenance failed: ' . $e->getMessage());
            return null;
        }
    }

    public function updateMaintenance(int $id, array $data): ?array
    {
        $sql = "
            UPDATE ins_maintenance
            SET tanggal_perbaikan = :tanggal_perbaikan,
                waktu_perbaikan = :waktu_perbaikan,
                tindakan_perbaikan = :tindakan_perbaikan,
                nama_petugas = :nama_petugas
            WHERE maintenance_id = :id
        ";
        
        try {
            Database::execute($sql, [
                'tanggal_perbaikan'  => $data['tanggal_perbaikan'] ?? null,
                'waktu_perbaikan'    => $data['waktu_perbaikan'] ?? null,
                'tindakan_perbaikan' => $data['tindakan_perbaikan'] ?? null,
                'nama_petugas'       => $data['nama_petugas'] ?? null,
                'id'                 => $id,
            ]);
            
            return $this->getMaintenanceById($id);
        } catch (\Exception $e) {
            error_log('[InsModels] updateMaintenance failed: ' . $e->getMessage());
            return null;
        }
    }

    public function updateMaintenanceStatus(int $id, string $status): ?array
    {
        $sql = "
            UPDATE ins_maintenance
            SET status_perbaikan = :status
            WHERE maintenance_id = :id
        ";
        
        Database::execute($sql, ['status' => $status, 'id' => $id]);
        return $this->getMaintenanceById($id);
    }

    public function updateMaintenancePhoto(int $id, string $filename): bool
    {
        $sql = "
            UPDATE ins_maintenance
            SET hasil_gambar = :foto
            WHERE maintenance_id = :id
        ";
        
        return Database::execute($sql, ['foto' => $filename, 'id' => $id]) > 0;
    }

    public function deleteMaintenance(int $id): bool
    {
        return Database::execute("DELETE FROM ins_maintenance WHERE maintenance_id = :id", ['id' => $id]) > 0;
    }

    // =========================================================================
    // CASTING
    // =========================================================================

    private function castInspeksi(array $row): array
    {
        $row['inspeksi_id'] = (int) $row['inspeksi_id'];
        $row['lokasi_id']   = (int) $row['lokasi_id'];
        $row['user_id']     = (int) $row['user_id'];
        return $row;
    }

    private function castMaintenance(array $row): array
    {
        $row['maintenance_id'] = (int) $row['maintenance_id'];
        $row['inspeksi_id']    = (int) $row['inspeksi_id'];
        if (isset($row['user_id'])) {
            $row['user_id'] = (int) $row['user_id'];
        }
        
        // Wrap inspection and location data into objects to match original response shape
        if (isset($row['jenis_inspeksi'])) {
            $row['inspeksi'] = [
                'jenis_inspeksi'   => $row['jenis_inspeksi'],
                'tanggal'          => $row['tanggal'],
                'lokasi' => [
                    'lokasi_id'   => (int) $row['lokasi_id'],
                    'id_lokasi'   => $row['id_lokasi'],
                    'nama_lokasi' => $row['nama_lokasi'],
                ]
            ];
            
            // Remove flat keys
            unset(
                $row['jenis_inspeksi'], 
                $row['tanggal'], 
                $row['lokasi_id'], 
                $row['id_lokasi'], 
                $row['nama_lokasi']
            );
        }
        
        return $row;
    }
}
