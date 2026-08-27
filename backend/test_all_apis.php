<?php

$baseUrl = 'http://localhost:8000';

function request($method, $path, $headers = [], $body = null) {
    global $baseUrl;
    $url = $baseUrl . $path;
    $ch = curl_init($url);

    $headerList = [];
    foreach ($headers as $k => $v) {
        $headerList[] = "$k: $v";
    }

    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);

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
    curl_close($ch);

    $data = json_decode($response, true);
    return ['status' => $status, 'data' => $data, 'raw' => $response];
}

echo str_repeat("=", 60) . "\n";
echo "STARTING FULL PHP API SUITE TEST\n";
echo str_repeat("=", 60) . "\n";

// 1. Health check
$res = request('GET', '/health');
echo "[1] GET /health -> {$res['status']}\n";
assert($res['status'] === 200);

// 2. Login Superadmin
$res = request('POST', '/api/auth/login', [], ['nama_lengkap' => 'master', 'password' => 'kucing']);
echo "[2] POST /api/auth/login (master) -> {$res['status']}\n";
assert($res['status'] === 200);
$masterToken = $res['data']['access_token'];
$masterHeaders = ['Authorization' => "Bearer {$masterToken}"];

// 3. GET /api/auth/me
$res = request('GET', '/api/auth/me', $masterHeaders);
echo "[3] GET /api/auth/me -> {$res['status']}\n";
assert($res['status'] === 200);

// 4. Admin Users Management
$res = request('GET', '/api/admin/users', $masterHeaders);
$count = count($res['data']['data'] ?? []);
echo "[4.1] GET /api/admin/users -> {$res['status']} (Count: {$count})\n";
assert($res['status'] === 200);

// Create test user
$res = request('POST', '/api/admin/users', $masterHeaders, [
    'nama_lengkap' => 'Test User PHP Auto',
    'email' => 'testuser_php_auto@example.com',
    'password' => 'testpassword123',
    'role' => 'Inspektor'
]);
echo "[4.2] POST /api/admin/users -> {$res['status']}\n";
assert($res['status'] === 201);
$testUserId = $res['data']['user_id'];

// Update test user
$res = request('PUT', "/api/admin/users/{$testUserId}", $masterHeaders, [
    'nama_lengkap' => 'Test User PHP Auto Updated',
    'email' => 'testuser_php_auto_updated@example.com',
    'role' => 'Inspektor'
]);
echo "[4.3] PUT /api/admin/users/{$testUserId} -> {$res['status']}\n";
assert($res['status'] === 200);

// Delete test user
$res = request('DELETE', "/api/admin/users/{$testUserId}", $masterHeaders);
echo "[4.4] DELETE /api/admin/users/{$testUserId} -> {$res['status']}\n";
assert($res['status'] === 200);

// 5. Fit to Work Lookups
foreach (['asal', 'karyawan', 'vendor', 'pekerjaan'] as $lookup) {
    $res = request('GET', "/api/fittowork/lookup/{$lookup}", $masterHeaders);
    $c = count($res['data'] ?? []);
    echo "[5] GET /api/fittowork/lookup/{$lookup} -> {$res['status']} (Count: {$c})\n";
    assert($res['status'] === 200);
}

// 6. Fit to Work Pekerja
// Login Medis
$res = request('POST', '/api/auth/login', [], ['nama_lengkap' => 'PPKK', 'password' => '111']);
echo "[6.0] POST /api/auth/login (PPKK) -> {$res['status']}\n";
assert($res['status'] === 200);
$medisToken = $res['data']['access_token'];
$medisHeaders = ['Authorization' => "Bearer {$medisToken}"];

$res = request('POST', '/api/fittowork/pekerja', $medisHeaders, [
    'nama_pekerja' => 'Budi Pekerja PHP Test',
    'umur' => 30,
    'asal_id' => 1,
    'karyawan_id' => 1,
    'nama_pekerjaan' => 'Pekerjaan Ketinggian Test',
    'deskripsi_pekerjaan' => 'Memperbaiki lampu tangki',
    'area_kerja' => 'Area Marsho'
]);
echo "[6.1] POST /api/fittowork/pekerja -> {$res['status']}\n";
assert($res['status'] === 201);
$pekerjaId = $res['data']['pekerja_id'];

$res = request('GET', '/api/fittowork/pekerja', $medisHeaders);
$c = count($res['data'] ?? []);
echo "[6.2] GET /api/fittowork/pekerja -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

