<?php

require __DIR__ . '/vendor/autoload.php';

$baseUrl = 'http://127.0.0.1:8000';

function req(string $method, string $path, array $headers = [], $body = null) {
    global $baseUrl;
    $ch = curl_init("{$baseUrl}{$path}");
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);

    $headerList = [];
    foreach ($headers as $k => $v) {
        $headerList[] = is_int($k) ? $v : "{$k}: {$v}";
    }

    if ($body !== null) {
        if (is_array($body)) {
            $json = json_encode($body);
            $headerList[] = 'Content-Type: application/json';
            curl_setopt($ch, CURLOPT_POSTFIELDS, $json);
        } else {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }
    }

    curl_setopt($ch, CURLOPT_HTTPHEADER, $headerList);
    $response = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);

    $data = json_decode($response, true);
    return [
        'status' => $status,
        'data' => $data,
        'raw' => $response
    ];
}

$passed = 0;
$failed = 0;

function check(bool $condition, string $desc, $details = null) {
    global $passed, $failed;
    if ($condition) {
        echo "  [PASS] {$desc}\n";
        $passed++;
    } else {
        echo "  [FAIL] {$desc}\n";
        if ($details !== null) {
            echo "         Details: " . (is_string($details) ? $details : json_encode($details)) . "\n";
        }
        $failed++;
    }
}

echo "============================================================\n";
echo "STARTING FULL COMPREHENSIVE END-TO-END FEATURE TEST SUITE\n";
echo "============================================================\n\n";

// ── 1. AUTH SUITE ──
echo "1. TESTING AUTH & PROFILE ENDPOINTS...\n";

// 1.1 Login Master
$res = req('POST', '/api/auth/login', [], ['nama_lengkap' => 'master', 'password' => 'kucing']);
check($res['status'] === 200 && !empty($res['data']['access_token']), "Login master berhasil", $res['data']);
$masterToken = $res['data']['access_token'] ?? '';
$masterHeaders = ['Authorization' => "Bearer {$masterToken}"];

// 1.2 Login Invalid Password
$res = req('POST', '/api/auth/login', [], ['nama_lengkap' => 'master', 'password' => 'wrong_pass']);
check($res['status'] === 401, "Login password salah ditolak dengan 401", $res['status']);

// 1.3 GET /api/auth/me
$res = req('GET', '/api/auth/me', $masterHeaders);
check($res['status'] === 200 && ($res['data']['nama_lengkap'] ?? '') === 'master', "GET /api/auth/me mengembalikan info master", $res['data']);

// 1.4 PUT /api/auth/profile
$res = req('PUT', '/api/auth/profile', $masterHeaders, [
    'nama_lengkap' => 'master',
    'email' => 'master@sinarmas.test'
]);
check($res['status'] === 200 && ($res['data']['email'] ?? '') === 'master@sinarmas.test', "Update profil master berhasil (email)", $res['data']);

// ── 2. USER MANAGEMENT SUITE (SUPERADMIN) ──
echo "\n2. TESTING USER MANAGEMENT (ADMIN USERS)...\n";

// 2.1 List Users
$res = req('GET', '/api/admin/users', $masterHeaders);
check($res['status'] === 200 && isset($res['data']['data']), "GET /api/admin/users berhasil", "Total: " . ($res['data']['total'] ?? 0));

// 2.2 Create User
$uniqueUser = 'medis_e2e_' . time();
$res = req('POST', '/api/admin/users', $masterHeaders, [
    'nama_lengkap' => $uniqueUser,
    'email' => "{$uniqueUser}@test.com",
    'password' => 'TestPass123!',
    'role' => 'ftw_petugas_medis'
]);
check($res['status'] === 201, "Tambah user baru berhasil", $res['data']);
$testUserId = $res['data']['user_id'] ?? null;

