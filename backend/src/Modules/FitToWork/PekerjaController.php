<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use App\Utils\SimpleXlsx;
use PDO;

class PekerjaController {
    private static function formatPekerja(array $row): array {
        return [
            'pekerja_id' => (int)$row['pekerja_id'],
            'nama_pekerja' => $row['nama_pekerja'],
            'umur' => isset($row['umur']) && $row['umur'] !== null ? (int)$row['umur'] : null,
            'asal_id' => isset($row['asal_id']) && $row['asal_id'] !== null ? (int)$row['asal_id'] : null,
            'asal_nama' => $row['asal_nama'] ?? null,
            'nama_asal' => $row['asal_nama'] ?? null,
            'karyawan_id' => isset($row['karyawan_id']) && $row['karyawan_id'] !== null ? (int)$row['karyawan_id'] : null,
            'karyawan_tipe' => $row['karyawan_tipe'] ?? null,
            'tipe_karyawan' => $row['karyawan_tipe'] ?? null,
            'vendor_id' => isset($row['vendor_id']) && $row['vendor_id'] !== null ? (int)$row['vendor_id'] : null,
            'vendor_nama' => $row['vendor_nama'] ?? null,
            'nama_vendor' => $row['vendor_nama'] ?? null,
            'nama_pekerjaan' => $row['nama_pekerjaan'] ?? null,
            'pekerjaan_id' => isset($row['pekerjaan_id']) && $row['pekerjaan_id'] !== null ? (int)$row['pekerjaan_id'] : null,
            'jenis_pekerjaan' => $row['jenis_pekerjaan'] ?? null,
            'deskripsi_pekerjaan' => $row['deskripsi_pekerjaan'] ?? null,
            'area_kerja' => $row['area_kerja'] ?? null,
            'nama_safety' => $row['nama_safety'] ?? null,
            'submitted_at' => $row['submitted_at'] ?? null,
            'status_upload' => $row['status_upload'] ?? null,
            'total_kesehatan' => isset($row['total_kesehatan']) ? (int)$row['total_kesehatan'] : 0,
            'latest_status_kondisi' => $row['latest_status_kondisi'] ?? null,
            'latest_kesehatan_at' => $row['latest_kesehatan_at'] ?? null
        ];
    }

    public static function listPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $areaKerja = $request->getQuery('area_kerja');
        $statusUpload = $request->getQuery('status_upload');
        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');

        $where = ["1=1"];
        $params = [];

