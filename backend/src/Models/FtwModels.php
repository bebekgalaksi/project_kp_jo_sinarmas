<?php

declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

class FtwModels
{
    // =========================================================================
    // LOOKUP DATA
    // =========================================================================

    public function getLookupData(string $tableName): array
    {
        // Safe table name validation since it's used directly in query string
        $allowed = ['ftw_asal', 'ftw_karyawan', 'ftw_vendor', 'ftw_pekerjaan'];
        if (!in_array($tableName, $allowed, true)) {
            return [];
        }

        $idCol = 'id';
        $nameCol = 'name';

        if ($tableName === 'ftw_asal') {
            $idCol = 'asal_id';
            $nameCol = 'nama_asal';
        } elseif ($tableName === 'ftw_karyawan') {
            $idCol = 'karyawan_id';
            $nameCol = 'tipe_karyawan';
        } elseif ($tableName === 'ftw_vendor') {
            $idCol = 'vendor_id';
            $nameCol = 'nama_vendor';
        } elseif ($tableName === 'ftw_pekerjaan') {
            $idCol = 'pekerjaan_id';
            $nameCol = 'jenis_pekerjaan';
        }

        $rows = Database::fetchAll("SELECT {$idCol}, {$nameCol} FROM {$tableName} ORDER BY {$nameCol} ASC");
        return array_map(static function (array $row) use ($idCol): array {
            $row[$idCol] = (int) $row[$idCol];
            return $row;
        }, $rows);
    }

    // =========================================================================
    // PEKERJA (WORKERS)
    // =========================================================================

    public function getPekerjaList(array $filters = []): array
    {
        $sql = "
            SELECT 
                p.pekerja_id, p.nama_pekerja, p.umur, p.asal_id, p.karyawan_id,
                p.vendor_id, p.nama_pekerjaan, p.pekerjaan_id, p.deskripsi_pekerjaan,
                p.area_kerja, p.nama_safety, p.status_upload, p.submitted_at,
                a.nama_asal as asal_name,
                k.tipe_karyawan as karyawan_name,
                v.nama_vendor as vendor_name,
                pj.jenis_pekerjaan as pekerjaan_name
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pj ON p.pekerjaan_id = pj.pekerjaan_id
            WHERE 1=1
        ";
        
        $params = [];
        
        if (!empty($filters['search'])) {
            $sql .= " AND p.nama_pekerja LIKE :search";
            $params['search'] = "%{$filters['search']}%";
        }
        
        $sql .= " ORDER BY p.submitted_at DESC";
        
        $results = Database::fetchAll($sql, $params);
        return array_map([$this, 'castPekerja'], $results);
    }

    public function getPekerjaById(int $id): ?array
    {
        $sql = "
            SELECT 
                p.pekerja_id, p.nama_pekerja, p.umur, p.asal_id, p.karyawan_id,
                p.vendor_id, p.nama_pekerjaan, p.pekerjaan_id, p.deskripsi_pekerjaan,
                p.area_kerja, p.nama_safety, p.status_upload, p.submitted_at,
                a.nama_asal as asal_name,
                k.tipe_karyawan as karyawan_name,
                v.nama_vendor as vendor_name,
                pj.jenis_pekerjaan as pekerjaan_name
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pj ON p.pekerjaan_id = pj.pekerjaan_id
            WHERE p.pekerja_id = :id
        ";
        
        $result = Database::fetchOne($sql, ['id' => $id]);
        return $result ? $this->castPekerja($result) : null;
    }

