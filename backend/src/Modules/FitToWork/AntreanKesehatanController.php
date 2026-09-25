<?php

namespace App\Modules\FitToWork;

use App\Config\Database;
use App\Core\Constants;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use App\Utils\SimpleXlsx;
use PDO;

/**
 * Antrean pemeriksaan kesehatan pekerja.
 *
 * Pekerja TIDAK otomatis muncul di halaman Data Kesehatan. Hanya pekerja yang
 * dipilih lewat Import Excel (ber-scope satu Tipe Karyawan ATAU satu Vendor)
 * yang masuk antrean. Antrean di-reset secara harian lewat kolom
 * `tanggal_antrean` (tanpa cron): tampilan hari ini hanya query tanggal tsb.
 */
class AntreanKesehatanController {

    private static function formatAntrean(array $row): array {
        return [
            'antrean_id' => (int)$row['antrean_id'],
            'pekerja_id' => (int)$row['pekerja_id'],
            'tanggal_antrean' => $row['tanggal_antrean'] ?? null,
            'status_antrean' => $row['status_antrean'] ?? null,
            'kesehatan_id' => isset($row['kesehatan_id']) && $row['kesehatan_id'] !== null ? (int)$row['kesehatan_id'] : null,
            'catatan' => $row['catatan'] ?? null,
            'created_at' => $row['created_at'] ?? null,
            'created_by' => $row['created_by'] ?? null,
            'completed_at' => $row['completed_at'] ?? null,
            // Data pekerja (join)
            'nama_pekerja' => $row['nama_pekerja'] ?? null,
            'umur' => isset($row['umur']) && $row['umur'] !== null ? (int)$row['umur'] : null,
            'area_kerja' => $row['area_kerja'] ?? null,
            'nama_asal' => $row['asal_nama'] ?? null,
            'asal_nama' => $row['asal_nama'] ?? null,
            'jenis_pekerjaan' => $row['jenis_pekerjaan'] ?? null,
            'nama_pekerjaan' => $row['nama_pekerjaan'] ?? null,
            'tipe_karyawan' => $row['karyawan_tipe'] ?? null,
            'karyawan_tipe' => $row['karyawan_tipe'] ?? null,
            'nama_vendor' => $row['vendor_nama'] ?? null,
            'vendor_nama' => $row['vendor_nama'] ?? null,
            // Status pemeriksaan terakhir (dari ftw_kesehatan)
            'total_kesehatan' => isset($row['total_kesehatan']) ? (int)$row['total_kesehatan'] : 0,
            'latest_status_kondisi' => $row['latest_status_kondisi'] ?? null,
            'latest_kesehatan_at' => $row['latest_kesehatan_at'] ?? null,
        ];
    }

    /**
     * Normalisasi nilai tanggal menjadi 'Y-m-d', atau null jika tidak valid.
     *
     * Sengaja hanya menerima format ISO (Y-m-d) dan format Indonesia yang tidak
     * ambigu (dd/mm/yyyy, dd-mm-yyyy). Format ambigu seperti "03/04/2026"
     * TIDAK ditebak sebagai m/d/Y agar tidak salah tanggal; lebih baik
     * dilaporkan sebagai warning (lihat normalizeDateChecked).
     */
    private static function normalizeDate(?string $value): ?string {
        if ($value === null || trim($value) === '') {
            return null;
        }
        $value = trim($value);
        $formats = ['Y-m-d', 'd/m/Y', 'd-m-Y'];
        foreach ($formats as $fmt) {
            $dt = \DateTime::createFromFormat($fmt, $value);
            if ($dt && $dt->format($fmt) === $value) {
                return $dt->format('Y-m-d');
            }
        }
        return null;
    }

    /**
     * Seperti normalizeDate, tetapi membedakan "kosong" (pakai default hari ini)
     * dari "ada isi tapi tidak valid" (perlu dilaporkan sebagai warning).
     *
     * @return array{0:?string,1:bool} [tanggal|today|null, adaWarna=false jika kosong]
     */
    private static function normalizeDateChecked(?string $value): array {
        if ($value === null || trim($value) === '') {
            return [null, false]; // kosong -> pemanggil pakai default hari ini
        }
        $normalized = self::normalizeDate($value);
        if ($normalized === null) {
            return [null, true]; // ada isi tapi tidak valid
        }
        return [$normalized, false];
    }

