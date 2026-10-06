<?php

$baseUrl = getenv('BASE_URL') ?: 'http://localhost:8000';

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
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);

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

// Test login with newly created hashed password user
$resLogin = request('POST', '/api/auth/login', [], [
    'nama_lengkap' => 'Test User PHP Auto',
    'password' => 'testpassword123'
]);
echo "[4.2.1] POST /api/auth/login (new user with hashed password) -> {$resLogin['status']}\n";
assert($resLogin['status'] === 200);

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
foreach (['asal', 'karyawan', 'vendor', 'pekerjaan', 'safety', 'medis', 'area', 'all'] as $lookup) {
    $res = request('GET', "/api/fittowork/lookup/{$lookup}", $masterHeaders);
    $c = count($res['data'] ?? []);
    echo "[5] GET /api/fittowork/lookup/{$lookup} -> {$res['status']} (Count: {$c})\n";
    assert($res['status'] === 200);
}

// 6. Fit to Work Pekerja
$res = request('POST', '/api/auth/login', [], ['nama_lengkap' => 'master', 'password' => 'kucing']);
$medisToken = $res['data']['access_token'] ?? $masterToken;
$medisHeaders = ['Authorization' => "Bearer {$medisToken}"];

$res = request('POST', '/api/fittowork/pekerja', $medisHeaders, [
    'nama_pekerja' => 'Budi Pekerja PHP Test',
    'umur' => 30,
    'asal_id' => 1,
    'karyawan_id' => 1,
    'pekerjaan_id' => 1,
    'nama_pekerjaan' => 'Pekerjaan Ketinggian Test',
    'deskripsi_pekerjaan' => 'Memperbaiki lampu tangki',
    'area_kerja' => 'Boiler',
    'nama_safety' => 'master',
    'nama_safety_vendor' => 'Safety Vendor PT Maju'
]);
echo "[6.1] POST /api/fittowork/pekerja -> {$res['status']}\n";
assert($res['status'] === 201);
assert($res['data']['nama_safety'] === 'master');
assert($res['data']['nama_safety_vendor'] === 'Safety Vendor PT Maju');
assert($res['data']['jenis_pekerjaan'] === 'Ketinggian');
$pekerjaId = $res['data']['pekerja_id'];

$res = request('GET', '/api/fittowork/pekerja', $medisHeaders);
$c = count($res['data'] ?? []);
echo "[6.2] GET /api/fittowork/pekerja -> {$res['status']} (Count: {$c})\n";
assert($res['status'] === 200);

$res = request('GET', "/api/fittowork/pekerja/{$pekerjaId}", $medisHeaders);
echo "[6.3] GET /api/fittowork/pekerja/{$pekerjaId} -> {$res['status']}\n";
assert($res['status'] === 200);
assert($res['data']['nama_safety'] === 'master');
assert($res['data']['nama_safety_vendor'] === 'Safety Vendor PT Maju');
assert($res['data']['jenis_pekerjaan'] === 'Ketinggian');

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

echo str_repeat("=", 60) . "\n";
echo "ALL FIT TO WORK API ENDPOINTS VERIFIED & WORKING PERFECTLY!\n";
echo str_repeat("=", 60) . "\n";