        if ($areaKerja) {
            $where[] = "p.area_kerja LIKE ?";
            $params[] = "%{$areaKerja}%";
        }
        if ($statusUpload) {
            $where[] = "p.status_upload = ?";
            $params[] = $statusUpload;
        }
        if ($tanggalDari) {
            $dtDari = trim($tanggalDari);
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dtDari)) {
                $where[] = "p.submitted_at >= ?";
                $params[] = "{$dtDari} 00:00:00";
            } else {
                $where[] = "CAST(p.submitted_at AS DATE) >= ?";
                $params[] = $dtDari;
            }
        }
        if ($tanggalSampai) {
            $dtSampai = trim($tanggalSampai);
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $dtSampai)) {
                $where[] = "p.submitted_at <= ?";
                $params[] = "{$dtSampai} 23:59:59.999";
            } else {
                $where[] = "CAST(p.submitted_at AS DATE) <= ?";
                $params[] = $dtSampai;
            }
        }

        $whereSql = implode(" AND ", $where);
        $pdo = Database::getConnection();
        $sql = "
            WITH KesehatanAgg AS (
                SELECT 
                    pekerja_id,
                    COUNT(*) AS total_kesehatan
                FROM ftw_kesehatan
                GROUP BY pekerja_id
            ),
            LatestKesehatan AS (
                SELECT 
                    pekerja_id,
                    status_kondisi,
                    submitted_at,
                    ROW_NUMBER() OVER (PARTITION BY pekerja_id ORDER BY submitted_at DESC, kesehatan_id DESC) AS rn
                FROM ftw_kesehatan
            )
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan,
                   COALESCE(ka.total_kesehatan, 0) AS total_kesehatan,
                   lk.status_kondisi AS latest_status_kondisi,
                   lk.submitted_at AS latest_kesehatan_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            LEFT JOIN KesehatanAgg ka ON p.pekerja_id = ka.pekerja_id
            LEFT JOIN LatestKesehatan lk ON p.pekerja_id = lk.pekerja_id AND lk.rn = 1
            WHERE {$whereSql}
            ORDER BY p.submitted_at DESC
        ";

        $page = (int)$request->getQuery('page', 0);
        $size = (int)$request->getQuery('size', 0);
        if ($size > 0) {
            $skip = max(0, ($page > 0 ? $page - 1 : 0) * $size);
            $sql .= " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";
            $params[] = $skip;
            $params[] = $size;
        }

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $data = array_map([self::class, 'formatPekerja'], $rows);
        Response::json($data);
    }

    public static function getPekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $sql = "
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan,
                   (SELECT COUNT(*) FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id) AS total_kesehatan,
                   (SELECT TOP 1 h.status_kondisi FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id ORDER BY h.submitted_at DESC, h.kesehatan_id DESC) AS latest_status_kondisi,
                   (SELECT TOP 1 h.submitted_at FROM ftw_kesehatan h WHERE h.pekerja_id = p.pekerja_id ORDER BY h.submitted_at DESC, h.kesehatan_id DESC) AS latest_kesehatan_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            WHERE p.pekerja_id = ?
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$pekerjaId]);
        $row = $stmt->fetch();

        if (!$row) {
            Response::notFound("Pekerja");
        }

        Response::json(self::formatPekerja($row));
    }

    public static function createPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $body = $request->getBody();
        $namaPekerja = trim($body['nama_pekerja'] ?? '');
        if (!$namaPekerja) {
            Response::validation("Nama pekerja wajib diisi.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            INSERT INTO ftw_pekerja (
                nama_pekerja, umur, asal_id, karyawan_id, vendor_id,
                nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja,
                nama_safety, submitted_at, status_upload
            )
            OUTPUT INSERTED.*
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, SYSDATETIMEOFFSET(), ?)
        ");
        $stmt->execute([
            $namaPekerja,
            isset($body['umur']) && $body['umur'] !== '' ? (int)$body['umur'] : null,
            isset($body['asal_id']) && $body['asal_id'] !== '' ? (int)$body['asal_id'] : null,
            isset($body['karyawan_id']) && $body['karyawan_id'] !== '' ? (int)$body['karyawan_id'] : null,
            isset($body['vendor_id']) && $body['vendor_id'] !== '' ? (int)$body['vendor_id'] : null,
            $body['nama_pekerjaan'] ?? null,
            isset($body['pekerjaan_id']) && $body['pekerjaan_id'] !== '' ? (int)$body['pekerjaan_id'] : null,
            $body['deskripsi_pekerjaan'] ?? null,
            $body['area_kerja'] ?? null,
            $body['nama_safety'] ?? $user['nama_lengkap'],
            $body['status_upload'] ?? 'Manual'
        ]);
        $row = $stmt->fetch();

        Response::json(self::formatPekerja($row), 201);
    }

    public static function updatePekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ftw_pekerja WHERE pekerja_id = ?");
        $stmt->execute([$pekerjaId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound("Pekerja");
        }

        $body = $request->getBody();
        $fields = [
            'nama_pekerja', 'umur', 'asal_id', 'karyawan_id', 'vendor_id',
            'nama_pekerjaan', 'pekerjaan_id', 'deskripsi_pekerjaan', 'area_kerja',
            'nama_safety', 'status_upload'
        ];

        $updates = [];
        $params = [];
        foreach ($fields as $f) {
            if (array_key_exists($f, $body)) {
                $updates[] = "{$f} = ?";
                $params[] = $body[$f];
            }
        }

        if (!empty($updates)) {
            $params[] = $pekerjaId;
            $updateSql = implode(", ", $updates);
            $pdo->prepare("UPDATE ftw_pekerja SET {$updateSql} WHERE pekerja_id = ?")->execute($params);
        }

        $stmt = $pdo->prepare("SELECT * FROM ftw_pekerja WHERE pekerja_id = ?");
        $stmt->execute([$pekerjaId]);
        $row = $stmt->fetch();

        Response::json(self::formatPekerja($row));
    }

    public static function deletePekerja(Request $request, int $pekerjaId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT pekerja_id FROM ftw_pekerja WHERE pekerja_id = ?");
        $stmt->execute([$pekerjaId]);
        if (!$stmt->fetch()) {
            Response::notFound("Pekerja");
        }

        // Delete health records first
        $pdo->prepare("DELETE FROM ftw_kesehatan WHERE pekerja_id = ?")->execute([$pekerjaId]);
        $pdo->prepare("DELETE FROM ftw_pekerja WHERE pekerja_id = ?")->execute([$pekerjaId]);

        Response::json(["success" => true, "message" => "Pekerja berhasil dihapus."], 200);
    }

    public static function downloadTemplate(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwAccess($user);

        $headers = [
            'Nama Pekerja',
            'Umur',
            'Asal',
            'Tipe Karyawan',
            'Nama Vendor',
            'Jenis Pekerjaan',
            'Nama Pekerjaan',
            'Deskripsi Pekerjaan',
            'Area Kerja',
            'Nama Safety'
        ];

        $sampleRows = [
            [
                'Budi Santoso',
                28,
                'Karyawan SMART',
                'Process & Production',
                '',
                'Ketinggian',
                'Inspeksi Tangki 04',
                'Pengecekan valve dan nozzle tangki',
                'Fractionation 1',
                'Agus'
            ],
            [
                'Rudi Hermawan',
                34,
                'Vendor/Kontraktor',
                '',
                'PT ATW Solar Indonesia',
                'Ruang Terbatas',
                'Perbaikan Pipa Reboiler',
                'Welding pipa inlet pendingin',
                'Refinery Area B',
                'Agus'
            ]
        ];

        $binary = SimpleXlsx::createTemplateBinary($headers, $sampleRows);

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="Template_Import_Pekerja.xlsx"');
        header('Content-Length: ' . strlen($binary));
        header('Cache-Control: max-age=0');
        echo $binary;
        exit;
    }

    public static function importPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $file = $request->getFile('file');
        $rows = [];

        if ($file && !empty($file['tmp_name']) && is_uploaded_file($file['tmp_name'])) {
            $rows = SimpleXlsx::parseSpreadsheet($file['tmp_name'], $file['name'] ?? '');
        } else {
            $body = $request->getBody();
            if (!empty($body['data']) && is_array($body['data'])) {
                $rows = $body['data'];
            } else {
                Response::validation("File Excel (.xlsx, .csv) wajib diunggah.");
            }
        }

        if (empty($rows) || count($rows) < 2) {
            Response::validation("File Excel tidak memiliki baris data untuk diimpor.");
        }

        // Header mapping
        $headerRow = array_shift($rows);
        $colMap = [];
        foreach ($headerRow as $idx => $rawHeader) {
            $h = strtolower(trim((string)$rawHeader));
            $h = str_replace(['_', '-'], ' ', $h);
            if (str_contains($h, 'nama pekerja') || $h === 'pekerja' || $h === 'nama') {
                if (!isset($colMap['nama_pekerja'])) $colMap['nama_pekerja'] = $idx;
            } elseif (str_contains($h, 'umur') || str_contains($h, 'usia') || $h === 'age') {
                $colMap['umur'] = $idx;
            } elseif (str_contains($h, 'asal')) {
                $colMap['asal'] = $idx;
            } elseif (str_contains($h, 'karyawan') || str_contains($h, 'tipe')) {
                $colMap['karyawan'] = $idx;
            } elseif (str_contains($h, 'vendor')) {
                $colMap['vendor'] = $idx;
            } elseif (str_contains($h, 'jenis') || ($h === 'pekerjaan' && !isset($colMap['pekerjaan']))) {
                $colMap['pekerjaan'] = $idx;
            } elseif (str_contains($h, 'nama pekerjaan') || str_contains($h, 'judul')) {
                $colMap['nama_pekerjaan'] = $idx;
            } elseif (str_contains($h, 'deskripsi') || str_contains($h, 'keterangan')) {
                $colMap['deskripsi_pekerjaan'] = $idx;
            } elseif (str_contains($h, 'area') || str_contains($h, 'lokasi')) {
                $colMap['area_kerja'] = $idx;
            } elseif (str_contains($h, 'safety') || str_contains($h, 'pengawas')) {
                $colMap['nama_safety'] = $idx;
            }
        }

        // Fallbacks based on standard template order if not recognized
        if (!isset($colMap['nama_pekerja'])) $colMap['nama_pekerja'] = 0;
        if (!isset($colMap['umur'])) $colMap['umur'] = 1;
        if (!isset($colMap['asal'])) $colMap['asal'] = 2;
        if (!isset($colMap['karyawan'])) $colMap['karyawan'] = 3;
        if (!isset($colMap['vendor'])) $colMap['vendor'] = 4;
        if (!isset($colMap['pekerjaan'])) $colMap['pekerjaan'] = 5;
        if (!isset($colMap['nama_pekerjaan'])) $colMap['nama_pekerjaan'] = 6;
        if (!isset($colMap['deskripsi_pekerjaan'])) $colMap['deskripsi_pekerjaan'] = 7;
        if (!isset($colMap['area_kerja'])) $colMap['area_kerja'] = 8;
        if (!isset($colMap['nama_safety'])) $colMap['nama_safety'] = 9;

        $pdo = Database::getConnection();

        // 1. Fetch lookups
        $asalLookup = [];
        foreach ($pdo->query("SELECT asal_id, nama_asal FROM ftw_asal")->fetchAll() as $r) {
            $asalLookup[strtolower(trim($r['nama_asal']))] = (int)$r['asal_id'];
        }

        $karyawanLookup = [];
        foreach ($pdo->query("SELECT karyawan_id, tipe_karyawan FROM ftw_karyawan")->fetchAll() as $r) {
            $karyawanLookup[strtolower(trim($r['tipe_karyawan']))] = (int)$r['karyawan_id'];
        }

        $vendorLookup = [];
        foreach ($pdo->query("SELECT vendor_id, nama_vendor FROM ftw_vendor")->fetchAll() as $r) {
            $vendorLookup[strtolower(trim($r['nama_vendor']))] = (int)$r['vendor_id'];
        }

        $pekerjaanLookup = [];
        foreach ($pdo->query("SELECT pekerjaan_id, jenis_pekerjaan FROM ftw_pekerjaan")->fetchAll() as $r) {
            $pekerjaanLookup[strtolower(trim($r['jenis_pekerjaan']))] = (int)$r['pekerjaan_id'];
        }

        $insertedCount = 0;
        $errors = [];

        $pdo->beginTransaction();

        try {
            $insertPekerjaStmt = $pdo->prepare("
                INSERT INTO ftw_pekerja (
                    nama_pekerja, umur, asal_id, karyawan_id, vendor_id,
                    nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja,
                    nama_safety, submitted_at, status_upload
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, SYSDATETIMEOFFSET(), ?)
            ");

            $insertVendorStmt = $pdo->prepare("
                INSERT INTO ftw_vendor (nama_vendor)
                OUTPUT INSERTED.vendor_id
                VALUES (?)
            ");

            foreach ($rows as $rowIndex => $r) {
                $lineNum = $rowIndex + 2; // 1-based, accounting for header row
                $namaPekerja = trim((string)($r[$colMap['nama_pekerja']] ?? ''));

                // Skip blank rows
                if ($namaPekerja === '') {
                    $rowEmpty = true;
                    foreach ($r as $val) {
                        if (trim((string)$val) !== '') {
                            $rowEmpty = false;
                            break;
                        }
                    }
                    if (!$rowEmpty) {
                        $errors[] = "Baris {$lineNum}: Nama pekerja kosong, data dilewati.";
                    }
                    continue;
                }

                $umurRaw = trim((string)($r[$colMap['umur']] ?? ''));
                $umur = ($umurRaw !== '' && is_numeric($umurRaw)) ? (int)$umurRaw : null;

                $asalRaw = trim((string)($r[$colMap['asal']] ?? ''));
                $asalLower = strtolower($asalRaw);
                $asalId = null;
                if ($asalLower !== '') {
                    if (isset($asalLookup[$asalLower])) {
                        $asalId = $asalLookup[$asalLower];
                    } elseif (str_contains($asalLower, 'smart') || str_contains($asalLower, 'karyawan')) {
                        $asalId = 1;
                    } elseif (str_contains($asalLower, 'vendor') || str_contains($asalLower, 'kontraktor')) {
                        $asalId = 2;
                    }
                }

                $karyawanRaw = trim((string)($r[$colMap['karyawan']] ?? ''));
                $karyawanLower = strtolower($karyawanRaw);
                $karyawanId = null;
                if ($karyawanLower !== '') {
                    if (isset($karyawanLookup[$karyawanLower])) {
                        $karyawanId = $karyawanLookup[$karyawanLower];
                    } else {
                        foreach ($karyawanLookup as $kName => $kId) {
                            if (str_contains($karyawanLower, $kName) || str_contains($kName, $karyawanLower)) {
                                $karyawanId = $kId;
                                break;
                            }
                        }
                    }
                    if ($karyawanId && !$asalId) {
                        $asalId = 1; // Auto-set to Karyawan SMART
                    }
                }

                $vendorRaw = trim((string)($r[$colMap['vendor']] ?? ''));
                $vendorLower = strtolower($vendorRaw);
                $vendorId = null;
                if ($vendorLower !== '') {
                    if (isset($vendorLookup[$vendorLower])) {
                        $vendorId = $vendorLookup[$vendorLower];
                    } else {
                        foreach ($vendorLookup as $vName => $vId) {
                            if (str_contains($vendorLower, $vName) || str_contains($vName, $vendorLower)) {
                                $vendorId = $vId;
                                break;
                            }
                        }
                        // If still not found, auto-insert new vendor to avoid blocking user
                        if (!$vendorId) {
                            $insertVendorStmt->execute([$vendorRaw]);
                            $newVendorRow = $insertVendorStmt->fetch();
                            $vendorId = (int)$newVendorRow['vendor_id'];
                            $vendorLookup[$vendorLower] = $vendorId;
                        }
                    }
                    if ($vendorId && !$asalId) {
                        $asalId = 2; // Auto-set to Vendor/Kontraktor
                    }
                }

                $pekerjaanRaw = trim((string)($r[$colMap['pekerjaan']] ?? ''));
                $pekerjaanLower = strtolower($pekerjaanRaw);
                $pekerjaanId = null;
                if ($pekerjaanLower !== '') {
                    if (isset($pekerjaanLookup[$pekerjaanLower])) {
                        $pekerjaanId = $pekerjaanLookup[$pekerjaanLower];
                    } else {
                        foreach ($pekerjaanLookup as $pName => $pId) {
                            if (str_contains($pekerjaanLower, $pName) || str_contains($pName, $pekerjaanLower)) {
                                $pekerjaanId = $pId;
                                break;
                            }
                        }
                    }
                }

                $namaPekerjaan = trim((string)($r[$colMap['nama_pekerjaan']] ?? '')) ?: null;
                $deskripsiPekerjaan = trim((string)($r[$colMap['deskripsi_pekerjaan']] ?? '')) ?: null;
                $areaKerja = trim((string)($r[$colMap['area_kerja']] ?? '')) ?: null;
                $namaSafety = trim((string)($r[$colMap['nama_safety']] ?? '')) ?: ($user['nama_lengkap'] ?? null);

                $insertPekerjaStmt->execute([
                    $namaPekerja,
                    $umur,
                    $asalId,
                    $karyawanId,
                    $vendorId,
                    $namaPekerjaan,
                    $pekerjaanId,
                    $deskripsiPekerjaan,
                    $areaKerja,
                    $namaSafety,
                    'uploaded'
                ]);

                $insertedCount++;
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Response::json([
            'success' => true,
            'count' => $insertedCount,
            'message' => "Berhasil mengimpor {$insertedCount} data pekerja.",
            'errors' => $errors
        ], 200);
    }
}