$res = request('GET', "/api/fittowork/pekerja/{$pekerjaId}", $medisHeaders);
echo "[6.3] GET /api/fittowork/pekerja/{$pekerjaId} -> {$res['status']}\n";
assert($res['status'] === 200);

$res = request('PUT', "/api/fittowork/pekerja/{$pekerjaId}", $medisHeaders, [
    'nama_pekerja' => 'Budi Pekerja PHP Test Updated',
    'umur' => 31
]);
echo "[6.4] PUT /api/fittowork/pekerja/{$pekerjaId} -> {$res['status']}\n";
assert($res['status'] === 200);

// 7. Fit to Work Kesehatan
$res = request('POST', '/api/fittowork/kesehatan', $medisHeaders, [
    'pekerja_id' => $pekerjaId,
    'tekanan_darah' => '120/80',
    'romberg_test' => true,
    'suhu' => 36.5,
    'nadi' => 80,
    'spo2' => 98,
    'status_kondisi' => 'Fit'
]);
echo "[7.1] POST /api/fittowork/kesehatan -> {$res['status']}\n";
assert($res['status'] === 201);
$kesehatanId = $res['data']['kesehatan_id'];

$res = request('GET', '/api/fittowork/kesehatan', $medisHeaders);
$c = count($res['data'] ?? []);
echo "[7.2] GET /api/fittowork/kesehatan -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

$res = request('GET', "/api/fittowork/kesehatan/{$kesehatanId}", $medisHeaders);
echo "[7.3] GET /api/fittowork/kesehatan/{$kesehatanId} -> {$res['status']}\n";
assert($res['status'] === 200);

$res = request('PUT', "/api/fittowork/kesehatan/{$kesehatanId}", $medisHeaders, [
    'tekanan_darah' => '118/78',
    'status_kondisi' => 'Fit'
]);
echo "[7.4] PUT /api/fittowork/kesehatan/{$kesehatanId} -> {$res['status']}\n";
assert($res['status'] === 200);

// 8. Fit to Work Rekap
$res = request('GET', '/api/fittowork/rekap', $medisHeaders);
$c = count($res['data'] ?? []);
echo "[8.1] GET /api/fittowork/rekap -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

$res = request('GET', '/api/fittowork/rekap/summary', $medisHeaders);
echo "[8.2] GET /api/fittowork/rekap/summary -> {$res['status']} (" . json_encode($res['data']) . ")\n";
assert($res['status'] === 200);

// Clean up pekerja
$res = request('DELETE', "/api/fittowork/kesehatan/{$kesehatanId}", $medisHeaders);
$res = request('DELETE', "/api/fittowork/pekerja/{$pekerjaId}", $medisHeaders);
echo "[6.5] DELETE /api/fittowork/pekerja/{$pekerjaId} -> {$res['status']}\n";
assert($res['status'] === 200 || $res['status'] === 204);

// 9. Inspeksi Lokasi
$res = request('GET', '/api/inspeksi/lokasi', $masterHeaders);
$c = count($res['data'] ?? []);
echo "[9.1] GET /api/inspeksi/lokasi -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

// Create test lokasi
$res = request('POST', '/api/inspeksi/lokasi', $masterHeaders, [
    'nama_lokasi' => 'Test Lokasi PHP Auto',
    'deskripsi' => 'Testing description'
]);
echo "[9.2] POST /api/inspeksi/lokasi -> {$res['status']}\n";
assert($res['status'] === 201);
$lokasiId = $res['data']['lokasi_id'];

$res = request('PUT', "/api/inspeksi/lokasi/{$lokasiId}", $masterHeaders, [
    'nama_lokasi' => 'Test Lokasi PHP Auto Updated',
    'deskripsi' => 'Updated description'
]);
echo "[9.3] PUT /api/inspeksi/lokasi/{$lokasiId} -> {$res['status']}\n";
assert($res['status'] === 200);

// Delete test lokasi
$res = request('DELETE', "/api/inspeksi/lokasi/{$lokasiId}", $masterHeaders);
echo "[9.4] DELETE /api/inspeksi/lokasi/{$lokasiId} -> {$res['status']}\n";
assert($res['status'] === 200);