    public function createPekerja(array $data, string $namaSafety): ?array
    {
        $sql = "
            INSERT INTO ftw_pekerja (
                nama_pekerja, umur, asal_id, karyawan_id, vendor_id,
                nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja,
                nama_safety, status_upload
            )
            VALUES (
                :nama, :umur, :asal, :karyawan, :vendor,
                :nama_pekerjaan, :pekerjaan_id, :deskripsi, :area,
                :safety, :status_upload
            )
        ";
        
        try {
            Database::execute($sql, [
                'nama'           => $data['nama_pekerja'],
                'umur'           => $data['umur'] ?? null,
                'asal'           => $data['asal_id'] ?? null,
                'karyawan'       => $data['karyawan_id'] ?? null,
                'vendor'         => $data['vendor_id'] ?? null,
                'nama_pekerjaan' => $data['nama_pekerjaan'] ?? null,
                'pekerjaan_id'   => $data['pekerjaan_id'] ?? null,
                'deskripsi'      => $data['deskripsi_pekerjaan'] ?? null,
                'area'           => $data['area_kerja'] ?? null,
                'safety'         => $namaSafety,
                'status_upload'  => $data['status_upload'] ?? 'pending',
            ]);
            
            $id = Database::lastInsertId();
            return $this->getPekerjaById($id);
        } catch (\Exception $e) {
            error_log('[FtwModels] createPekerja failed: ' . $e->getMessage());
            return null;
        }
    }

    public function updatePekerja(int $id, array $data): ?array
    {
        $sql = "
            UPDATE ftw_pekerja
            SET nama_pekerja = :nama,
                umur = :umur,
                asal_id = :asal,
                karyawan_id = :karyawan,
                vendor_id = :vendor,
                nama_pekerjaan = :nama_pekerjaan,
                pekerjaan_id = :pekerjaan_id,
                deskripsi_pekerjaan = :deskripsi,
                area_kerja = :area,
                status_upload = :status_upload
            WHERE pekerja_id = :id
        ";
        
        try {
            Database::execute($sql, [
                'nama'           => $data['nama_pekerja'],
                'umur'           => $data['umur'] ?? null,
                'asal'           => $data['asal_id'] ?? null,
                'karyawan'       => $data['karyawan_id'] ?? null,
                'vendor'         => $data['vendor_id'] ?? null,
                'nama_pekerjaan' => $data['nama_pekerjaan'] ?? null,
                'pekerjaan_id'   => $data['pekerjaan_id'] ?? null,
                'deskripsi'      => $data['deskripsi_pekerjaan'] ?? null,
                'area'           => $data['area_kerja'] ?? null,
                'status_upload'  => $data['status_upload'] ?? 'pending',
                'id'             => $id,
            ]);
            
            return $this->getPekerjaById($id);
        } catch (\Exception $e) {
            error_log('[FtwModels] updatePekerja failed: ' . $e->getMessage());
            return null;
        }
    }

    public function deletePekerja(int $id): bool
    {
        return Database::execute("DELETE FROM ftw_pekerja WHERE pekerja_id = :id", ['id' => $id]) > 0;
    }

    // =========================================================================
    // KESEHATAN (HEALTH DATA)
    // =========================================================================

    public function getKesehatanList(): array
    {
        $sql = "
            SELECT 
                k.*,
                p.nama_pekerja,
                p.nama_safety,
                a.nama_asal as asal_name,
                pj.jenis_pekerjaan as pekerjaan_name
            FROM ftw_kesehatan k
            JOIN ftw_pekerja p ON k.pekerja_id = p.pekerja_id
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_pekerjaan pj ON p.pekerjaan_id = pj.pekerjaan_id
            ORDER BY k.submitted_at DESC
        ";
        
        $results = Database::fetchAll($sql);
        return array_map([$this, 'castKesehatan'], $results);
    }

    public function getKesehatanById(int $id): ?array
    {
        $sql = "
            SELECT 
                k.*,
                p.nama_pekerja,
                p.nama_safety,
                a.nama_asal as asal_name,
                pj.jenis_pekerjaan as pekerjaan_name
            FROM ftw_kesehatan k
            JOIN ftw_pekerja p ON k.pekerja_id = p.pekerja_id
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_pekerjaan pj ON p.pekerjaan_id = pj.pekerjaan_id
            WHERE k.kesehatan_id = :id
        ";
        
        $result = Database::fetchOne($sql, ['id' => $id]);
        return $result ? $this->castKesehatan($result) : null;
    }

    public function getKesehatanByPekerjaId(int $pekerjaId): array
    {
        $sql = "
            SELECT k.*, p.nama_pekerja, p.nama_safety
            FROM ftw_kesehatan k
            JOIN ftw_pekerja p ON k.pekerja_id = p.pekerja_id
            WHERE k.pekerja_id = :pid
            ORDER BY k.submitted_at DESC
        ";
        
        $results = Database::fetchAll($sql, ['pid' => $pekerjaId]);
        return array_map([$this, 'castKesehatan'], $results);
    }

