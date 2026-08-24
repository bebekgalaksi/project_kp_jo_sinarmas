<?php

require_once __DIR__ . '/vendor/autoload.php';

// Try to manually load .env if it exists
$envFile = __DIR__ . '/.env';
if (file_exists($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (str_starts_with(trim($line), '#')) continue;
        list($name, $value) = explode('=', $line, 2);
        putenv(trim($name) . '=' . trim($value));
    }
}

// Test DB Connection
try {
    $db = \App\Core\Database::getInstance();
    echo "Connected successfully to MSSQL!\n";
    
    // Quick test query
    $stmt = $db->query("SELECT @@VERSION as version");
    $row = $stmt->fetch();
    echo "Version: " . $row['version'] . "\n";
    
} catch (Exception $e) {
    echo "Connection failed: " . $e->getMessage() . "\n";
}
