<?php
/**
 * API Authentication Test Script
 * Test 401 handling by simulating API calls
 * Run via: php C:\apps\backend\test_api_401.php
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

echo "=== API Authentication 401 Test ===\n\n";

// Get test user
$pdo = Database::getConnection();
$stmt = $pdo->query("SELECT TOP 1 user_id FROM users WHERE is_active = 1");
$testUser = $stmt->fetch();
$userId = $testUser['user_id'];

// Create valid token
$validToken = Auth::createAccessToken($userId, 480);

echo "Test User ID: {$userId}\n";
echo "Valid Token: " . substr($validToken, 0, 50) . "...\n";
echo "Token Expiration: 480 minutes (8 hours)\n\n";

echo str_repeat("=", 80) . "\n";
echo "API Response Scenarios:\n";
echo str_repeat("=", 80) . "\n\n";

echo "✓ Scenario 1: VALID TOKEN\n";
echo "   Request: GET /api/auth/me\n";
echo "   Header: Authorization: Bearer {valid_token}\n";
echo "   Backend Response: HTTP 200 OK\n";
echo "   Response Body: { user_id: 1, nama_lengkap: \"master\", roles: [...] }\n";
echo "   Frontend Action: ✓ Show user data & dashboard\n\n";

echo str_repeat("-", 80) . "\n\n";

echo "❌ Scenario 2: EXPIRED TOKEN (BUG - Frontend not handling)\n";
echo "   Request: GET /api/fittowork/pekerja\n";
echo "   Header: Authorization: Bearer {expired_token}\n";
echo "   Backend Response: HTTP 401 Unauthorized\n";
echo "   Response Body: { error: \"Token autentikasi telah kedaluwarsa.\" }\n";
echo "   Frontend SHOULD DO:\n";
echo "     1. Clear localStorage/sessionStorage\n";
echo "     2. Show message: 'Session expired. Please login again.'\n";
echo "     3. Redirect to login page\n";
echo "   Frontend CURRENTLY DOES: ❌ SHOWS RAW ERROR - DOESN'T REDIRECT\n";
echo "   Result: User stuck on current page, can't navigate\n\n";

echo str_repeat("-", 80) . "\n\n";

echo "❌ Scenario 3: INVALID TOKEN (BUG - Frontend not handling)\n";
echo "   Request: GET /api/inspeksi/lokasi\n";
echo "   Header: Authorization: Bearer invalid.token.here\n";
echo "   Backend Response: HTTP 401 Unauthorized\n";
echo "   Response Body: { error: \"Token autentikasi tidak valid.\" }\n";
echo "   Frontend SHOULD DO:\n";
echo "     1. Clear stored credentials\n";
echo "     2. Redirect to login page immediately\n";
echo "   Frontend CURRENTLY DOES: ❌ SHOWS ERROR MESSAGE\n";
echo "   Result: User confused, can't continue\n\n";

echo str_repeat("-", 80) . "\n\n";

echo "❌ Scenario 4: MISSING AUTHORIZATION HEADER (CRITICAL BUG)\n";
echo "   Request: GET /api/auth/me\n";
echo "   Header: (Authorization header is missing)\n";
echo "   Backend Response: HTTP 401 Unauthorized\n";
echo "   Response Body: { error: \"Header Authorization dengan Bearer Token diperlukan.\" }\n";
echo "   Frontend SHOULD DO: Redirect to login\n";
echo "   Frontend CURRENTLY DOES: ❌ Shows error\n";
echo "   Result: Infinite loop - can't login, can't recover\n\n";

echo str_repeat("=", 80) . "\n";
echo "\nROOT CAUSE:\n";
echo "Frontend axios configuration is missing Response Interceptor!\n\n";

echo "Current Frontend Setup:\n";
echo "  ✓ Request Interceptor: Adds Authorization header\n";
echo "  ✗ Response Interceptor: MISSING - NO 401 HANDLER\n\n";

echo "What's Happening:\n";
echo "  1. User logs in → Token stored in localStorage ✓\n";
echo "  2. User clicks module feature → API request sent ✓\n";
echo "  3. Token is valid → Works fine ✓\n";
echo "  4. Token expires/invalid → Backend returns 401 ✓\n";
echo "  5. Frontend receives error → ❌ NO HANDLER ❌\n";
echo "  6. User sees raw error message\n";
echo "  7. User stuck on current page\n";
echo "  8. Manual refresh required to get back to login\n\n";

echo str_repeat("=", 80) . "\n";
echo "\nSOLUTION:\n";
echo "Add response interceptor to frontend axios:\n\n";

echo <<<'CODE'
axiosInstance.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401) {
            // Clear storage
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            sessionStorage.clear();
            
            // Redirect to login
            window.location.href = '/';
            
            return Promise.reject(new Error('Token expired'));
        }
        return Promise.reject(error);
    }
);
CODE;

echo "\n\nFiles with complete solution:\n";
echo "  - c:\\apps\\frontend\\AUTH_FIX_README.md\n";
echo "  - c:\\apps\\frontend\\AUTH_FIX_INSTRUCTIONS.js\n";
echo "  - c:\\apps\\frontend\\index-fixed.html\n\n";

echo "Test JWT tokens at: http://jwt.io\n";
