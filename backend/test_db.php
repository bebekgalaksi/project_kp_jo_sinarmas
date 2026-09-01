<?php
/**
 * Database Connection Test Script
 * Run via: php C:\apps\backend\test_db.php
 */

require_once __DIR__ . '/vendor/autoload.php';

echo "=== Database Connection Test ===\n\n";

// 0. Check .env file existence and load it
echo "0. Checking .env File:\n";
$envPaths = [
    'C:\\apps\\backend\\.env',
    __DIR__ . '/.env',
    __DIR__ . '/../.env',
];
$envFound = null;
foreach ($envPaths as $path) {
    $exists = file_exists($path) ? '✓ EXISTS' : '✗ NOT FOUND';
    echo "   " . $path . " - " . $exists . "\n";
    if (file_exists($path) && $envFound === null) {
        $envFound = $path;
    }
}
echo "\n";

// Load .env file into PHP's environment
if ($envFound) {
    $lines = file($envFound, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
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

// 1. Check environment variables (AFTER loading .env)
echo "1. Environment Variables (after loading .env):\n";
echo "   DB_HOST: " . (getenv('DB_HOST') ?: 'NOT SET') . "\n";
echo "   DB_PORT: " . (getenv('DB_PORT') ?: 'NOT SET') . "\n";
echo "   DB_NAME: " . (getenv('DB_NAME') ?: 'NOT SET') . "\n";
echo "   DB_USER: " . (getenv('DB_USER') ?: 'NOT SET') . "\n";
echo "   DB_PASSWORD: " . (getenv('DB_PASSWORD') ? '***' : 'NOT SET') . "\n\n";

// 2. Try to connect
echo "2. Attempting Database Connection...\n";
try {
    $db = \App\Config\Database::getConnection();
    echo "   ✓ Connected successfully!\n";
    
    // After connection, show actual values used
    echo "\n2a. Actual DB Configuration Used:\n";
    $result = $db->query("SELECT DB_NAME() as dbname, SYSTEM_USER as user_context, @@SERVERNAME as server");
    $row = $result->fetch();
    echo "   Database: " . $row['dbname'] . "\n";
    echo "   User Context: " . $row['user_context'] . "\n";
    echo "   Server: " . $row['server'] . "\n\n";
    
    // 3. Check database version
    echo "3. SQL Server Version:\n";
    $result = $db->query("SELECT @@VERSION as version");
    $row = $result->fetch();
    echo "   " . trim($row['version']) . "\n\n";
    
    // 4. Check table count
    echo "4. Database Tables:\n";
    $result = $db->query("SELECT COUNT(*) as table_count FROM information_schema.tables WHERE table_schema = 'dbo'");
    $row = $result->fetch();
    echo "   ✓ Total tables: " . $row['table_count'] . "\n\n";
    
    // 5. List all tables
    echo "5. Table List:\n";
    $result = $db->query("SELECT name FROM sys.tables ORDER BY name");
    $tables = $result->fetchAll();
    foreach ($tables as $table) {
        echo "   - " . $table['name'] . "\n";
    }
    
    echo "\n✓ All tests passed!\n";
} catch (Exception $e) {
    echo "   ✗ Connection failed!\n\n";
    echo "Error Message:\n";
    echo "   " . $e->getMessage() . "\n\n";
    
    echo "Troubleshooting:\n";
    echo "   1. Check if SQL Server is running: Get-Service MSSQLSERVER\n";
    echo "   2. Check if port 1433 is listening: netstat -ano | findstr 1433\n";
    echo "   3. Test manual connection: sqlcmd -S 127.0.0.1 -U sqladmin -P dika\n";
    echo "   4. Verify .env file exists at: C:\\apps\\backend\\.env\n";
    exit(1);
}