    private static function today(): string {
        return (new \DateTime('now', new \DateTimeZone(Constants::APP_TIMEZONE)))->format('Y-m-d');
    }

    /**
     * Daftar entri antrean + detail pekerja, difilter per tanggal (default hari ini).
     */
    public static function listAntrean(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $tanggal = self::normalizeDate($request->getQuery('tanggal')) ?? self::today();
        $status = $request->getQuery('status');
        $search = $request->getQuery('search');

        $where = ["ar.tanggal_antrean = CAST(? AS date)"];
        $params = [$tanggal];

        // Default: sembunyikan entri yang dibatalkan; sertakan jika diminta eksplisit.
        if ($status && in_array($status, [Constants::ANTREAN_MENUNGGU, Constants::ANTREAN_SELESAI, Constants::ANTREAN_DIBATALKAN], true)) {
            $where[] = "ar.status_antrean = ?";
            $params[] = $status;
        } else {
            $where[] = "ar.status_antrean <> ?";
            $params[] = Constants::ANTREAN_DIBATALKAN;
        }

        if ($search) {
            $where[] = "(p.nama_pekerja LIKE ? OR v.nama_vendor LIKE ? OR k.tipe_karyawan LIKE ? OR a.nama_asal LIKE ? OR p.area_kerja LIKE ?)";
            $term = "%{$search}%";
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
        }

        $whereSql = implode(" AND ", $where);

        $selectSql = "
            SELECT ar.*,
                   p.nama_pekerja, p.umur, p.area_kerja, p.nama_pekerjaan,
                   a.nama_asal AS asal_nama,
                   k.tipe_karyawan AS karyawan_tipe,
                   v.nama_vendor AS vendor_nama,
                   pk.jenis_pekerjaan AS jenis_pekerjaan,
                   ISNULL(stat.total_kesehatan, 0) AS total_kesehatan,
                   latest.status_kondisi AS latest_status_kondisi,
                   latest.submitted_at AS latest_kesehatan_at
            FROM ftw_antrean_kesehatan ar
            JOIN ftw_pekerja p ON p.pekerja_id = ar.pekerja_id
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
            ORDER BY ar.status_antrean ASC, ar.created_at ASC, ar.antrean_id ASC
        ";

        $pdo = Database::getConnection();

        $pageParam = $request->getQuery('page');
        $sizeParam = $request->getQuery('size');
        $paginationRequested = ($pageParam !== null || $sizeParam !== null);

        if ($paginationRequested) {
            $page = max(1, (int)($pageParam ?? 1));
            $size = max(1, min(100, (int)($sizeParam ?? 20)));
            $skip = ($page - 1) * $size;

            $countStmt = $pdo->prepare("
                SELECT COUNT(*)
                FROM ftw_antrean_kesehatan ar
                JOIN ftw_pekerja p ON p.pekerja_id = ar.pekerja_id
                LEFT JOIN ftw_asal a ON p.asal_id = a.asal_id
                LEFT JOIN ftw_karyawan k ON p.karyawan_id = k.karyawan_id
                LEFT JOIN ftw_vendor v ON p.vendor_id = v.vendor_id
                WHERE {$whereSql}
            ");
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
                'data' => array_map([self::class, 'formatAntrean'], $rows),
                'total' => $total,
                'page' => $page,
                'size' => $size,
                'tanggal' => $tanggal,
            ]);
        }

