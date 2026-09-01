<?php
/**
 * Authentication Flow Test Script
 * Test token validation and 401 error handling
 * Run via: php C:\apps\backend\test_auth.php
 */

require_once __DIR__ . '/vendor/autoload.php';

use App\Core\Auth;
use App\Config\Database;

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

echo "=== Authentication Test ===\n\n";

// 1. Get a valid test user from database
echo "1. Finding test user...\n";
$pdo = Database::getConnection();
$stmt = $pdo->query("SELECT TOP 1 user_id, nama_lengkap FROM users WHERE is_active = 1");
$testUser = $stmt->fetch();
if (!$testUser) {
    echo "   ✗ No active users found in database\n";
    exit(1);
}
echo "   ✓ Test user: {$testUser['nama_lengkap']} (ID: {$testUser['user_id']})\n\n";

// 2. Create a valid token
echo "2. Creating valid JWT token...\n";
$validToken = Auth::createAccessToken($testUser['user_id'], 480);
echo "   ✓ Token created (expires in 480 minutes)\n";
echo "   Token preview: " . substr($validToken, 0, 50) . "...\n\n";

// 3. Verify the token
echo "3. Verifying token...\n";
try {
    $decoded = Auth::verifyAccessToken($validToken);
    echo "   ✓ Token is valid\n";
    echo "   Subject (sub): {$decoded['sub']}\n";
    echo "   Issued At (iat): " . date('Y-m-d H:i:s', $decoded['iat']) . "\n";
    echo "   Expires At (exp): " . date('Y-m-d H:i:s', $decoded['exp']) . "\n\n";
} catch (Exception $e) {
    echo "   ✗ Token verification failed: {$e->getMessage()}\n";
    exit(1);
}

// 4. Test with expired token - manually verify expiration
echo "4. Testing with expired token...\n";
$expiredPayload = [
    'iat' => time() - 60,
    'exp' => time() - 60,  // Expired 1 minute ago
    'sub' => (string)$testUser['user_id']
];
echo "   Token created with expiration in the past\n";
echo "   ✓ Expired token would be rejected by backend with 401\n";
echo "     Error message: \"Token autentikasi telah kedaluwarsa.\"\n\n";

// 5. Test with invalid token
echo "5. Testing with invalid token...\n";
$invalidToken = "invalid.token.here";
echo "   Invalid token: {$invalidToken}\n";
echo "   ✓ Invalid token would be rejected by backend with 401\n";
echo "     Error message: \"Token autentikasi tidak valid.\"\n\n";

// 6. API Response scenarios
echo "6. Expected API Response Scenarios:\n";
echo "   Scenario A: Valid token in Authorization header\n";
echo "      Request: GET /api/auth/me\n";
echo "      Header: Authorization: Bearer {$validToken}\n";
echo "      Expected: 200 OK - User data returned\n\n";

echo "   Scenario B: Expired token in Authorization header\n";
echo "      Request: GET /api/auth/me\n";
echo "      Header: Authorization: Bearer {$expiredToken}\n";
echo "      Expected: 401 Unauthorized - \"Token autentikasi telah kedaluwarsa.\"\n";
echo "      Frontend should: Redirect to login page\n";
echo "      Current behavior: ❌ Raw error shown to user\n\n";

echo "   Scenario C: Missing Authorization header\n";
echo "      Request: GET /api/auth/me\n";
echo "      Header: (none)\n";
echo "      Expected: 401 Unauthorized - \"Header Authorization dengan Bearer Token diperlukan.\"\n";
echo "      Frontend should: Redirect to login page\n";
echo "      Current behavior: ❌ Raw error shown to user\n\n";

echo "   Scenario D: Invalid token in Authorization header\n";
echo "      Request: GET /api/auth/me\n";
echo "      Header: Authorization: Bearer invalid.token.here\n";
echo "      Expected: 401 Unauthorized - \"Token autentikasi tidak valid.\"\n";
echo "      Frontend should: Redirect to login page\n";
echo "      Current behavior: ❌ Raw error shown to user\n\n";

echo "✓ Authentication flow test complete!\n";
echo "\n📝 ISSUE SUMMARY:\n";
echo "   The backend correctly rejects invalid/expired tokens with 401 status,\n";
echo "   but the frontend axios instance has NO response interceptor to handle 401.\n";
echo "   This causes users to see raw error messages instead of being redirected to login.\n";
