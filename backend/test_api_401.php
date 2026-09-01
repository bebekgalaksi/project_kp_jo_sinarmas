<?php
/**
 * API Authentication Test Script
 * Test 401 handling by simulating API calls
 * Run via: php C:\apps\backend\test_api_401.php
 */

require_once __DIR__ . '/vendor/autoload.php';

use App\Core\Auth;
use App\Config\Database;
use App\Core\Request;
use App\Core\Response;

// Load .env
$envFile = __DIR__ . '/.env';
if (file_exists($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0 || strpos($line, '=') === false) {
            continue;
        }
        list($key, $value) = explode('=', $line, 2);
        $key = trim($key);
        $value = trim(preg_replace('/^["\']|["\']$/', '', $value));
        putenv("$key=$value");
    }
}

echo "=== API Authentication 401 Test ===\n\n";

// Get test user
$pdo = Database::getConnection();
$stmt = $pdo->query("SELECT TOP 1 user_id FROM users WHERE is_active = 1");
$testUser = $stmt->fetch();
$userId = $testUser['user_id'];

echo "Test User ID: {$userId}\n\n";

// Test scenarios
$scenarios = [
    [
        'name' => 'Valid Token',
        'token' => Auth::createAccessToken($userId, 480),
        'expectedStatus' => 200,
        'expectedResult' => 'success'
    ],
    [
        'name' => 'Expired Token',
        'token' => 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE2OTQ3NzY0MDAsImV4cCI6MTY5NDc3NjQ2MCwic3ViIjoiMSJ9.invalid_signature_but_expired',
        'expectedStatus' => 401,
        'expectedResult' => 'expired'
    ],
    [
        'name' => 'Invalid Token Format',
        'token' => 'not.a.valid.token',
        'expectedStatus' => 401,
        'expectedResult' => 'invalid'
    ],
    [
        'name' => 'No Token',
        'token' => null,
        'expectedStatus' => 401,
        'expectedResult' => 'missing'
    ]
];

echo "Test Scenarios:\n";
echo str_repeat("=", 80) . "\n";

foreach ($scenarios as $i => $scenario) {
    $num = $i + 1;
    echo "\n{$num}. {$scenario['name']}\n";
    echo "   Expected: HTTP {$scenario['expectedStatus']} - {$scenario['expectedResult']}\n";
    
    if ($scenario['token']) {
        echo "   Token: " . substr($scenario['token'], 0, 50) . "...\n";
        echo "   Header: Authorization: Bearer {$scenario['token']}\n";
    } else {
        echo "   Token: (none)\n";
        echo "   Header: (Authorization header missing)\n";
    }
    
    // Test the token verification
    if ($scenario['token']) {
        try {
            Auth::verifyAccessToken($scenario['token']);
            echo "   Result: ✓ Token is valid\n";
        } catch (\Firebase\JWT\ExpiredException $e) {
            echo "   Result: ✗ Token expired\n";
        } catch (Exception $e) {
            echo "   Result: ✗ Token invalid\n";
        }
    } else {
        echo "   Result: ✗ No token provided\n";
    }
}

echo "\n" . str_repeat("=", 80) . "\n";
echo "\nAPI Response Examples:\n\n";

echo "✓ Scenario 1: Valid Token\n";
echo "   Request: GET /api/auth/me\n";
echo "   Header: Authorization: Bearer {valid_token}\n";
echo "   Response: HTTP 200 OK\n";
echo "   Body: { user_id: 1, nama_lengkap: \"master\", ... }\n\n";

echo "❌ Scenario 2: Expired Token (FRONTEND BUG)\n";
echo "   Request: GET /api/fittowork/pekerja\n";
echo "   Header: Authorization: Bearer {expired_token}\n";
echo "   Response: HTTP 401 Unauthorized\n";
echo "   Body: { error: \"Token autentikasi telah kedaluwarsa.\" }\n";
echo "   Frontend should:\n";
echo "     1. Clear localStorage/sessionStorage\n";
echo "     2. Show 'Session expired' message\n";
echo "     3. Redirect to login page\n";
echo "   Currently frontend: ❌ SHOWS RAW ERROR TO USER\n\n";

echo "❌ Scenario 3: Invalid Token\n";
echo "   Request: GET /api/inspeksi/lokasi\n";
echo "   Header: Authorization: Bearer not.a.valid.token\n";
echo "   Response: HTTP 401 Unauthorized\n";
echo "   Body: { error: \"Token autentikasi tidak valid.\" }\n";
echo "   Frontend should: AUTO-LOGOUT & REDIRECT\n";
echo "   Currently: ❌ NOT IMPLEMENTED\n\n";

echo "❌ Scenario 4: Missing Authorization Header\n";
echo "   Request: GET /api/auth/me\n";
echo "   Header: (none)\n";
echo "   Response: HTTP 401 Unauthorized\n";
echo "   Body: { error: \"Header Authorization dengan Bearer Token diperlukan.\" }\n";
echo "   Frontend should: REDIRECT TO LOGIN\n";
echo "   Currently: ❌ JUST SHOWS ERROR\n\n";

echo str_repeat("=", 80) . "\n";
echo "\nFIX REQUIRED:\n";
echo "Add response interceptor to frontend axios that handles 401 errors.\n";
echo "See: c:\\apps\\frontend\\AUTH_FIX_README.md\n";
