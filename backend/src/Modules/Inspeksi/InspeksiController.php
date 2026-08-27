<?php

namespace App\Modules\Inspeksi;

use App\Config\Database;
use App\Core\Middleware;
use App\Core\Request;
use App\Core\Response;
use PDO;

class InspeksiController {
    const EL_ITEMS = [
        ["bersih_dari_kotoran", "bersih_dari_kotoran"],
        ["kondisi_lampu_baik", "kondisi_lampu_baik"],
        ["tidak_ada_penghalang", "tidak_ada_penghalang"],
        ["terpasang_stabil", "terpasang_stabil"],
        ["indikator_charge_menyala", "indikator_charge_menyala"],
        ["otomatis_menyala_saat_test", "otomatis_menyala_saat_test"],
        ["kedua_led_menyala", "kedua_led_menyala"],
        ["arah_fokus_evakuasi", "arah_fokus_evakuasi"]
    ];

    const SS_ITEMS = [
        ["mudah_diakses", "mudah_diakses"],
        ["main_valve_open", "main_valve_open"],
        ["handle_shower_baik", "handle_shower_baik"],
        ["shower_menyala_otomatis", "shower_menyala_otomatis"],
        ["air_shower_jernih", "air_shower_jernih"],
        ["handle_eyewash_baik", "handle_eyewash_baik"],
        ["eyewash_tertutup", "eyewash_tertutup"],
        ["penutup_eyewash_otomatis", "penutup_eyewash_otomatis"],
        ["eyewash_menyala_otomatis", "eyewash_menyala_otomatis"],
        ["air_eyewash_jernih", "air_eyewash_jernih"],
        ["saluran_pembuangan_lancar", "saluran_pembuangan_lancar"]
    ];

    const SK_ITEMS = [
        ["box_kondisi_baik", "box_kondisi_baik"],
        ["hazmat_tersedia_baik", "hazmat_tersedia_baik"],
        ["kacamata_tersedia_baik", "kacamata_tersedia_baik"],
        ["sarung_tangan_tersedia_baik", "sarung_tangan_tersedia_baik"],
        ["masker_tersedia_baik", "masker_tersedia_baik"],
        ["kantong_limbah_tersedia_baik", "kantong_limbah_tersedia_baik"],
        ["absorbent_pad_tersedia_baik", "absorbent_pad_tersedia_baik"]
    ];

    public static function secureFilename(string $filename): string {
        $filename = str_replace(' ', '_', $filename);
        $ext = pathinfo($filename, PATHINFO_EXTENSION);
        $name = pathinfo($filename, PATHINFO_FILENAME);
        $clean = preg_replace('/[^a-zA-Z0-9_-]/', '', $name);
        $suffix = substr(bin2hex(random_bytes(4)), 0, 6);
        return $ext ? "{$clean}_{$suffix}.{$ext}" : "{$clean}_{$suffix}";
    }

    public static function formatSummary(array $row): array {
        return [
            'inspeksi_id' => (int)$row['inspeksi_id'],
            'lokasi_id' => isset($row['lokasi_id']) ? (int)$row['lokasi_id'] : null,
            'user_id' => isset($row['user_id']) ? (int)$row['user_id'] : null,
            'tanggal' => $row['tanggal'] ?? null,
            'jam' => $row['jam'] ?? null,
            'jenis_inspeksi' => $row['jenis_inspeksi'],
            'status_inspeksi' => $row['status_inspeksi'],
            'nama_lokasi' => $row['nama_lokasi'] ?? null,
            'nama_inspektor' => $row['nama_inspektor'] ?? ($row['nama_lengkap'] ?? null)
        ];
    }

    public static function listInspeksi(Request $request): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $page = max(1, (int)$request->getQuery('page', 1));
        $limit = max(1, min(100, (int)$request->getQuery('limit', 20)));
        $skip = ($page - 1) * $limit;

        $lokasiId = $request->getQuery('lokasi');
        $status = $request->getQuery('status');
        $tanggal = $request->getQuery('tanggal');
        $jenisInspeksi = $request->getQuery('jenis_inspeksi');

        $where = ["1=1"];
        $params = [];