// 2.3 Login with new user
$res = req('POST', '/api/auth/login', [], ['nama_lengkap' => $uniqueUser, 'password' => 'TestPass123!']);
check($res['status'] === 200 && !empty($res['data']['access_token']), "Login dengan user baru berhasil", $res['data']);
$medisToken = $res['data']['access_token'] ?? '';
$medisHeaders = ['Authorization' => "Bearer {$medisToken}"];

// 2.4 Update new user
if ($testUserId) {
    $res = req('PUT', "/api/admin/users/{$testUserId}", $masterHeaders, [
        'nama_lengkap' => "{$uniqueUser}_updated",
        'email' => "{$uniqueUser}_upd@test.com",
        'role' => 'ftw_petugas_medis'
    ]);
    check($res['status'] === 200, "Update data user berhasil", $res['data']);

    // 2.5 Delete new user
    $res = req('DELETE', "/api/admin/users/{$testUserId}", $masterHeaders);
    check($res['status'] === 200, "Hapus user berhasil", $res['data']);
}

// ── 3. LOOKUP SUITE ──
echo "\n3. TESTING MASTER LOOKUP ENDPOINTS...\n";
$lookupEndpoints = ['asal', 'karyawan', 'vendor', 'pekerjaan', 'safety', 'medis', 'area', 'all'];
foreach ($lookupEndpoints as $ep) {
    $res = req('GET', "/api/fittowork/lookup/{$ep}", $masterHeaders);
    check($res['status'] === 200, "GET /api/fittowork/lookup/{$ep} berhasil", "Count: " . (is_array($res['data']) ? count($res['data']) : 0));
}

// ── 4. TEMPLATE DOWNLOAD SUITE ──
echo "\n4. TESTING TEMPLATE DOWNLOAD (VENDOR & KARYAWAN)...\n";

// 4.1 Template Vendor (3 columns)
$res = req('GET', '/api/fittowork/pekerja/template?tipe=vendor', $masterHeaders);
check($res['status'] === 200 && str_starts_with($res['raw'], "PK"), "Download Template Vendor menghasilkan file XLSX valid (ZIP PK header)", strlen($res['raw']) . " bytes");

// 4.2 Template Karyawan (3 columns)
$res = req('GET', '/api/fittowork/pekerja/template?tipe=karyawan', $masterHeaders);
check($res['status'] === 200 && str_starts_with($res['raw'], "PK"), "Download Template Karyawan menghasilkan file XLSX valid (ZIP PK header)", strlen($res['raw']) . " bytes");

// ── 5. DATA PEKERJA CRUD & DATE PARSING SUITE ──
echo "\n5. TESTING DATA PEKERJA CRUD & DATE PARSING (DD/MM/YYYY)...\n";

$resAsal = req('GET', '/api/fittowork/lookup/asal', $masterHeaders);
$resVendor = req('GET', '/api/fittowork/lookup/vendor', $masterHeaders);
$resKaryawan = req('GET', '/api/fittowork/lookup/karyawan', $masterHeaders);
$vendorAsalId = null;
$karyawanAsalId = null;
foreach ($resAsal['data'] as $a) {
    if (preg_match('/vendor|kontraktor/i', $a['nama_asal'])) $vendorAsalId = $a['asal_id'];
    else $karyawanAsalId = $a['asal_id'];
}
$vendorId = $resVendor['data'][0]['vendor_id'] ?? 1;
$karyawanId = $resKaryawan['data'][0]['karyawan_id'] ?? 1;

// 5.1 Create Vendor Pekerja with DD/MM/YYYY
$testWorkerVendor = "Pekerja_Vendor_E2E_" . time();
$res = req('POST', '/api/fittowork/pekerja', $masterHeaders, [
    'nama_pekerja' => $testWorkerVendor,
    'tanggal_lahir' => '17/02/2004',
    'asal_id' => $vendorAsalId,
    'vendor_id' => $vendorId,
    'nama_safety_vendor' => 'Safety Vendor E2E'
]);
check($res['status'] === 201, "Tambah pekerja vendor dengan tanggal lahir '17/02/2004' berhasil", $res['data']);
$createdVendorPekerjaId = $res['data']['pekerja_id'] ?? null;
$createdVendorAge = $res['data']['umur'] ?? null;
$createdVendorDob = $res['data']['tanggal_lahir'] ?? null;