    public function createKesehatan(array $data, string $petugasMedis): ?array
    {
        $sql = "
            INSERT INTO ftw_kesehatan (
                pekerja_id, tekanan_darah, romberg_test, suhu, nadi,
                spo2, penyakit_sekarang, riwayat_penyakit, status_kondisi,
                petugas_medis, status_dilengkapi
            ) VALUES (
                :pekerja, :tekanan_darah, :romberg_test, :suhu, :nadi,
                :spo2, :penyakit_sekarang, :riwayat_penyakit, :status_kondisi,
                :petugas, :status_dilengkapi
            )
        ";
        
        try {
            Database::execute($sql, [
                'pekerja'           => $data['pekerja_id'],
                'tekanan_darah'     => $data['tekanan_darah'] ?? null,
                'romberg_test'      => $data['romberg_test'] ?? null,
                'suhu'              => $data['suhu'] ?? null,
                'nadi'              => $data['nadi'] ?? null,
                'spo2'              => $data['spo2'] ?? null,
                'penyakit_sekarang' => $data['penyakit_sekarang'] ?? null,
                'riwayat_penyakit'  => $data['riwayat_penyakit'] ?? null,
                'status_kondisi'    => $data['status_kondisi'],
                'petugas'           => $petugasMedis,
                'status_dilengkapi' => $data['status_dilengkapi'] ?? 0,
            ]);
            
            $id = Database::lastInsertId();
            return $this->getKesehatanById($id);
        } catch (\Exception $e) {
            error_log('[FtwModels] createKesehatan failed: ' . $e->getMessage());
            return null;
        }
    }

    public function updateKesehatan(int $id, array $data): ?array
    {
        $sql = "
            UPDATE ftw_kesehatan
            SET pekerja_id = :pekerja,
                tekanan_darah = :tekanan_darah,
                romberg_test = :romberg_test,
                suhu = :suhu,
                nadi = :nadi,
                spo2 = :spo2,
                penyakit_sekarang = :penyakit_sekarang,
                riwayat_penyakit = :riwayat_penyakit,
                status_kondisi = :status_kondisi,
                status_dilengkapi = :status_dilengkapi
            WHERE kesehatan_id = :id
        ";
        
        try {
            Database::execute($sql, [
                'pekerja'           => $data['pekerja_id'],
                'tekanan_darah'     => $data['tekanan_darah'] ?? null,
                'romberg_test'      => $data['romberg_test'] ?? null,
                'suhu'              => $data['suhu'] ?? null,
                'nadi'              => $data['nadi'] ?? null,
                'spo2'              => $data['spo2'] ?? null,
                'penyakit_sekarang' => $data['penyakit_sekarang'] ?? null,
                'riwayat_penyakit'  => $data['riwayat_penyakit'] ?? null,
                'status_kondisi'    => $data['status_kondisi'],
                'status_dilengkapi' => $data['status_dilengkapi'] ?? 0,
                'id'                => $id,
            ]);
            
            return $this->getKesehatanById($id);
        } catch (\Exception $e) {
            error_log('[FtwModels] updateKesehatan failed: ' . $e->getMessage());
            return null;
        }
    }

    public function deleteKesehatan(int $id): bool
    {
        return Database::execute("DELETE FROM ftw_kesehatan WHERE kesehatan_id = :id", ['id' => $id]) > 0;
    }

    // =========================================================================
    // REKAP (RECAPITULATION)
    // =========================================================================