        if ($lokasiId) {
            $where[] = "i.lokasi_id = ?";
            $params[] = (int)$lokasiId;
        }
        if ($status) {
            $where[] = "i.status_inspeksi = ?";
            $params[] = $status;
        }
        if ($tanggal) {
            $where[] = "i.tanggal = ?";
            $params[] = $tanggal;
        }
        if ($jenisInspeksi) {
            $where[] = "i.jenis_inspeksi = ?";
            $params[] = $jenisInspeksi;
        }

        $whereSql = implode(" AND ", $where);
        $sql = "
            SELECT 
                i.*, 
                l.nama_lokasi, 
                u.nama_lengkap AS nama_inspektor
            FROM ins_inspeksi i
            LEFT JOIN ins_lokasi l ON i.lokasi_id = l.lokasi_id
            LEFT JOIN users u ON i.user_id = u.user_id
            WHERE {$whereSql}
            ORDER BY i.tanggal DESC, i.jam DESC, i.inspeksi_id DESC
            OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
        ";

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare($sql);
        $idx = 1;
        foreach ($params as $p) {
            $stmt->bindValue($idx++, $p);
        }
        $stmt->bindValue($idx++, $skip, PDO::PARAM_INT);
        $stmt->bindValue($idx++, $limit, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        $data = array_map([self::class, 'formatSummary'], $rows);
        Response::json(['data' => $data]);
    }

    public static function getDetailInspeksi(Request $request, int $inspeksiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmt->execute([$inspeksiId]);
        $inspeksi = $stmt->fetch();
        if (!$inspeksi) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        // User
        $userRow = null;
        if ($inspeksi['user_id']) {
            $uStmt = $pdo->prepare("SELECT user_id, nama_lengkap, email FROM users WHERE user_id = ?");
            $uStmt->execute([(int)$inspeksi['user_id']]);
            $userRow = $uStmt->fetch();
            if ($userRow) {
                $userRow = [
                    'user_id' => (int)$userRow['user_id'],
                    'nama_lengkap' => $userRow['nama_lengkap'],
                    'email' => $userRow['email'] ?? null
                ];
            }
        }

        // Lokasi
        $lokasiRow = null;
        if ($inspeksi['lokasi_id']) {
            $lStmt = $pdo->prepare("SELECT lokasi_id, nama_lokasi, id_lokasi FROM ins_lokasi WHERE lokasi_id = ?");
            $lStmt->execute([(int)$inspeksi['lokasi_id']]);
            $lokasiRow = $lStmt->fetch();
            if ($lokasiRow) {
                $lokasiRow = [
                    'lokasi_id' => (int)$lokasiRow['lokasi_id'],
                    'nama_lokasi' => $lokasiRow['nama_lokasi'],
                    'id_lokasi' => $lokasiRow['id_lokasi'] ?? null
                ];
            }
        }

        // Checklists
        $elStmt = $pdo->prepare("SELECT * FROM ins_detail_emergency_lamp WHERE inspeksi_id = ?");
        $elStmt->execute([$inspeksiId]);
        $elRow = $elStmt->fetch();

        $ssStmt = $pdo->prepare("SELECT * FROM ins_detail_safety_shower WHERE inspeksi_id = ?");
        $ssStmt->execute([$inspeksiId]);
        $ssRow = $ssStmt->fetch();

        $skStmt = $pdo->prepare("SELECT * FROM ins_detail_spill_kit WHERE inspeksi_id = ?");
        $skStmt->execute([$inspeksiId]);
        $skRow = $skStmt->fetch();

        // Temuans
        $tStmt = $pdo->prepare("SELECT * FROM ins_inspeksi_temuan WHERE inspeksi_id = ? ORDER BY temuan_id ASC");
        $tStmt->execute([$inspeksiId]);
        $tRows = $tStmt->fetchAll();

        $temuans = [];
        foreach ($tRows as $t) {
            $gambar = $t['bukti_gambar'] ?? null;
            if ($gambar && !str_starts_with($gambar, '/static/')) {
                $gambar = "/static/inspeksi_temuan/{$gambar}";
            }
            $temuans[] = [
                'temuan_id' => (int)$t['temuan_id'],
                'inspeksi_id' => (int)$t['inspeksi_id'],
                'variabel_inspeksi' => $t['variabel_inspeksi'],
                'catatan' => $t['catatan'] ?? null,
                'bukti_gambar' => $gambar
            ];
        }

        $res = [
            'inspeksi_id' => (int)$inspeksi['inspeksi_id'],
            'lokasi_id' => isset($inspeksi['lokasi_id']) ? (int)$inspeksi['lokasi_id'] : null,
            'user_id' => isset($inspeksi['user_id']) ? (int)$inspeksi['user_id'] : null,
            'tanggal' => $inspeksi['tanggal'] ?? null,
            'jam' => $inspeksi['jam'] ?? null,
            'jenis_inspeksi' => $inspeksi['jenis_inspeksi'],
            'status_inspeksi' => $inspeksi['status_inspeksi'],
            'user' => $userRow,
            'lokasi' => $lokasiRow,
            'emergency_lamp' => $elRow ?: null,
            'safety_shower' => $ssRow ?: null,
            'spill_kit' => $skRow ?: null,
            'temuans' => $temuans
        ];

        Response::json($res);
    }