        // Legacy: tanpa pagination -> array, dibatasi.
        $stmt = $pdo->prepare(str_replace("SELECT ar.*,", "SELECT TOP " . Constants::LEGACY_LIST_LIMIT . " ar.*,", $selectSql));
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        Response::json(array_map([self::class, 'formatAntrean'], $rows));
    }

    /**
     * Ringkasan antrean per tanggal (untuk kartu statistik).
     */
    public static function summaryAntrean(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $tanggal = self::normalizeDate($request->getQuery('tanggal')) ?? self::today();

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("
            SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN status_antrean = ? THEN 1 ELSE 0 END) AS menunggu,
                SUM(CASE WHEN status_antrean = ? THEN 1 ELSE 0 END) AS selesai
            FROM ftw_antrean_kesehatan
            WHERE tanggal_antrean = CAST(? AS date)
        ");
        $stmt->execute([Constants::ANTREAN_MENUNGGU, Constants::ANTREAN_SELESAI, $tanggal]);
        $row = $stmt->fetch() ?: [];

        Response::json([
            'tanggal' => $tanggal,
            'total' => (int)($row['total'] ?? 0),
            'menunggu' => (int)($row['menunggu'] ?? 0),
            'selesai' => (int)($row['selesai'] ?? 0),
        ]);
    }

    /**
     * Opsi dropdown scope: hanya Tipe Karyawan / Vendor yang SUDAH punya pekerja.
     */
    public static function scopeOptions(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();

        $karyawan = array_map(function ($r) {
            return ['karyawan_id' => (int)$r['karyawan_id'], 'tipe_karyawan' => $r['tipe_karyawan']];
        }, $pdo->query("
            SELECT k.karyawan_id, k.tipe_karyawan
            FROM ftw_karyawan k
            WHERE EXISTS (SELECT 1 FROM ftw_pekerja p WHERE p.karyawan_id = k.karyawan_id)
            ORDER BY k.tipe_karyawan ASC
        ")->fetchAll());

        $vendor = array_map(function ($r) {
            return ['vendor_id' => (int)$r['vendor_id'], 'nama_vendor' => $r['nama_vendor']];
        }, $pdo->query("
            SELECT v.vendor_id, v.nama_vendor
            FROM ftw_vendor v
            WHERE EXISTS (SELECT 1 FROM ftw_pekerja p WHERE p.vendor_id = v.vendor_id)
            ORDER BY v.nama_vendor ASC
        ")->fetchAll());

        header('Cache-Control: private, max-age=60');
        Response::json(['karyawan' => $karyawan, 'vendor' => $vendor]);
    }

    /**
     * Validasi & resolusi parameter scope_type/scope_id menjadi klausa SQL.
     *
     * @return array{0:string,1:int,2:string} [kolom pekerja, scope_id, label scope]
     */
    private static function resolveScope(string $scopeType, int $scopeId): array {
        if ($scopeType === Constants::SCOPE_KARYAWAN) {
            return ['p.karyawan_id', $scopeId, 'Tipe Karyawan'];
        }
        if ($scopeType === Constants::SCOPE_VENDOR) {
            return ['p.vendor_id', $scopeId, 'Vendor'];
        }
        Response::validation("Jenis scope tidak valid. Pilih Tipe Karyawan atau Vendor.");
        exit; // unreachable, Response::validation menghentikan eksekusi
    }

    /**
     * Daftar pekerja sesuai scope (untuk dropdown template & header info).
     */
    private static function getScopedWorkers(PDO $pdo, string $scopeColumn, int $scopeId): array {
        $stmt = $pdo->prepare("
            SELECT p.pekerja_id, p.nama_pekerja, p.area_kerja
            FROM ftw_pekerja p
            WHERE {$scopeColumn} = ?
            ORDER BY p.nama_pekerja ASC
        ");
        $stmt->execute([$scopeId]);
        return $stmt->fetchAll();
    }

    /**
     * Nama tampilan scope yang dipakai sebagai bagian nama file template.
     * Vendor -> nama_vendor; Karyawan -> tipe_karyawan (karena tidak ada vendor).
     */
    private static function getScopeName(PDO $pdo, string $scopeType, int $scopeId): string {
        if ($scopeType === Constants::SCOPE_VENDOR) {
            $stmt = $pdo->prepare("SELECT nama_vendor FROM ftw_vendor WHERE vendor_id = ?");
        } elseif ($scopeType === Constants::SCOPE_KARYAWAN) {
            $stmt = $pdo->prepare("SELECT tipe_karyawan FROM ftw_karyawan WHERE karyawan_id = ?");
        } else {
            return 'Antrean';
        }
        $stmt->execute([$scopeId]);
        $name = (string)($stmt->fetchColumn() ?: '');
        return $name !== '' ? $name : 'Antrean';
    }

    /**
     * Bersihkan nama scope agar aman dipakai sebagai nama file unduhan
     * (buang karakter ilegal Windows: \ / : * ? " < > | dan kontrol).
     */
    private static function sanitizeFilenamePart(string $name): string {
        $name = preg_replace('#[\\\\/:*?"<>|\x00-\x1F]#u', ' ', $name);
        $name = preg_replace('/\s+/u', ' ', (string)$name);
        $name = trim((string)$name, " .");
        return $name !== '' ? $name : 'Antrean';
    }

    /**
     * Download template Excel antrean, dengan dropdown Nama Pekerja yang
     * discope ke Tipe Karyawan ATAU Vendor terpilih.
     */
    public static function downloadTemplate(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $scopeType = (string)$request->getQuery('scope_type');
        $scopeId = (int)$request->getQuery('scope_id');
        if (!$scopeId) {
            Response::validation("Pilih Tipe Karyawan atau Vendor terlebih dahulu.");
        }
        [$scopeColumn, $scopeId, $scopeLabel] = self::resolveScope($scopeType, $scopeId);

        $pdo = Database::getConnection();
        $workers = self::getScopedWorkers($pdo, $scopeColumn, $scopeId);

        if (empty($workers)) {
            Response::validation("Belum ada data pekerja untuk pilihan {$scopeLabel} tersebut.");
        }

        $namaOptions = [];
        foreach ($workers as $w) {
            $namaOptions[] = $w['nama_pekerja'];
        }
        $namaOptions = array_values(array_unique($namaOptions));

        $headers = ['Nama Pekerja', 'Tanggal Rencana'];
        $columnOptions = [
            0 => $namaOptions, // Nama Pekerja
        ];

        $binary = SimpleXlsx::createImportTemplateBinary($headers, $columnOptions);

        // Nama file: [nama_vendor/tipe_karyawan]_[YYYY-MM-DD].xlsx
        // Tanggal = hari unduh; nama di-sanitasi agar aman sebagai nama file.
        $scopeName = self::sanitizeFilenamePart(self::getScopeName($pdo, $scopeType, $scopeId));
        $filename = $scopeName . '_' . self::today() . '.xlsx';
        // Fallback ASCII untuk header Content-Disposition (hindari nama non-ASCII
        // pada klien lama), plus filename* UTF-8 untuk nama yang mengandung
        // karakter khusus.
        $asciiName = preg_replace('/[^\x20-\x7E]/', '_', $filename);
        $asciiName = str_replace(['"', '\\'], '_', (string)$asciiName);

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header("Content-Disposition: attachment; filename=\"{$asciiName}\"; filename*=UTF-8''" . rawurlencode($filename));
        header('Content-Length: ' . strlen($binary));
        echo $binary;
        exit;
    }

    /**
     * Import antrean dari file Excel (.xlsx/.csv).
     *
     * Field: file (multipart), scope_type (karyawan|vendor), scope_id (int).
     */
    public static function importAntrean(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $scopeType = (string)$request->getBody('scope_type');
        $scopeId = (int)$request->getBody('scope_id');
        if (!$scopeId) {
            Response::validation("Pilih Tipe Karyawan atau Vendor terlebih dahulu.");
        }
        [$scopeColumn, $scopeId, $scopeLabel] = self::resolveScope($scopeType, $scopeId);

        $file = $request->getFile('file');
        if (!$file || $file['error'] !== UPLOAD_ERR_OK) {
            Response::validation("File gagal diupload. Silakan coba lagi.");
        }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, ['xlsx', 'csv', 'txt'], true)) {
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

        // Header row -> mapping kolom.
        $headerRow = array_map('trim', $rows[0]);
        array_shift($rows);

        $normalizeHeader = function (string $h): string {
            $h = mb_strtolower(trim($h), 'UTF-8');
            $h = str_replace('_', ' ', $h);
            $h = preg_replace('/\s+/', ' ', $h);
            return trim($h);
        };

        $colExact = [
            'nama pekerja' => 'nama_pekerja',
            'nama' => 'nama_pekerja',
            'tanggal rencana' => 'tanggal_rencana',
            'tanggal' => 'tanggal_rencana',
        ];

        $dbColumns = [];
        foreach ($headerRow as $i => $hRaw) {
            $norm = $normalizeHeader((string)$hRaw);
            if ($norm === '') {
                continue;
            }
            if (isset($colExact[$norm])) {
                $dbColumns[$i] = $colExact[$norm];
            } else {
                Response::validation("Kolom header tidak dikenal: '" . $hRaw . "'. Gunakan template yang disediakan.");
            }
        }

        $hasNama = in_array('nama_pekerja', $dbColumns, true);
        if (!$hasNama) {
            Response::validation("Kolom 'Nama Pekerja' wajib ada di file excel.");
        }

        $pdo = Database::getConnection();
        $today = self::today();

        // Query pencocokan pekerja per baris: nama + scope (Area Kerja tidak
        // dipakai lagi sebagai kunci pencocokan).
        $matchStmt = $pdo->prepare("
            SELECT p.pekerja_id
            FROM ftw_pekerja p
            WHERE LOWER(LTRIM(RTRIM(p.nama_pekerja))) = LOWER(?)
              AND {$scopeColumn} = ?
        ");

        $insertStmt = $pdo->prepare("
            INSERT INTO ftw_antrean_kesehatan (
                pekerja_id, tanggal_antrean, status_antrean, catatan, created_by
            )
            VALUES (?, ?, ?, ?, ?)
        ");

        // Cek entri aktif (menunggu) yang sudah ada untuk pekerja + tanggal.
        $activeStmt = $pdo->prepare("
            SELECT COUNT(*) FROM ftw_antrean_kesehatan
            WHERE pekerja_id = ? AND tanggal_antrean = CAST(? AS date) AND status_antrean = ?
        ");

        $queued = 0;
        $skipped = 0;
        $errors = [];
        $warnings = [];

        $pdo->beginTransaction();
        try {
            foreach ($rows as $rowIdx => $row) {
                $data = [];
                foreach ($dbColumns as $colIdx => $field) {
                    $data[$field] = isset($row[$colIdx]) ? trim((string)$row[$colIdx]) : '';
                }

                $nama = $data['nama_pekerja'] ?? '';
                $baris = $rowIdx + 2;

                if ($nama === '') {
                    $errors[] = "Baris {$baris}: Nama pekerja kosong, dilewati.";
                    continue;
                }

                [$parsedTanggal, $tanggalTidakValid] = self::normalizeDateChecked($data['tanggal_rencana'] ?? '');
                if ($tanggalTidakValid) {
                    $warnings[] = "Baris {$baris} ({$nama}): Tanggal Rencana '" . ($data['tanggal_rencana'] ?? '') . "' tidak dikenali, memakai tanggal hari ini.";
                }
                $tanggalAntrean = $parsedTanggal ?? $today;

                $matchStmt->execute([$nama, $scopeId]);
                $matches = $matchStmt->fetchAll(PDO::FETCH_COLUMN);

                if (count($matches) === 0) {
                    $errors[] = "Baris {$baris} ({$nama}): pekerja tidak ditemukan untuk {$scopeLabel} terpilih.";
                    continue;
                }
                if (count($matches) > 1) {
                    $warnings[] = "Baris {$baris} ({$nama}): cocok dengan " . count($matches) . " pekerja, semua dimasukkan antrean.";
                }

                foreach ($matches as $pekerjaId) {
                    $pekerjaId = (int)$pekerjaId;

                    $activeStmt->execute([$pekerjaId, $tanggalAntrean, Constants::ANTREAN_MENUNGGU]);
                    if ((int)$activeStmt->fetchColumn() > 0) {
                        $skipped++;
                        continue;
                    }

                    try {
                        $insertStmt->execute([
                            $pekerjaId,
                            $tanggalAntrean,
                            Constants::ANTREAN_MENUNGGU,
                            count($matches) > 1 ? 'Nama duplikat pada scope yang sama' : null,
                            $user['nama_lengkap'],
                        ]);
                        $queued++;
                    } catch (\PDOException $e) {
                        // Hanya tangkap pelanggaran unique index (race duplikasi):
                        // SQLSTATE 23000, driver error 2601/2627. Error lain
                        // (FK putus, koneksi, izin) HARUS diteruskan agar tidak
                        // tersembunyi sebagai "skipped".
                        $sqlState = $e->getCode();
                        $driverCode = (int)($e->errorInfo[1] ?? 0);
                        $isDuplicate = $sqlState === '23000' || in_array($driverCode, [2601, 2627], true);
                        if (!$isDuplicate) {
                            throw $e;
                        }
                        $skipped++;
                    }
                }
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error("Terjadi kegagalan saat import antrean: " . $e->getMessage(), 500);
        }

        Response::json([
            'success' => true,
            'queued' => $queued,
            'skipped' => $skipped,
            'errors' => $errors,
            'warnings' => $warnings,
            'message' => $queued > 0
                ? "Berhasil menambahkan {$queued} pekerja ke antrean."
                : "Tidak ada pekerja baru yang masuk antrean.",
        ]);
    }

    /**
     * Batalkan entri antrean yang masih menunggu (soft-cancel).
     */
    public static function deleteAntrean(Request $request, int $antreanId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT antrean_id, status_antrean FROM ftw_antrean_kesehatan WHERE antrean_id = ?");
        $stmt->execute([$antreanId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::notFound("Antrean");
        }
        if ($row['status_antrean'] === Constants::ANTREAN_SELESAI) {
            Response::conflict("Antrean sudah selesai diperiksa dan tidak dapat dibatalkan.");
        }
        if ($row['status_antrean'] === Constants::ANTREAN_DIBATALKAN) {
            Response::json(['success' => true, 'message' => 'Antrean sudah dibatalkan sebelumnya.'], 200);
        }

        $pdo->prepare("UPDATE ftw_antrean_kesehatan SET status_antrean = ? WHERE antrean_id = ?")
            ->execute([Constants::ANTREAN_DIBATALKAN, $antreanId]);

        Response::json([
            'success' => true,
            'message' => 'Pekerja berhasil dikeluarkan dari antrean.',
        ], 200);
    }

    /**
     * Tambah pekerja secara manual ke antrean (POST /api/fittowork/antrean).
     */
    public static function createAntrean(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $pekerjaId = (int)$request->getBody('pekerja_id');
        if (!$pekerjaId) {
            Response::validation("Pekerja wajib dipilih.");
        }

        $tanggal = self::normalizeDate((string)$request->getBody('tanggal_antrean')) ?? self::today();
        $catatan = trim((string)$request->getBody('catatan'));

        $pdo = Database::getConnection();

        // Pastikan pekerja ada
        $pStmt = $pdo->prepare("SELECT pekerja_id, nama_pekerja FROM ftw_pekerja WHERE pekerja_id = ?");
        $pStmt->execute([$pekerjaId]);
        $pekerja = $pStmt->fetch();
        if (!$pekerja) {
            Response::notFound("Pekerja");
        }

        // Cek apakah sudah ada antrean berstatus 'menunggu' untuk pekerja ini pada tanggal tersebut
        $checkStmt = $pdo->prepare("
            SELECT antrean_id FROM ftw_antrean_kesehatan
            WHERE pekerja_id = ? AND tanggal_antrean = CAST(? AS date) AND status_antrean = ?
        ");
        $checkStmt->execute([$pekerjaId, $tanggal, Constants::ANTREAN_MENUNGGU]);
        if ($checkStmt->fetch()) {
            Response::conflict("Pekerja '{$pekerja['nama_pekerja']}' sudah berada dalam antrean aktif untuk tanggal {$tanggal}.");
        }

        $insertStmt = $pdo->prepare("
            INSERT INTO ftw_antrean_kesehatan (
                pekerja_id, tanggal_antrean, status_antrean, catatan, created_by
            )
            VALUES (?, ?, ?, ?, ?)
        ");
        $userName = $user['nama_lengkap'] ?? $user['email'] ?? 'Petugas Medis';
        $insertStmt->execute([
            $pekerjaId,
            $tanggal,
            Constants::ANTREAN_MENUNGGU,
            $catatan !== '' ? $catatan : null,
            $userName,
        ]);

        Response::json([
            'success' => true,
            'message' => "Pekerja '{$pekerja['nama_pekerja']}' berhasil ditambahkan ke antrean.",
        ], 201);
    }

    /**
     * Kosongkan/reset semua antrean berstatus 'menunggu' pada tanggal tertentu (DELETE /api/fittowork/antrean/reset).
     */
    public static function resetAntrean(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireFtwPetugasMedis($user);

        $tanggal = self::normalizeDate($request->getQuery('tanggal')) ?? self::today();
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare("
            UPDATE ftw_antrean_kesehatan
            SET status_antrean = ?
            WHERE tanggal_antrean = CAST(? AS date) AND status_antrean = ?
        ");
        $stmt->execute([Constants::ANTREAN_DIBATALKAN, $tanggal, Constants::ANTREAN_MENUNGGU]);
        $count = $stmt->rowCount();

        Response::json([
            'success' => true,
            'message' => "Berhasil membatalkan {$count} antrean pada tanggal {$tanggal}.",
            'affected' => $count,
        ], 200);
    }
}