// Umur should be computed automatically from 2004-02-17 (approx 22 years in 2026)
check(
    $createdVendorDob === '2004-02-17' && $createdVendorAge !== null && $createdVendorAge >= 20 && $createdVendorAge <= 25,
    "Tanggal lahir tersimpan '2004-02-17' dan umur terhitung otomatis ({$createdVendorAge} thn)",
    "DOB: {$createdVendorDob}, Age: {$createdVendorAge}"
);

// 5.2 Duplicate Prevention
$resDup = req('POST', '/api/fittowork/pekerja', $masterHeaders, [
    'nama_pekerja' => $testWorkerVendor,
    'tanggal_lahir' => '17/02/2004',
    'asal_id' => $vendorAsalId,
    'vendor_id' => $vendorId
]);
check($resDup['status'] === 409, "Pencegahan duplikat nama + tanggal lahir bekerja (409 Conflict)", $resDup['status']);

// 5.3 Create Karyawan Pekerja with DD/MM/YYYY (Day 5, Month 8, 1995)
$testWorkerKaryawan = "Pekerja_Karyawan_E2E_" . time();
$res = req('POST', '/api/fittowork/pekerja', $masterHeaders, [
    'nama_pekerja' => $testWorkerKaryawan,
    'tanggal_lahir' => '5/8/1995', // Single digit day and month
    'asal_id' => $karyawanAsalId,
    'karyawan_id' => $karyawanId
]);
check($res['status'] === 201, "Tambah pekerja karyawan dengan tanggal lahir '5/8/1995' berhasil", $res['data']);
$createdKaryawanPekerjaId = $res['data']['pekerja_id'] ?? null;
$createdKaryawanDob = $res['data']['tanggal_lahir'] ?? null;
$createdKaryawanAge = $res['data']['umur'] ?? null;
check(
    $createdKaryawanDob === '1995-08-05' && $createdKaryawanAge !== null && $createdKaryawanAge >= 29 && $createdKaryawanAge <= 33,
    "Tanggal lahir '5/8/1995' diparsing benar sebagai 5 Agustus ('1995-08-05'), bukan May 8!",
    "DOB: {$createdKaryawanDob}, Age: {$createdKaryawanAge}"
);

// 5.4 Update Pekerja
if ($createdVendorPekerjaId) {
    $res = req('PUT', "/api/fittowork/pekerja/{$createdVendorPekerjaId}", $masterHeaders, [
        'nama_safety_vendor' => 'Safety Vendor Updated'
    ]);
    check($res['status'] === 200, "Update pekerja berhasil", $res['data']);
}

// ── 6. ANTREAN & PEMERIKSAAN KESEHATAN SUITE ──
echo "\n6. TESTING ANTREAN & PEMERIKSAAN KESEHATAN...\n";

// 6.1 List Antrean
$res = req('GET', '/api/fittowork/antrean', $masterHeaders);
check($res['status'] === 200, "GET /api/fittowork/antrean berhasil", "Count: " . count($res['data'] ?? []));

// 6.2.a Validation: Tambah Antrean tanpa nama_safety_vendor wajib ditolak
$resAntreanFail = req('POST', '/api/fittowork/antrean', $masterHeaders, [
    'pekerja_id' => $createdVendorPekerjaId,
    'jenis_pekerjaan' => 'Ketinggian',
    'nama_pekerjaan' => 'Pekerjaan Ketinggian Tanki',
    'area_kerja' => 'KCP Area Tank Farm',
    'nama_safety_vendor' => '' // kosong
]);
check($resAntreanFail['status'] === 422, "Tambah antrean tanpa nama_safety_vendor ditolak (422 Unprocessable)", $resAntreanFail['data']);