    /**
     * Recap of ALL workers with their latest health data (if any).
     * Mirrors the old FastAPI GET /api/fittowork/rekap contract:
     * LEFT JOIN so workers without a health record still appear.
     */
    public function getRekapList(): array
    {
        $sql = "
            SELECT 
                p.pekerja_id, p.nama_pekerja, p.area_kerja,
                p.nama_pekerjaan, p.submitted_at,
                a.nama_asal as asal_nama, 
                v.nama_vendor as vendor_nama,
                k.tipe_karyawan as karyawan_tipe,
                kes.status_kondisi, kes.tekanan_darah, kes.suhu,
                kes.nadi, kes.spo2, kes.romberg_test,
                kes.penyakit_sekarang, kes.riwayat_penyakit,
                kes.petugas_medis, kes.status_dilengkapi,
                kes.submitted_at as kesehatan_submitted_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_kesehatan kes ON p.pekerja_id = kes.pekerja_id
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            ORDER BY p.submitted_at DESC, kes.kesehatan_id DESC
        ";

        $results = Database::fetchAll($sql);
        $seen = [];
        $out = [];
        foreach ($results as $row) {
            // Keep only the latest health record per worker (rows ordered newest first)
            if (isset($seen[$row['pekerja_id']])) {
                continue;
            }
            $seen[$row['pekerja_id']] = true;
            $out[] = $this->castRekap($row);
        }
        return $out;
    }

    private function castRekap(array $row): array
    {
        $row['pekerja_id'] = (int) $row['pekerja_id'];
        $row['status_dilengkapi'] = isset($row['status_dilengkapi']) && $row['status_dilengkapi'] !== null ? (int) $row['status_dilengkapi'] : null;
        return $row;
    }

    // =========================================================================
    // REKAP (RECAPITULATION)
    // =========================================================================
    
    public function getRekapSummary(string $period = 'daily'): array
    {
        // For MSSQL, casting submitted_at to DATE groups by day.
        // If monthly, convert to YYYY-MM
        
        if ($period === 'monthly') {
            $dateExpr = "CONVERT(varchar(7), submitted_at, 126)"; // YYYY-MM
            $currentDateExpr = "CONVERT(varchar(7), GETDATE(), 126)";
        } else {
            $dateExpr = "CAST(submitted_at AS DATE)";
            $currentDateExpr = "CAST(GETDATE() AS DATE)";
        }
        
        // Also need to get total workers for this period
        $sqlWorkers = "
            SELECT COUNT(*) as count 
            FROM ftw_pekerja 
            WHERE " . ($period === 'monthly' ? "CONVERT(varchar(7), submitted_at, 126)" : "CAST(submitted_at AS DATE)") . " = {$currentDateExpr}
        ";
        $totalWorkersResult = Database::fetchOne($sqlWorkers);
        $totalWorkers = $totalWorkersResult ? (int)$totalWorkersResult['count'] : 0;

        $sql = "
            SELECT 
                status_kondisi, 
                COUNT(*) as count
            FROM ftw_kesehatan
            WHERE {$dateExpr} = {$currentDateExpr}
            GROUP BY status_kondisi
        ";
        
        $results = Database::fetchAll($sql);
        
        // Initialize with zeros based on new schema
        $summary = ['total_pekerja' => $totalWorkers, 'fit' => 0, 'unfit' => 0, 'monitor' => 0, 'belum_diperiksa' => 0];
        
        $totalDiperiksa = 0;
        foreach ($results as $row) {
            $status = strtolower($row['status_kondisi']); // Ensure lowercase key
            $count = (int)$row['count'];
            if (isset($summary[$status])) {
                $summary[$status] = $count;
            }
            $totalDiperiksa += $count;
        }
        
        $summary['belum_diperiksa'] = max(0, $totalWorkers - $totalDiperiksa);
        
        return $summary;
    }

    // =========================================================================
    // TYPE CASTING HELPERS
    // =========================================================================

    private function castPekerja(array $row): array
    {
        $row['pekerja_id']   = (int) $row['pekerja_id'];
        $row['umur']         = $row['umur'] ? (int) $row['umur'] : null;
        $row['asal_id']      = $row['asal_id'] ? (int) $row['asal_id'] : null;
        $row['karyawan_id']  = $row['karyawan_id'] ? (int) $row['karyawan_id'] : null;
        $row['vendor_id']    = $row['vendor_id'] ? (int) $row['vendor_id'] : null;
        $row['pekerjaan_id'] = $row['pekerjaan_id'] ? (int) $row['pekerjaan_id'] : null;
        return $row;
    }

    private function castKesehatan(array $row): array
    {
        $row['kesehatan_id']      = (int) $row['kesehatan_id'];
        $row['pekerja_id']        = (int) $row['pekerja_id'];
        $row['status_dilengkapi'] = (int) $row['status_dilengkapi'];
        return $row;
    }
}
