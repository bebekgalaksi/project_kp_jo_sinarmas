<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Constants;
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
            'tanggal_lahir' => $row['tanggal_lahir'] ?? null,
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
            'nama_safety_vendor' => $row['nama_safety_vendor'] ?? null,
            'submitted_at' => $row['submitted_at'] ?? null,
            'status_upload' => $row['status_upload'] ?? null,
            'total_kesehatan' => isset($row['total_kesehatan']) ? (int)$row['total_kesehatan'] : 0,
            'latest_status_kondisi' => $row['latest_status_kondisi'] ?? null,
            'latest_kesehatan_at' => $row['latest_kesehatan_at'] ?? null
        ];
    }

    private static function normalizeDate(?string $value): ?string {
        if ($value === null || trim($value) === '') {
            return null;
        }
        $value = trim($value);
        if (is_numeric($value) && (float)$value > 1000 && (float)$value < 100000) {
            $unix = ((float)$value - 25569) * 86400;
            return gmdate('Y-m-d', (int)$unix);
        }
        $formats = ['Y-m-d', 'd/m/Y', 'd-m-Y', 'Y/m/d', 'd.m.Y'];
        foreach ($formats as $fmt) {
            $dt = \DateTime::createFromFormat($fmt, $value);
            if ($dt && $dt->format($fmt) === $value) {
                return $dt->format('Y-m-d');
            }
        }
        $ts = strtotime($value);
        if ($ts !== false && $ts > 0) {
            return date('Y-m-d', $ts);
        }
        return null;
    }

    /**
     * Cari pekerja duplikat berdasarkan nama + tanggal lahir dalam scope yang sama.
     *
     * Scope ditentukan berprioritas: vendor_id, lalu karyawan_id, lalu asal_id.
     * Bila ketiganya kosong, hanya dicocokkan dengan baris tanpa scope.
     * Tanggal lahir harus sama-sama terisi (non-null) agar dianggap duplikat.
     *
     * @return ?int pekerja_id yang duplikat, atau null bila tidak ada.
     */
    private static function findDuplicatePekerja(PDO $pdo, string $nama, ?string $tanggalLahir, ?int $vendorId, ?int $karyawanId, ?int $asalId, ?int $excludePekerjaId = null): ?int {
        // Tanpa tanggal lahir, duplikat tidak dapat dipastikan (rule 2).
        if ($tanggalLahir === null) {
            return null;
        }

        // Scope predicate: vendor > karyawan > asal > tanpa scope (rule 3).
        if ($vendorId !== null) {
            $scopePredicate = "vendor_id = ?";
            $scopeParam = $vendorId;
        } elseif ($karyawanId !== null) {
            $scopePredicate = "karyawan_id = ?";
            $scopeParam = $karyawanId;
        } elseif ($asalId !== null) {
            $scopePredicate = "asal_id = ?";
            $scopeParam = $asalId;
        } else {
            $scopePredicate = "vendor_id IS NULL AND karyawan_id IS NULL AND asal_id IS NULL";
            $scopeParam = null;
        }

        $sql = "SELECT TOP 1 pekerja_id FROM ftw_pekerja
                WHERE LOWER(LTRIM(RTRIM(nama_pekerja))) = LOWER(?)
                  AND tanggal_lahir = CAST(? AS date)
                  AND {$scopePredicate}";
        $params = [$nama, $tanggalLahir];
        if ($scopeParam !== null) {
            $params[] = $scopeParam;
        }
        if ($excludePekerjaId !== null) {
            $sql .= " AND pekerja_id <> ?";
            $params[] = $excludePekerjaId;
        }

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $id = $stmt->fetchColumn();

        return $id === false ? null : (int)$id;
    }

    public static function listPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $areaKerja = $request->getQuery('area_kerja');
        $statusUpload = $request->getQuery('status_upload');
        $tanggalDari = $request->getQuery('tanggal_dari');
        $tanggalSampai = $request->getQuery('tanggal_sampai');
        $search = $request->getQuery('search');
        $asalId = (int)$request->getQuery('asal_id');
        $vendorId = (int)$request->getQuery('vendor_id');
        $karyawanId = (int)$request->getQuery('karyawan_id');
        $pekerjaanId = (int)$request->getQuery('pekerjaan_id');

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
            // SARGable: hindari CAST(p.submitted_at AS DATE) yang membuat
            // index IX_ftw_pekerja_submitted_at tidak terpakai.
            $where[] = "p.submitted_at >= CAST(? AS date)";
            $params[] = $tanggalDari;
        }
        if ($tanggalSampai) {
            // Batas atas eksklusif: seluruh hari tanggal_sampai ikut terhitung.
            $where[] = "p.submitted_at < DATEADD(day, 1, CAST(? AS date))";
            $params[] = $tanggalSampai;
        }
        if ($search) {
            $where[] = "p.nama_pekerja LIKE ?";
            $params[] = "%{$search}%";
        }
        if ($asalId > 0) {
            $where[] = "p.asal_id = ?";
            $params[] = $asalId;
        }
        if ($vendorId > 0) {
            $where[] = "p.vendor_id = ?";
            $params[] = $vendorId;
        }
        if ($karyawanId > 0) {
            $where[] = "p.karyawan_id = ?";
            $params[] = $karyawanId;
        }
        if ($pekerjaanId > 0) {
            $where[] = "p.pekerjaan_id = ?";
            $params[] = $pekerjaanId;
        }

        $whereSql = implode(" AND ", $where);
        $pdo = Database::getConnection();

        $pageParam = $request->getQuery('page');
        $sizeParam = $request->getQuery('size');
        $paginationRequested = ($pageParam !== null || $sizeParam !== null);

        $selectSql = "
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan,
                   ISNULL(stat.total_kesehatan, 0) AS total_kesehatan,
                   latest.status_kondisi AS latest_status_kondisi,
                   latest.submitted_at AS latest_kesehatan_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            LEFT JOIN (
                SELECT pekerja_id, COUNT(*) AS total_kesehatan
                FROM ftw_kesehatan
                GROUP BY pekerja_id
            ) stat ON stat.pekerja_id = p.pekerja_id
            OUTER APPLY (
                SELECT TOP 1 h.status_kondisi, h.submitted_at
                FROM ftw_kesehatan h
                WHERE h.pekerja_id = p.pekerja_id
                ORDER BY h.submitted_at DESC, h.kesehatan_id DESC
            ) latest
            WHERE {$whereSql}
            ORDER BY p.submitted_at DESC
        ";

        if ($paginationRequested) {
            $page = max(1, (int)($pageParam ?? 1));
            $size = max(1, min(100, (int)($sizeParam ?? 20)));
            $skip = ($page - 1) * $size;

            $countStmt = $pdo->prepare("SELECT COUNT(*) FROM ftw_pekerja p WHERE {$whereSql}");
            $countStmt->execute($params);
            $total = (int)$countStmt->fetchColumn();

            $stmt = $pdo->prepare($selectSql . " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY");
            $idx = 1;
            foreach ($params as $p) {
                $stmt->bindValue($idx++, $p);
            }
            $stmt->bindValue($idx++, $skip, PDO::PARAM_INT);
            $stmt->bindValue($idx++, $size, PDO::PARAM_INT);
            $stmt->execute();
            $rows = $stmt->fetchAll();

            Response::json([
                'data' => array_map([self::class, 'formatPekerja'], $rows),
                'total' => $total,
                'page' => $page,
                'size' => $size
            ]);
        }

        // Legacy path: no pagination params -> plain array, capped at 50 rows.
        $stmt = $pdo->prepare(str_replace("SELECT p.*,", "SELECT TOP " . Constants::LEGACY_LIST_LIMIT . " p.*,", $selectSql));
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
                   ISNULL(stat.total_kesehatan, 0) AS total_kesehatan,
                   latest.status_kondisi AS latest_status_kondisi,
                   latest.submitted_at AS latest_kesehatan_at
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            LEFT JOIN (
                SELECT pekerja_id, COUNT(*) AS total_kesehatan
                FROM ftw_kesehatan
                GROUP BY pekerja_id
            ) stat ON stat.pekerja_id = p.pekerja_id
            OUTER APPLY (
                SELECT TOP 1 h.status_kondisi, h.submitted_at
                FROM ftw_kesehatan h
                WHERE h.pekerja_id = p.pekerja_id
                ORDER BY h.submitted_at DESC, h.kesehatan_id DESC
            ) latest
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

        $tanggalLahir = self::normalizeDate($body['tanggal_lahir'] ?? null);
        $umur = isset($body['umur']) && $body['umur'] !== '' ? (int)$body['umur'] : null;
        if ($umur === null && $tanggalLahir !== null) {
            $umur = (new \DateTime())->diff(new \DateTime($tanggalLahir))->y;
        }

        $pdo = Database::getConnection();

        // Tolak duplikat nama + tanggal lahir dalam scope yang sama.
        $dupId = self::findDuplicatePekerja(
            $pdo,
            $namaPekerja,
            $tanggalLahir,
            isset($body['vendor_id']) && $body['vendor_id'] !== '' ? (int)$body['vendor_id'] : null,
            isset($body['karyawan_id']) && $body['karyawan_id'] !== '' ? (int)$body['karyawan_id'] : null,
            isset($body['asal_id']) && $body['asal_id'] !== '' ? (int)$body['asal_id'] : null
        );
        if ($dupId !== null) {
            Response::conflict("Data pekerja '{$namaPekerja}' dengan tanggal lahir yang sama sudah ada.");
        }

        $stmt = $pdo->prepare("
            INSERT INTO ftw_pekerja (
                nama_pekerja, umur, tanggal_lahir, asal_id, karyawan_id, vendor_id,
                nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja,
                nama_safety, nama_safety_vendor, submitted_at, status_upload
            )
            OUTPUT INSERTED.*
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, SYSDATETIMEOFFSET(), ?)
        ");
        $stmt->execute([
            $namaPekerja,
            $umur,
            $tanggalLahir,
            isset($body['asal_id']) && $body['asal_id'] !== '' ? (int)$body['asal_id'] : null,
            isset($body['karyawan_id']) && $body['karyawan_id'] !== '' ? (int)$body['karyawan_id'] : null,
            isset($body['vendor_id']) && $body['vendor_id'] !== '' ? (int)$body['vendor_id'] : null,
            $body['nama_pekerjaan'] ?? null,
            isset($body['pekerjaan_id']) && $body['pekerjaan_id'] !== '' ? (int)$body['pekerjaan_id'] : null,
            $body['deskripsi_pekerjaan'] ?? null,
            $body['area_kerja'] ?? null,
            $body['nama_safety'] ?? $user['nama_lengkap'],
            $body['nama_safety_vendor'] ?? null,
            $body['status_upload'] ?? Constants::UPLOAD_MANUAL
        ]);
        $row = $stmt->fetch();
        $insertedId = (int)$row['pekerja_id'];

        $fetchStmt = $pdo->prepare("
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            WHERE p.pekerja_id = ?
        ");
        $fetchStmt->execute([$insertedId]);
        $fullRow = $fetchStmt->fetch() ?: $row;

        Response::json(self::formatPekerja($fullRow), 201);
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
        if (array_key_exists('tanggal_lahir', $body)) {
            $body['tanggal_lahir'] = self::normalizeDate($body['tanggal_lahir']);
            if (!array_key_exists('umur', $body) && $body['tanggal_lahir']) {
                $body['umur'] = (new \DateTime())->diff(new \DateTime($body['tanggal_lahir']))->y;
            }
        }

        // Cek duplikat hanya bila nama, tanggal lahir, atau salah satu scope diubah.
        $efektifNama = array_key_exists('nama_pekerja', $body) ? trim((string)$body['nama_pekerja']) : (string)$existing['nama_pekerja'];
        $efektifTanggalLahir = array_key_exists('tanggal_lahir', $body) ? $body['tanggal_lahir'] : self::normalizeDate($existing['tanggal_lahir'] ?? null);
        $efektifAsalId = array_key_exists('asal_id', $body) ? ($body['asal_id'] !== '' && $body['asal_id'] !== null ? (int)$body['asal_id'] : null) : (isset($existing['asal_id']) && $existing['asal_id'] !== null ? (int)$existing['asal_id'] : null);
        $efektifKaryawanId = array_key_exists('karyawan_id', $body) ? ($body['karyawan_id'] !== '' && $body['karyawan_id'] !== null ? (int)$body['karyawan_id'] : null) : (isset($existing['karyawan_id']) && $existing['karyawan_id'] !== null ? (int)$existing['karyawan_id'] : null);
        $efektifVendorId = array_key_exists('vendor_id', $body) ? ($body['vendor_id'] !== '' && $body['vendor_id'] !== null ? (int)$body['vendor_id'] : null) : (isset($existing['vendor_id']) && $existing['vendor_id'] !== null ? (int)$existing['vendor_id'] : null);

        $isScopeDiubah = array_key_exists('nama_pekerja', $body)
            || array_key_exists('tanggal_lahir', $body)
            || array_key_exists('asal_id', $body)
            || array_key_exists('karyawan_id', $body)
            || array_key_exists('vendor_id', $body);
        if ($isScopeDiubah) {
            $dupId = self::findDuplicatePekerja(
                $pdo,
                $efektifNama,
                $efektifTanggalLahir,
                $efektifVendorId,
                $efektifKaryawanId,
                $efektifAsalId,
                $pekerjaId
            );
            if ($dupId !== null) {
                Response::conflict("Data pekerja '{$efektifNama}' dengan tanggal lahir yang sama sudah ada pada scope ini.");
            }
        }

        $fields = [
            'nama_pekerja', 'umur', 'tanggal_lahir', 'asal_id', 'karyawan_id', 'vendor_id',
            'nama_pekerjaan', 'pekerjaan_id', 'deskripsi_pekerjaan', 'area_kerja',
            'nama_safety', 'nama_safety_vendor', 'status_upload'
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

        $fetchStmt = $pdo->prepare("
            SELECT p.*,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan
            FROM ftw_pekerja p
            LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
            LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
            LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
            LEFT JOIN ftw_pekerjaan pk ON p.pekerjaan_id = pk.pekerjaan_id
            WHERE p.pekerja_id = ?
        ");
        $fetchStmt->execute([$pekerjaId]);
        $row = $fetchStmt->fetch() ?: $existing;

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

        // Delete antrean + health records first (FK NO ACTION: harus manual),
        // dalam satu transaksi agar tidak meninggalkan data yatim bila gagal.
        $pdo->beginTransaction();
        try {
            $pdo->prepare("DELETE FROM ftw_antrean_kesehatan WHERE pekerja_id = ?")->execute([$pekerjaId]);
            $pdo->prepare("DELETE FROM ftw_kesehatan WHERE pekerja_id = ?")->execute([$pekerjaId]);
            $pdo->prepare("DELETE FROM ftw_pekerja WHERE pekerja_id = ?")->execute([$pekerjaId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Response::json(["success" => true, "message" => "Pekerja berhasil dihapus."], 200);
    }

    /**
     * Download template Excel (.xlsx) untuk import data pekerja.
     */
    public static function downloadTemplate(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        // Tipe template: 'vendor' atau 'karyawan' (case-insensitive).
        $tipe = strtolower(trim((string)$request->getQuery('tipe')));
        if (!in_array($tipe, ['vendor', 'karyawan'], true)) {
            Response::validation("Parameter tipe wajib 'vendor' atau 'karyawan'.");
        }
        $isVendor = $tipe === 'vendor';

        $pdo = Database::getConnection();

        $karyawanOptions = array_column($pdo->query("SELECT tipe_karyawan FROM ftw_karyawan ORDER BY tipe_karyawan ASC")->fetchAll(), 'tipe_karyawan');
        $vendorOptions = array_column($pdo->query("SELECT nama_vendor FROM ftw_vendor ORDER BY nama_vendor ASC")->fetchAll(), 'nama_vendor');

        if ($isVendor) {
            $headers = [
                'Nama',
                'Tanggal Lahir (Cth Tanggal/Bulan/Tahun)',
                'Umur',
                'Nama Vendor',
                'Nama Safety Vendor',
            ];
            $columnOptions = [
                3 => $vendorOptions,          // Nama Vendor (dropdown)
            ];
        } else {
            $headers = [
                'Nama',
                'Tanggal Lahir (Cth Tanggal/Bulan/Tahun)',
                'Umur',
                'Tipe Karyawan',
                'Nama Safety Vendor',
            ];
            $columnOptions = [
                3 => $karyawanOptions,        // Tipe Karyawan (dropdown)
            ];
        }

        $binary = SimpleXlsx::createImportTemplateBinary(
            $headers,
            $columnOptions,
            'Template ' . ($isVendor ? 'Vendor' : 'Karyawan')
        );

        // Nama file: Template_Import_Pekerja_[Vendor|Karyawan]_[YYYY-MM-DD].xlsx.
        $filename = 'Template_Import_Pekerja_' . ($isVendor ? 'Vendor' : 'Karyawan') . '_'
            . (new \DateTime('now', new \DateTimeZone(Constants::APP_TIMEZONE)))->format('Y-m-d') . '.xlsx';

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header("Content-Disposition: attachment; filename=\"{$filename}\"");
        header('Content-Length: ' . strlen($binary));
        echo $binary;
        exit;
    }

    /**
     * Tentukan mode import dari kolom yang berhasil dipetakan.
     *
     * @param array $dbColumns Map kolom (0-based index => field DB).
     * @return string 'legacy' | 'vendor' | 'karyawan' | 'mixed' | 'unknown'
     */
    private static function detectImportMode(array $dbColumns): string {
        $fields = array_values($dbColumns);
        $hasAsal = in_array('nama_asal', $fields, true);
        $hasVendor = in_array('nama_vendor', $fields, true);
        $hasKaryawan = in_array('tipe_karyawan', $fields, true);

        // Template baru tidak boleh memuat kedua kolom penanda asal sekaligus.
        if (!$hasAsal && $hasVendor && $hasKaryawan) {
            return 'mixed';
        }
        // Kolom Asal -> template lama (perilaku tetap sama).
        if ($hasAsal) {
            return 'legacy';
        }
        if ($hasVendor) {
            return 'vendor';
        }
        if ($hasKaryawan) {
            return 'karyawan';
        }
        return 'unknown';
    }

    /**
     * Resolve asal_id berdasarkan kata kunci nama asal:
     * nama yang cocok /vendor|kontraktor/i dianggap vendor, sisanya karyawan.
     *
     * @return array{vendor: ?int, karyawan: ?int}
     */
    public static function resolveAsalIds(PDO $pdo): array {
        $rows = $pdo->query("SELECT asal_id, nama_asal FROM ftw_asal")->fetchAll();
        $result = ['vendor' => null, 'karyawan' => null];
        foreach ($rows as $row) {
            $nama = (string)($row['nama_asal'] ?? '');
            if (preg_match('/vendor|kontraktor/i', $nama)) {
                if ($result['vendor'] === null) {
                    $result['vendor'] = (int)$row['asal_id'];
                }
            } else {
                if ($result['karyawan'] === null) {
                    $result['karyawan'] = (int)$row['asal_id'];
                }
            }
        }
        return $result;
    }

    /**
     * Import data pekerja dari file Excel (.xlsx/.csv) yang diupload.
     */
    public static function importPekerja(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwMedisOrSafety($user);

        $file = $request->getFile('file');
        if (!$file || $file['error'] !== UPLOAD_ERR_OK) {
            Response::validation("File gagal diupload. Silakan coba lagi.");
        }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, ['xlsx', 'csv', 'txt'])) {
            Response::validation("Format file tidak didukung. Gunakan .xlsx atau .csv.");
        }

        try {
            $rows = SimpleXlsx::parseSpreadsheet($file['tmp_name'], $file['name']);
        } catch (\Throwable $e) {
            Response::validation("Gagal membaca file: " . $e->getMessage());
        }

        if (count($rows) < 1) {
            Response::validation("File kosong atau tidak memiliki data.");
        }

        // Remove header row and detect columns
        $headerRow = array_map('trim', $rows[0]);
        array_shift($rows);

        // Normalize a header label to a comparable key
        $normalizeHeader = function(string $h): string {
            $h = mb_strtolower(trim($h), 'UTF-8');
            $h = str_replace('_', ' ', $h);
            $h = preg_replace('/\s+/', ' ', $h);
            return trim($h);
        };

        // Canonical mapping: exact match (normalized) first
        $colExact = [
            'nama pekerja' => 'nama_pekerja',
            'nama' => 'nama_pekerja',
            'umur' => 'umur',
            'usia' => 'umur',
            'tanggal lahir' => 'tanggal_lahir',
            'tanggal lahir (cth tanggal/bulan/tahun)' => 'tanggal_lahir',
            'tanggal lahir (cth tanggal/bulan/ tahun)' => 'tanggal_lahir',
            'tgl lahir' => 'tanggal_lahir',
            'tanggal_lahir' => 'tanggal_lahir',
            'tgl_lahir' => 'tanggal_lahir',
            'birth date' => 'tanggal_lahir',
            'birth' => 'tanggal_lahir',
            'asal' => 'nama_asal',
            'tipe karyawan' => 'tipe_karyawan',
            'nama vendor' => 'nama_vendor',
            'vendor' => 'nama_vendor',
            'nama safety vendor' => 'nama_safety_vendor',
            'safety vendor' => 'nama_safety_vendor',
            'nama safety' => 'nama_safety',
            'nama safety ehfs' => 'nama_safety',
            'nama safety (ehfs)' => 'nama_safety',
            'safety ehfs' => 'nama_safety',
            'nama safety karyawan' => 'nama_safety',
            'safety' => 'nama_safety',
            'jenis pekerjaan' => 'jenis_pekerjaan',
            'jenis' => 'jenis_pekerjaan',
            'nama pekerjaan' => 'nama_pekerjaan',
            'pekerjaan' => 'nama_pekerjaan',
            'deskripsi pekerjaan' => 'deskripsi_pekerjaan',
            'area kerja' => 'area_kerja',
            'area' => 'area_kerja',
        ];

        // Fallback fuzzy match (normalized), most specific first
        $colFuzzy = [
            'tanggal lahir' => 'tanggal_lahir',
            'tgl lahir' => 'tanggal_lahir',
            'nama safety vendor' => 'nama_safety_vendor',
            'safety vendor' => 'nama_safety_vendor',
            'nama safety' => 'nama_safety',
            'safety ehfs' => 'nama_safety',
            'jenis pekerjaan' => 'jenis_pekerjaan',
            'jenis' => 'jenis_pekerjaan',
            'nama pekerjaan' => 'nama_pekerjaan',
            'nama pekerja' => 'nama_pekerja',
            'nama vendor' => 'nama_vendor',
            'vendor' => 'nama_vendor',
            'tipe karyawan' => 'tipe_karyawan',
            'safety' => 'nama_safety',
            'deskripsi pekerjaan' => 'deskripsi_pekerjaan',
            'pekerjaan' => 'nama_pekerjaan',
            'area kerja' => 'area_kerja',
            'area' => 'area_kerja',
            'asal' => 'nama_asal',
            'umur' => 'umur',
            'usia' => 'umur',
        ];

        $dbColumns = [];
        foreach ($headerRow as $i => $hRaw) {
            $norm = $normalizeHeader($hRaw);
            $field = null;

            if ($norm === '') {
                continue; // abaikan kolom kosong
            }
            if (isset($colExact[$norm])) {
                $field = $colExact[$norm];
            } else {
                foreach ($colFuzzy as $key => $f) {
                    if (str_contains($norm, $key)) {
                        $field = $f;
                        break;
                    }
                }
            }

            if ($field === null) {
                Response::validation("Kolom header tidak dikenal: '" . $hRaw . "'. Gunakan template yang disediakan.");
            }
            $dbColumns[$i] = $field;
        }

        // Validate required column exists
        $hasNama = false;
        foreach ($dbColumns as $field) {
            if ($field === 'nama_pekerja') {
                $hasNama = true;
                break;
            }
        }
        if (!$hasNama) {
            Response::validation("Kolom 'Nama Pekerja' wajib ada di file excel.");
        }

        // Tentukan mode template (legacy/vendor/karyawan/mixed/unknown).
        $importMode = self::detectImportMode($dbColumns);
        if ($importMode === 'mixed') {
            Response::validation("File memuat kolom 'Nama Vendor' dan 'Tipe Karyawan' sekaligus. Gunakan Template Vendor atau Template Karyawan.");
        }
        if ($importMode === 'unknown') {
            Response::validation("Tidak dapat mengenali jenis template. Gunakan Template Vendor atau Template Karyawan.");
        }

        $pdo = Database::getConnection();

        // Untuk mode vendor/karyawan, asal_id diisi otomatis dari master ftw_asal.
        $templateAsalId = null;
        if ($importMode === 'vendor' || $importMode === 'karyawan') {
            $asalIds = self::resolveAsalIds($pdo);
            $templateAsalId = $importMode === 'vendor' ? $asalIds['vendor'] : $asalIds['karyawan'];
            if (!$templateAsalId) {
                $label = $importMode === 'vendor' ? 'Vendor/Kontraktor' : 'Karyawan SMART';
                Response::error("Data asal '{$label}' tidak ditemukan pada master ftw_asal. Hubungi administrator.", 500);
            }
        }

        // Fetch lookup mappings
        $asalMap = $pdo->query("SELECT nama_asal, asal_id FROM ftw_asal")->fetchAll(PDO::FETCH_KEY_PAIR);
        $karyawanMap = $pdo->query("SELECT tipe_karyawan, karyawan_id FROM ftw_karyawan")->fetchAll(PDO::FETCH_KEY_PAIR);
        $vendorMap = $pdo->query("SELECT nama_vendor, vendor_id FROM ftw_vendor")->fetchAll(PDO::FETCH_KEY_PAIR);
        $pekerjaanMap = $pdo->query("SELECT jenis_pekerjaan, pekerjaan_id FROM ftw_pekerjaan")->fetchAll(PDO::FETCH_KEY_PAIR);

        $lowerAsalMap = [];
        foreach ($asalMap as $nama => $id) {
            $lowerAsalMap[mb_strtolower($nama, 'UTF-8')] = $id;
        }
        $lowerKaryawanMap = [];
        foreach ($karyawanMap as $nama => $id) {
            $lowerKaryawanMap[mb_strtolower($nama, 'UTF-8')] = $id;
        }
        $lowerVendorMap = [];
        foreach ($vendorMap as $nama => $id) {
            $lowerVendorMap[mb_strtolower($nama, 'UTF-8')] = $id;
        }
        $lowerPekerjaanMap = [];
        foreach ($pekerjaanMap as $nama => $id) {
            $lowerPekerjaanMap[mb_strtolower($nama, 'UTF-8')] = $id;
        }

        $insertSql = "
            INSERT INTO ftw_pekerja (
                nama_pekerja, umur, tanggal_lahir, asal_id, karyawan_id, vendor_id,
                nama_pekerjaan, pekerjaan_id, deskripsi_pekerjaan, area_kerja,
                nama_safety, nama_safety_vendor, submitted_at, status_upload
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, SYSDATETIMEOFFSET(), ?)
        ";
        $insertStmt = $pdo->prepare($insertSql);

        $imported = 0;
        $errors = [];
        $seenKeys = [];

        $pdo->beginTransaction();
        try {
            foreach ($rows as $rowIdx => $row) {
                $data = [];
                foreach ($dbColumns as $colIdx => $field) {
                    $data[$field] = isset($row[$colIdx]) ? trim($row[$colIdx]) : '';
                }

                $nama = $data['nama_pekerja'] ?? '';
                if ($nama === '') {
                    $errors[] = "Baris " . ($rowIdx + 2) . ": Nama pekerja kosong, dilewati.";
                    continue;
                }

                // Map text lookups to IDs
                // Mode vendor/karyawan: asal diisi otomatis, kolom penanda wajib diisi.
                $asalId = null;
                if ($importMode === 'vendor' || $importMode === 'karyawan') {
                    $asalId = $templateAsalId;
                    if ($importMode === 'vendor' && ($data['nama_vendor'] ?? '') === '') {
                        $errors[] = "Baris " . ($rowIdx + 2) . " ({$nama}): Nama Vendor wajib diisi.";
                        continue;
                    }
                    if ($importMode === 'karyawan' && ($data['tipe_karyawan'] ?? '') === '') {
                        $errors[] = "Baris " . ($rowIdx + 2) . " ({$nama}): Tipe Karyawan wajib diisi.";
                        continue;
                    }
                } elseif (!empty($data['nama_asal'])) {
                    $lower = mb_strtolower($data['nama_asal'], 'UTF-8');
                    $asalId = $lowerAsalMap[$lower] ?? null;
                    if (!$asalId) {
                        $errors[] = "Baris " . ($rowIdx + 2) . " ({$nama}): Asal '{$data['nama_asal']}' tidak dikenal.";
                        continue;
                    }
                }

                // Dukungan pengisian dropdown & manual untuk Tipe Karyawan
                $karyawanId = null;
                if (!empty($data['tipe_karyawan'])) {
                    $lower = mb_strtolower($data['tipe_karyawan'], 'UTF-8');
                    $karyawanId = $lowerKaryawanMap[$lower] ?? null;
                    if (!$karyawanId) {
                        $rawKaryawan = trim($data['tipe_karyawan']);
                        $insKaryawan = $pdo->prepare("INSERT INTO ftw_karyawan (tipe_karyawan) VALUES (?)");
                        $insKaryawan->execute([$rawKaryawan]);
                        $karyawanId = (int)$pdo->lastInsertId();
                        $lowerKaryawanMap[$lower] = $karyawanId;
                    }
                }

                // Dukungan pengisian dropdown & manual untuk Nama Vendor
                $vendorId = null;
                if (!empty($data['nama_vendor'])) {
                    $lower = mb_strtolower($data['nama_vendor'], 'UTF-8');
                    $vendorId = $lowerVendorMap[$lower] ?? null;
                    if (!$vendorId) {
                        $rawVendor = trim($data['nama_vendor']);
                        $insVendor = $pdo->prepare("INSERT INTO ftw_vendor (nama_vendor) VALUES (?)");
                        $insVendor->execute([$rawVendor]);
                        $vendorId = (int)$pdo->lastInsertId();
                        $lowerVendorMap[$lower] = $vendorId;
                    }
                }

                $pekerjaanId = null;
                if (!empty($data['jenis_pekerjaan'])) {
                    $lower = mb_strtolower($data['jenis_pekerjaan'], 'UTF-8');
                    $pekerjaanId = $lowerPekerjaanMap[$lower] ?? null;
                    if (!$pekerjaanId) {
                        $rawPekerjaan = trim($data['jenis_pekerjaan']);
                        $insPekerjaan = $pdo->prepare("INSERT INTO ftw_pekerjaan (jenis_pekerjaan) VALUES (?)");
                        $insPekerjaan->execute([$rawPekerjaan]);
                        $pekerjaanId = (int)$pdo->lastInsertId();
                        $lowerPekerjaanMap[$lower] = $pekerjaanId;
                    }
                }

                // Tanggal Lahir & Umur: auto hitung umur jika tanggal lahir diisi dan umur kosong
                $tanggalLahir = self::normalizeDate($data['tanggal_lahir'] ?? null);
                $umur = (isset($data['umur']) && $data['umur'] !== '') ? (int)$data['umur'] : null;
                if ($umur === null && $tanggalLahir !== null) {
                    $umur = (new \DateTime())->diff(new \DateTime($tanggalLahir))->y;
                }

                // Tolak duplikat nama + tanggal lahir dalam scope yang sama,
                // baik terhadap baris DB (termasuk yang baru disisipkan di transaksi ini)
                // maupun antar baris dalam file yang sama.
                if ($tanggalLahir !== null) {
                    $scopeKey = $vendorId !== null ? 'v:' . $vendorId
                        : ($karyawanId !== null ? 'k:' . $karyawanId
                        : ($asalId !== null ? 'a:' . $asalId : 'n:'));
                    $seenKey = mb_strtolower($nama, 'UTF-8') . '|' . $tanggalLahir . '|' . $scopeKey;
                    $dupId = self::findDuplicatePekerja($pdo, $nama, $tanggalLahir, $vendorId, $karyawanId, $asalId);
                    if ($dupId !== null || isset($seenKeys[$seenKey])) {
                        $errors[] = "Baris " . ($rowIdx + 2) . " ({$nama}): Duplikat - sudah ada pekerja dengan nama & tanggal lahir sama pada scope ini.";
                        continue;
                    }
                    $seenKeys[$seenKey] = true;
                }

                try {
                    $insertStmt->execute([
                        $nama,
                        $umur,
                        $tanggalLahir,
                        $asalId,
                        $karyawanId,
                        $vendorId,
                        ($data['nama_pekerjaan'] ?? null) ?: null,
                        $pekerjaanId,
                        ($data['deskripsi_pekerjaan'] ?? null) ?: null,
                        ($data['area_kerja'] ?? null) ?: null,
                        ($data['nama_safety'] ?? null) ?: null,
                        ($data['nama_safety_vendor'] ?? null) ?: null,
                        Constants::UPLOAD_PENDING,
                    ]);
                    $imported++;
                } catch (\Throwable $e) {
                    $errors[] = "Baris " . ($rowIdx + 2) . " ({$nama}): Gagal simpan - " . $e->getMessage();
                }
            }

            if ($imported > 0) {
                $pdo->commit();
            } else {
                $pdo->rollBack();
            }
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error("Terjadi kegagalan saat import data: " . $e->getMessage(), 500);
        }

        Response::json([
            'success' => true,
            'imported' => $imported,
            'errors' => $errors,
            'message' => $imported > 0
                ? "Berhasil mengimpor {$imported} data pekerja."
                : "Tidak ada data yang berhasil diimpor."
        ]);
    }
}