// 6.2.b Add to Antrean dengan nama_safety_vendor (valid)
$resAntrean = req('POST', '/api/fittowork/antrean', $masterHeaders, [
    'pekerja_id' => $createdVendorPekerjaId,
    'jenis_pekerjaan' => 'Ketinggian',
    'nama_pekerjaan' => 'Pekerjaan Ketinggian Tanki',
    'deskripsi_pekerjaan' => 'Inspeksi berkala',
    'area_kerja' => 'KCP Area Tank Farm',
    'nama_safety_vendor' => 'Safety Vendor PT XYZ'
]);
check($resAntrean['status'] === 201 && !empty($resAntrean['data']['success']), "Tambah antrean dengan nama_safety_vendor berhasil (201 Created)", $resAntrean['data']);

// Verify antrean record has nama_safety_vendor and nama_safety = 'EHFS'
$resListAntrean = req('GET', '/api/fittowork/antrean', $masterHeaders);
$antreanItems = $resListAntrean['data']['data'] ?? $resListAntrean['data'] ?? [];
$foundWorkerAntrean = null;
foreach ($antreanItems as $item) {
    if ((int)($item['pekerja_id'] ?? 0) === $createdVendorPekerjaId) {
        $foundWorkerAntrean = $item;
        break;
    }
}
check(
    $foundWorkerAntrean !== null &&
    ($foundWorkerAntrean['nama_safety_vendor'] ?? '') === 'Safety Vendor PT XYZ' &&
    ($foundWorkerAntrean['nama_safety'] ?? '') === 'EHFS',
    "Entri antrean menyimpan nama_safety_vendor dan nama_safety default 'EHFS'",
    $foundWorkerAntrean
);

// 6.3 Submit Pemeriksaan Kesehatan (FIT)
$resKesehatan = req('POST', '/api/fittowork/kesehatan', $masterHeaders, [
    'pekerja_id' => $createdVendorPekerjaId,
    'tekanan_darah' => '120/80',
    'suhu' => 36.5,
    'nadi' => 75,
    'spo2' => 99,
    'romberg_test' => 'Negatif',
    'penyakit_sekarang' => 'Tidak ada',
    'riwayat_penyakit' => 'Tidak ada',
    'petugas_medis' => 'Dr. E2E Test',
    'status_kondisi' => 'FIT'
]);
check($resKesehatan['status'] === 201, "Simpan hasil pemeriksaan kesehatan FIT berhasil", $resKesehatan['data']);
$kesehatanId = $resKesehatan['data']['kesehatan_id'] ?? null;

// 6.4 Update Pemeriksaan Kesehatan
if ($kesehatanId) {
    $res = req('PUT', "/api/fittowork/kesehatan/{$kesehatanId}", $masterHeaders, [
        'tekanan_darah' => '118/78',
        'status_kondisi' => 'FIT'
    ]);
    check($res['status'] === 200, "Update pemeriksaan kesehatan berhasil", $res['data']);
}

// 6.5 Medical History
$res = req('GET', "/api/fittowork/kesehatan/riwayat/{$createdVendorPekerjaId}", $masterHeaders);
check($res['status'] === 200 && is_array($res['data']), "GET riwayat pemeriksaan kesehatan berhasil", "Count: " . count($res['data'] ?? []));

// ── 7. REKAP & EXPORT SUITE ──
echo "\n7. TESTING REKAP KONDISI & EXPORT EXCEL...\n";

// 7.1 List Rekap
$res = req('GET', '/api/fittowork/rekap?page=1&size=20', $masterHeaders);
check($res['status'] === 200 && isset($res['data']['data']), "GET /api/fittowork/rekap berhasil", "Total: " . ($res['data']['total'] ?? 0));

// Verify that data includes tanggal_lahir and umur
$hasTanggalLahirAndUmur = false;
foreach ($res['data']['data'] as $row) {
    if (array_key_exists('tanggal_lahir', $row) && array_key_exists('umur', $row)) {
        $hasTanggalLahirAndUmur = true;
        break;
    }
}
check($hasTanggalLahirAndUmur, "Response Rekap memuat kolom 'tanggal_lahir' dan 'umur'", null);