    public static function createInspeksi(Request $request): void {
        $currentUser = Middleware::authenticate($request);
        Middleware::requireInsAccess($currentUser);

        $body = $request->getBody();
        $pdo = Database::getConnection();

        // 1. Resolve User
        $userId = $currentUser['user_id'];
        if (!empty($body['user_id'])) {
            $userId = (int)$body['user_id'];
        } elseif (!empty($body['inspektor'])) {
            $uStmt = $pdo->prepare("SELECT user_id FROM users WHERE nama_lengkap = ? OR email = ?");
            $uStmt->execute([$body['inspektor'], $body['inspektor']]);
            $uid = $uStmt->fetchColumn();
            if ($uid) $userId = (int)$uid;
        }

        // 2. Resolve Lokasi
        $lokasiId = 1;
        if (!empty($body['lokasi_id'])) {
            $lokasiId = (int)$body['lokasi_id'];
        } elseif (!empty($body['lokasi'])) {
            $lStmt = $pdo->prepare("SELECT lokasi_id FROM ins_lokasi WHERE LOWER(nama_lokasi) = LOWER(?)");
            $lStmt->execute([$body['lokasi']]);
            $lid = $lStmt->fetchColumn();
            if ($lid) {
                $lokasiId = (int)$lid;
            } else {
                $firstL = $pdo->query("SELECT TOP 1 lokasi_id FROM ins_lokasi")->fetchColumn();
                if ($firstL) $lokasiId = (int)$firstL;
            }
        } else {
            $firstL = $pdo->query("SELECT TOP 1 lokasi_id FROM ins_lokasi")->fetchColumn();
            if ($firstL) $lokasiId = (int)$firstL;
        }

        // 3. Resolve Jenis Inspeksi
        $jenisVal = $body['jenis_inspeksi'] ?? ($body['jenis'] ?? 'Emergency Lamp');
        $jLower = strtolower($jenisVal);
        if (str_contains($jLower, 'emergency') || str_contains($jLower, 'lamp')) {
            $jenisVal = 'Emergency Lamp';
        } elseif (str_contains($jLower, 'shower') || str_contains($jLower, 'safety')) {
            $jenisVal = 'Safety Shower';
        } elseif (str_contains($jLower, 'spill') || str_contains($jLower, 'kit')) {
            $jenisVal = 'Spill Kit';
        }

        // 4. Resolve Status Inspeksi
        $statusVal = $body['status_inspeksi'] ?? 'Baik';
        $hasNo = false;
        if (!empty($body['hasil']) && is_array($body['hasil'])) {
            foreach ($body['hasil'] as $h) {
                $st = strtolower(trim((string)($h['status'] ?? '')));
                if (in_array($st, ['no', 'tidak', 'false', '0', 'tidak baik'])) {
                    $hasNo = true;
                    break;
                }
            }
        }

        if ($hasNo || in_array(strtolower(trim((string)$statusVal)), ['tidak baik', 'tidak_baik', 'no', 'false'])) {
            $statusVal = 'Tidak Baik';
        } else {
            $statusVal = 'Baik';
        }

        // 5. Resolve Tanggal & Jam
        $tanggal = $body['tanggal'] ?? date('Y-m-d');
        $jam = $body['jam'] ?? date('H:i:s');
        if (strlen($jam) === 5) {
            $jam .= ':00';
        }

        // Insert Inspeksi
        $inspeksiId = null;
        if (!empty($body['inspeksi_id'])) {
            $inspeksiId = (int)$body['inspeksi_id'];
            $stmt = $pdo->prepare("
                SET IDENTITY_INSERT ins_inspeksi ON;
                INSERT INTO ins_inspeksi (inspeksi_id, lokasi_id, user_id, tanggal, jam, jenis_inspeksi, status_inspeksi)
                VALUES (?, ?, ?, ?, ?, ?, ?);
                SET IDENTITY_INSERT ins_inspeksi OFF;
            ");
            $stmt->execute([$inspeksiId, $lokasiId, $userId, $tanggal, $jam, $jenisVal, $statusVal]);
        } else {
            $stmt = $pdo->prepare("
                INSERT INTO ins_inspeksi (lokasi_id, user_id, tanggal, jam, jenis_inspeksi, status_inspeksi)
                OUTPUT INSERTED.inspeksi_id
                VALUES (?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([$lokasiId, $userId, $tanggal, $jam, $jenisVal, $statusVal]);
            $inspeksiId = (int)$stmt->fetchColumn();
        }

        // 6. Insert Checklist Record
        $itemsMapping = [];
        $table = '';
        if ($jenisVal === 'Emergency Lamp') {
            $itemsMapping = self::EL_ITEMS;
            $table = 'ins_detail_emergency_lamp';
        } elseif ($jenisVal === 'Safety Shower') {
            $itemsMapping = self::SS_ITEMS;
            $table = 'ins_detail_safety_shower';
        } elseif ($jenisVal === 'Spill Kit') {
            $itemsMapping = self::SK_ITEMS;
            $table = 'ins_detail_spill_kit';
        }

        $chkData = [];
        if (!empty($body['hasil']) && is_array($body['hasil'])) {
            foreach ($body['hasil'] as $idx => $h) {
                $isYes = strtolower(trim((string)($h['status'] ?? ''))) === 'yes' ? 1 : 0;
                if ($idx < count($itemsMapping)) {
                    $col = $itemsMapping[$idx][1];
                    $chkData[$col] = $isYes;
                } else {
                    $itemStr = strtolower(trim((string)($h['item'] ?? '')));
                    foreach ($itemsMapping as [$label, $col]) {
                        if ($itemStr === strtolower(trim($label))) {
                            $chkData[$col] = $isYes;
                            break;
                        }
                    }
                }
            }
        }

        if ($table) {
            $cols = ['inspeksi_id'];
            $vals = [$inspeksiId];
            $placeholders = ['?'];

            foreach ($itemsMapping as [, $col]) {
                $cols[] = $col;
                $vals[] = $chkData[$col] ?? 1;
                $placeholders[] = '?';
            }

            $colSql = implode(', ', $cols);
            $phSql = implode(', ', $placeholders);
            try {
                $pdo->prepare("INSERT INTO {$table} ({$colSql}) VALUES ({$phSql})")->execute($vals);
            } catch (\Exception $e) {
                // ignore
            }
        }

        // 7. If status is "Tidak Baik", create maintenance ticket
        if ($statusVal === 'Tidak Baik') {
            try {
                $checkM = $pdo->prepare("SELECT maintenance_id FROM ins_maintenance WHERE inspeksi_id = ?");
                $checkM->execute([$inspeksiId]);
                if (!$checkM->fetch()) {
                    $stmtM = $pdo->prepare("
                        INSERT INTO ins_maintenance (
                            inspeksi_id, user_id, status_maintenance, tindakan_perbaikan, 
                            nama_petugas
                        )
                        VALUES (?, ?, 'Belum diperbaiki', 'Menunggu tindakan perbaikan atas ketidaksesuaian hasil inspeksi.', '')
                    ");
                    $stmtM->execute([$inspeksiId, $userId]);
                }
            } catch (\Exception $e) {
                // ignore
            }
        }

        $stmtFetch = $pdo->prepare("SELECT * FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmtFetch->execute([$inspeksiId]);
        $row = $stmtFetch->fetch();

        Response::json(self::formatSummary($row), 201);
    }

    public static function saveEmergencyLamp(Request $request, int $inspeksiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmt->execute([$inspeksiId]);
        $inspeksi = $stmt->fetch();
        if (!$inspeksi) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        $body = $request->getBody();
        $cols = [
            'bersih_dari_kotoran', 'kondisi_lampu_baik', 'tidak_ada_penghalang',
            'terpasang_stabil', 'indikator_charge_menyala', 'otomatis_menyala_saat_test',
            'kedua_led_menyala', 'arah_fokus_evakuasi'
        ];

        // Check if exists
        $chk = $pdo->prepare("SELECT el_id FROM ins_detail_emergency_lamp WHERE inspeksi_id = ?");
        $chk->execute([$inspeksiId]);
        $exists = $chk->fetch();

        if ($exists) {
            $updates = [];
            $params = [];
            foreach ($cols as $c) {
                if (array_key_exists($c, $body)) {
                    $updates[] = "{$c} = ?";
                    $val = $body[$c] ? 1 : 0;
                    $params[] = $val;
                }
            }
            if (!empty($updates)) {
                $params[] = $inspeksiId;
                $sql = "UPDATE ins_detail_emergency_lamp SET " . implode(', ', $updates) . " WHERE inspeksi_id = ?";
                $pdo->prepare($sql)->execute($params);
            }
        } else {
            $insertCols = ['inspeksi_id'];
            $insertVals = [$inspeksiId];
            $phs = ['?'];
            foreach ($cols as $c) {
                if (array_key_exists($c, $body)) {
                    $insertCols[] = $c;
                    $val = $body[$c] ? 1 : 0;
                    $insertVals[] = $val;
                    $phs[] = '?';
                }
            }
            $sql = "INSERT INTO ins_detail_emergency_lamp (" . implode(', ', $insertCols) . ") VALUES (" . implode(', ', $phs) . ")";
            $pdo->prepare($sql)->execute($insertVals);
        }

        $fetchStmt = $pdo->prepare("SELECT * FROM ins_detail_emergency_lamp WHERE inspeksi_id = ?");
        $fetchStmt->execute([$inspeksiId]);
        Response::json($fetchStmt->fetch());
    }

    public static function saveSafetyShower(Request $request, int $inspeksiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmt->execute([$inspeksiId]);
        $inspeksi = $stmt->fetch();
        if (!$inspeksi) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        $body = $request->getBody();
        $cols = [
            'mudah_diakses', 'main_valve_open', 'handle_shower_baik',
            'shower_menyala_otomatis', 'air_shower_jernih', 'handle_eyewash_baik',
            'eyewash_tertutup', 'penutup_eyewash_otomatis', 'eyewash_menyala_otomatis',
            'air_eyewash_jernih', 'saluran_pembuangan_lancar'
        ];

        $chk = $pdo->prepare("SELECT ss_id FROM ins_detail_safety_shower WHERE inspeksi_id = ?");
        $chk->execute([$inspeksiId]);
        $exists = $chk->fetch();

        if ($exists) {
            $updates = [];
            $params = [];
            foreach ($cols as $c) {
                if (array_key_exists($c, $body)) {
                    $updates[] = "{$c} = ?";
                    $val = $body[$c] ? 1 : 0;
                    $params[] = $val;
                }
            }
            if (!empty($updates)) {
                $params[] = $inspeksiId;
                $sql = "UPDATE ins_detail_safety_shower SET " . implode(', ', $updates) . " WHERE inspeksi_id = ?";
                $pdo->prepare($sql)->execute($params);
            }
        } else {
            $insertCols = ['inspeksi_id'];
            $insertVals = [$inspeksiId];
            $phs = ['?'];
            foreach ($cols as $c) {
                if (array_key_exists($c, $body)) {
                    $insertCols[] = $c;
                    $val = $body[$c] ? 1 : 0;
                    $insertVals[] = $val;
                    $phs[] = '?';
                }
            }
            $sql = "INSERT INTO ins_detail_safety_shower (" . implode(', ', $insertCols) . ") VALUES (" . implode(', ', $phs) . ")";
            $pdo->prepare($sql)->execute($insertVals);
        }

        $fetchStmt = $pdo->prepare("SELECT * FROM ins_detail_safety_shower WHERE inspeksi_id = ?");
        $fetchStmt->execute([$inspeksiId]);
        Response::json($fetchStmt->fetch());
    }

    public static function saveSpillKit(Request $request, int $inspeksiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmt->execute([$inspeksiId]);
        $inspeksi = $stmt->fetch();
        if (!$inspeksi) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        $body = $request->getBody();
        $cols = [
            'box_kondisi_baik', 'hazmat_tersedia_baik', 'kacamata_tersedia_baik',
            'sarung_tangan_tersedia_baik', 'masker_tersedia_baik', 'kantong_limbah_tersedia_baik',
            'absorbent_pad_tersedia_baik'
        ];

        $chk = $pdo->prepare("SELECT sk_id FROM ins_detail_spill_kit WHERE inspeksi_id = ?");
        $chk->execute([$inspeksiId]);
        $exists = $chk->fetch();

        if ($exists) {
            $updates = [];
            $params = [];
            foreach ($cols as $c) {
                if (array_key_exists($c, $body)) {
                    $updates[] = "{$c} = ?";
                    $val = $body[$c] ? 1 : 0;
                    $params[] = $val;
                }
            }
            if (!empty($updates)) {
                $params[] = $inspeksiId;
                $sql = "UPDATE ins_detail_spill_kit SET " . implode(', ', $updates) . " WHERE inspeksi_id = ?";
                $pdo->prepare($sql)->execute($params);
            }
        } else {
            $insertCols = ['inspeksi_id'];
            $insertVals = [$inspeksiId];
            $phs = ['?'];
            foreach ($cols as $c) {
                if (array_key_exists($c, $body)) {
                    $insertCols[] = $c;
                    $val = $body[$c] ? 1 : 0;
                    $insertVals[] = $val;
                    $phs[] = '?';
                }
            }
            $sql = "INSERT INTO ins_detail_spill_kit (" . implode(', ', $insertCols) . ") VALUES (" . implode(', ', $phs) . ")";
            $pdo->prepare($sql)->execute($insertVals);
        }

        $fetchStmt = $pdo->prepare("SELECT * FROM ins_detail_spill_kit WHERE inspeksi_id = ?");
        $fetchStmt->execute([$inspeksiId]);
        Response::json($fetchStmt->fetch());
    }

    public static function addTemuan(Request $request, ?int $routeInspeksiId = null): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $body = $request->getBody();
        $inspeksiId = $routeInspeksiId ?: (int)($body['inspeksi_id'] ?? 0);
        if (!$inspeksiId) {
            Response::validation("ID Inspeksi wajib disertakan.");
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT * FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmt->execute([$inspeksiId]);
        $inspeksi = $stmt->fetch();
        if (!$inspeksi) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        // Set inspeksi status to Tidak Baik
        if ($inspeksi['status_inspeksi'] !== 'Tidak Baik') {
            $pdo->prepare("UPDATE ins_inspeksi SET status_inspeksi = 'Tidak Baik' WHERE inspeksi_id = ?")->execute([$inspeksiId]);
        }

        $varVal = $body['variabel_inspeksi'] ?? ($body['item_temuan'] ?? 'Temuan Umum');
        $catVal = $body['catatan'] ?? ($body['catatan_temuan'] ?? null);

        // Ensure maintenance record exists
        try {
            $checkM = $pdo->prepare("SELECT maintenance_id FROM ins_maintenance WHERE inspeksi_id = ?");
            $checkM->execute([$inspeksiId]);
            if (!$checkM->fetch()) {
                $stmtM = $pdo->prepare("
                    INSERT INTO ins_maintenance (
                        inspeksi_id, user_id, status_maintenance, tindakan_perbaikan, 
                        nama_petugas
                    )
                    VALUES (?, ?, 'Belum diperbaiki', ?, '')
                ");
                $stmtM->execute([$inspeksiId, $inspeksi['user_id'] ?: 1, "Menunggu perbaikan atas temuan: {$varVal}"]);
            }
        } catch (\Exception $e) {
            // ignore
        }

        // File upload handling
        $file = $request->getFile('bukti_gambar') ?? ($request->getFile('file') ?? null);
        $filename = null;
        $uploadDir = __DIR__ . '/../../../inspeksi_temuan';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }

        if ($file && !empty($file['tmp_name']) && is_uploaded_file($file['tmp_name'])) {
            $filename = self::secureFilename($file['name']);
            move_uploaded_file($file['tmp_name'], $uploadDir . '/' . $filename);
        }

        $temuanId = !empty($body['temuan_id']) ? (int)$body['temuan_id'] : null;

        if ($temuanId) {
            $stmtInsert = $pdo->prepare("
                SET IDENTITY_INSERT ins_inspeksi_temuan ON;
                INSERT INTO ins_inspeksi_temuan (temuan_id, inspeksi_id, variabel_inspeksi, catatan, bukti_gambar)
                VALUES (?, ?, ?, ?, ?);
                SET IDENTITY_INSERT ins_inspeksi_temuan OFF;
            ");
            $stmtInsert->execute([$temuanId, $inspeksiId, $varVal, $catVal, $filename]);
        } else {
            $stmtInsert = $pdo->prepare("
                INSERT INTO ins_inspeksi_temuan (inspeksi_id, variabel_inspeksi, catatan, bukti_gambar)
                OUTPUT INSERTED.temuan_id
                VALUES (?, ?, ?, ?)
            ");
            $stmtInsert->execute([$inspeksiId, $varVal, $catVal, $filename]);
            $temuanId = (int)$stmtInsert->fetchColumn();
        }

        $tStmt = $pdo->prepare("SELECT * FROM ins_inspeksi_temuan WHERE temuan_id = ?");
        $tStmt->execute([$temuanId]);
        $row = $tStmt->fetch();

        $buktiUrl = $row['bukti_gambar'] ? "/static/inspeksi_temuan/{$row['bukti_gambar']}" : null;

        Response::json([
            'temuan_id' => (int)$row['temuan_id'],
            'inspeksi_id' => (int)$row['inspeksi_id'],
            'variabel_inspeksi' => $row['variabel_inspeksi'],
            'catatan' => $row['catatan'] ?? null,
            'bukti_gambar' => $buktiUrl
        ], 201);
    }

    public static function deleteInspeksi(Request $request, int $inspeksiId): void {
        $user = Middleware::authenticate($request);
        Middleware::requireInsAccess($user);

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare("SELECT inspeksi_id FROM ins_inspeksi WHERE inspeksi_id = ?");
        $stmt->execute([$inspeksiId]);
        if (!$stmt->fetch()) {
            Response::notFound("Inspeksi dengan ID {$inspeksiId}");
        }

        $pdo->prepare("DELETE FROM ins_detail_emergency_lamp WHERE inspeksi_id = ?")->execute([$inspeksiId]);
        $pdo->prepare("DELETE FROM ins_detail_safety_shower WHERE inspeksi_id = ?")->execute([$inspeksiId]);
        $pdo->prepare("DELETE FROM ins_detail_spill_kit WHERE inspeksi_id = ?")->execute([$inspeksiId]);
        $pdo->prepare("DELETE FROM ins_inspeksi_temuan WHERE inspeksi_id = ?")->execute([$inspeksiId]);
        $pdo->prepare("DELETE FROM ins_maintenance WHERE inspeksi_id = ?")->execute([$inspeksiId]);
        $pdo->prepare("DELETE FROM ins_inspeksi WHERE inspeksi_id = ?")->execute([$inspeksiId]);

        Response::json(["success" => true, "message" => "Inspeksi dengan ID {$inspeksiId} berhasil dihapus."]);
    }
}