// 10. Inspeksi Checklist & Details
$res = request('POST', '/api/inspeksi/inspeksi', $masterHeaders, [
    'user_id' => 1,
    'lokasi_id' => 1,
    'tanggal' => date('Y-m-d'),
    'jam' => '14:00',
    'jenis_inspeksi' => 'Emergency Lamp',
    'status_inspeksi' => 'Baik',
    'hasil' => [['item' => 'Fisik Bersih', 'status' => 'Yes']]
]);
echo "[10.1] POST /api/inspeksi/inspeksi -> {$res['status']}\n";
assert($res['status'] === 201);
$inspeksiId = $res['data']['inspeksi_id'];

$res = request('GET', "/api/inspeksi/inspeksi/{$inspeksiId}", $masterHeaders);
echo "[10.2] GET /api/inspeksi/inspeksi/{$inspeksiId} -> {$res['status']}\n";
assert($res['status'] === 200);

$res = request('PUT', "/api/inspeksi/inspeksi/{$inspeksiId}/emergency-lamp", $masterHeaders, [
    'kondisi_fisik_bersih' => 1,
    'kondisi_lampu_menyala' => 1
]);
echo "[10.3] PUT /api/inspeksi/inspeksi/{$inspeksiId}/emergency-lamp -> {$res['status']}\n";
assert($res['status'] === 200);

$res = request('GET', '/api/inspeksi/inspeksi', $masterHeaders);
$c = count($res['data']['data'] ?? []);
echo "[10.4] GET /api/inspeksi/inspeksi -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

// 11. Maintenance
$res = request('GET', '/api/inspeksi/maintenance', $masterHeaders);
$c = count($res['data']['data'] ?? []);
echo "[11.1] GET /api/inspeksi/maintenance -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

$res = request('POST', '/api/inspeksi/maintenance', $masterHeaders, [
    'inspeksi_id' => $inspeksiId,
    'user_id' => 1,
    'status_maintenance' => 'Belum diperbaiki'
]);
echo "[11.2] POST /api/inspeksi/maintenance -> {$res['status']}\n";
assert($res['status'] === 201);
$maintId = $res['data']['maintenance_id'];

$res = request('PATCH', "/api/inspeksi/maintenance/{$maintId}/status", $masterHeaders, [
    'status_maintenance' => 'Sudah diperbaiki'
]);
echo "[11.3] PATCH /api/inspeksi/maintenance/{$maintId}/status -> {$res['status']}\n";
assert($res['status'] === 200);

$res = request('DELETE', "/api/inspeksi/maintenance/{$maintId}", $masterHeaders);
echo "[11.4] DELETE /api/inspeksi/maintenance/{$maintId} -> {$res['status']}\n";
assert($res['status'] === 200);

// 10.4.1 Test Temuan Upload
$tmpFile = tempnam(sys_get_temp_dir(), 'test_img');
file_put_contents($tmpFile, 'FAKE_IMAGE_DATA_PHP_TEST');
$cFile = new CURLFile($tmpFile, 'image/jpeg', 'test_photo.jpg');

$ch = curl_init('http://localhost:8000/api/inspeksi/add_inspeksi_temuan');
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer {$masterToken}"
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, [
    'inspeksi_id' => $inspeksiId,
    'variabel_inspeksi' => 'Lampu Rusak Test',
    'catatan' => 'Catatan temuan otomatis PHP',
    'bukti_gambar' => $cFile
]);
$tRes = curl_exec($ch);
$tStatus = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
unlink($tmpFile);

echo "[10.4.1] POST /api/inspeksi/add_inspeksi_temuan -> {$tStatus}\n";
assert($tStatus === 201);
$tData = json_decode($tRes, true);
$imgUrl = $tData['bukti_gambar'] ?? '';

// Verify static serving of uploaded image
if ($imgUrl) {
    $staticRes = request('GET', $imgUrl);
    echo "[10.4.2] GET {$imgUrl} (Static Serving) -> {$staticRes['status']}\n";
    assert($staticRes['status'] === 200);
}

// Clean up inspeksi
$res = request('DELETE', "/api/inspeksi/inspeksi/{$inspeksiId}", $masterHeaders);
echo "[10.5] DELETE /api/inspeksi/inspeksi/{$inspeksiId} -> {$res['status']}\n";
assert($res['status'] === 200);

echo str_repeat("=", 60) . "\n";
echo "ALL PHP API ENDPOINTS VERIFIED & WORKING PERFECTLY!\n";
echo str_repeat("=", 60) . "\n";