// 7.2 Rekap Summary
$res = req('GET', '/api/fittowork/rekap/summary', $masterHeaders);
check($res['status'] === 200 && isset($res['data']['total_pekerja']), "GET /api/fittowork/rekap/summary berhasil", $res['data']);

// 7.3 Rekap Filter by Date (DD/MM/YYYY)
$res = req('GET', '/api/fittowork/rekap?tanggal_dari=17/02/2004&tanggal_sampai=12/10/2026', $masterHeaders);
check($res['status'] === 200, "Filter rekap dengan rentang tanggal '17/02/2004' - '12/10/2026' berhasil tanpa crash MSSQL", null);

// 7.4 Rekap Filter by Jenis Pekerjaan (Ketinggian)
$res = req('GET', '/api/fittowork/rekap?page=1&size=20&jenis_pekerjaan=Ketinggian', $masterHeaders);
$rekapRows = $res['data']['data'] ?? [];
check($res['status'] === 200 && count($rekapRows) > 0, "Filter rekap dengan jenis_pekerjaan='Ketinggian' berhasil", "Found: " . count($rekapRows));

// 7.5 Rekap Dates by Jenis Pekerjaan
$res = req('GET', '/api/fittowork/rekap/dates?jenis_pekerjaan=Ketinggian', $masterHeaders);
check($res['status'] === 200 && is_array($res['data']), "GET /api/fittowork/rekap/dates dengan filter jenis_pekerjaan berhasil", "Dates: " . count($res['data'] ?? []));

// 7.6 Export Rekap Excel (dengan filter jenis_pekerjaan)
$res = req('GET', '/api/fittowork/rekap/export?jenis_pekerjaan=Ketinggian', $masterHeaders);
check($res['status'] === 200 && str_starts_with($res['raw'], "PK"), "Export Rekap Excel dengan filter jenis_pekerjaan menghasilkan .xlsx valid", strlen($res['raw']) . " bytes");

// 7.7 Export Rekap Kartu Excel
$res = req('GET', '/api/fittowork/rekap/export/kartu?jenis_pekerjaan=Ketinggian', $masterHeaders);
check($res['status'] === 200 && str_starts_with($res['raw'], "PK"), "Export Rekap Kartu Excel dengan filter jenis_pekerjaan menghasilkan .xlsx valid", strlen($res['raw']) . " bytes");

// ── 8. CLEANUP SUITE ──
echo "\n8. CLEANING UP TEST RECORDS...\n";

if ($kesehatanId) {
    $res = req('DELETE', "/api/fittowork/kesehatan/{$kesehatanId}", $masterHeaders);
    check($res['status'] === 200 || $res['status'] === 204, "Hapus test pemeriksaan kesehatan", $res['status']);
}

if ($createdVendorPekerjaId) {
    $res = req('DELETE', "/api/fittowork/pekerja/{$createdVendorPekerjaId}", $masterHeaders);
    check($res['status'] === 200, "Hapus test pekerja vendor", $res['status']);
}

if ($createdKaryawanPekerjaId) {
    $res = req('DELETE', "/api/fittowork/pekerja/{$createdKaryawanPekerjaId}", $masterHeaders);
    check($res['status'] === 200, "Hapus test pekerja karyawan", $res['status']);
}

echo "\n============================================================\n";
echo "SUMMARY TEST RESULTS: PASSED = {$passed}, FAILED = {$failed}\n";
echo "============================================================\n";

if ($failed === 0) {
    echo ">>> ALL END-TO-END FEATURES VERIFIED AND RUNNING PERFECTLY! <<<\n";
    exit(0);
} else {
    echo ">>> SOME TESTS FAILED! CHECK OUTPUT ABOVE. <<<\n";
    exit(1);
}
