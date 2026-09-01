<?php

namespace App\Config;

use PDO;
use PDOException;
use Exception;
use Dotenv\Dotenv;

class Database {
    private static ?PDO $pdo = null;
    private static array $env = [];
    private static bool $envLoaded = false;

    private static function loadEnv(): void {
        if (self::$envLoaded) {
            return;
        }

        // Try multiple .env paths
        $envPaths = [
            'C:\\apps\\backend\\.env',        // Windows native deployment
            __DIR__ . '/../../.env',           // Relative from Config dir
            __DIR__ . '/../../../.env',        // Relative from src dir
            dirname(__DIR__, 3) . '/.env',     // Fallback relative
        ];

        foreach ($envPaths as $envPath) {
            if (file_exists($envPath)) {
                // Parse .env file directly
                $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
                if ($lines) {
                    foreach ($lines as $line) {
                        // Skip comments
                        if (strpos(trim($line), '#') === 0) {
                            continue;
                        }
                        // Parse KEY=VALUE
                        if (strpos($line, '=') !== false) {
                            list($key, $value) = explode('=', $line, 2);
                            $key = trim($key);
                            $value = trim($value);
                            // Remove quotes if present
                            $value = preg_replace('/^["\']|["\']$/', '', $value);
                            self::$env[$key] = $value;
                        }
                    }
                    self::$envLoaded = true;
                    return;
                }
            }
        }

        self::$envLoaded = true;
    }

    private static function getEnv(string $key, string $default = ''): string {
        self::loadEnv();
        return self::$env[$key] ?? $default;
    }

    public static function getConnection(): PDO {
        if (self::$pdo !== null) {
            return self::$pdo;
        }

        // Load .env file if not already loaded
        self::loadEnv();

        $host = self::getEnv('DB_HOST');
        $port = self::getEnv('DB_PORT');
        $dbname = self::getEnv('DB_NAME');
        $user = self::getEnv('DB_USER');
        $pass = self::getEnv('DB_PASSWORD');

        // Check if DATABASE_URL or SYNC_DATABASE_URL is provided
        $dbUrl = getenv('SYNC_DATABASE_URL') ?: getenv('DATABASE_URL');
        if ($dbUrl) {
            // e.g. mssql+pyodbc://sa:password@db:1433/sinarmas_integrated?...
            if (preg_match('/:\/\/([^:]+):([^@]+)@([^:\/]+)(?::(\d+))?\/([^?]+)/', $dbUrl, $matches)) {
                $user = urldecode($matches[1]);
                $pass = urldecode($matches[2]);
                $host = urldecode($matches[3]);
                $port = !empty($matches[4]) ? $matches[4] : '1433';
                $dbname = urldecode($matches[5]);
            }
        }

        $dsnDrivers = [];
        
        // 1. sqlsrv
        if (extension_loaded('pdo_sqlsrv')) {
            $dsnDrivers[] = [
                'dsn' => "sqlsrv:Server={$host},{$port};Database={$dbname};TrustServerCertificate=1;Encrypt=0",
                'user' => $user,
                'pass' => $pass
            ];
        }

        // 2. odbc
        if (extension_loaded('pdo_odbc')) {
            $driver = 'ODBC Driver 18 for SQL Server';
            $dsnDrivers[] = [
                'dsn' => "odbc:DRIVER={{$driver}};SERVER={$host},{$port};DATABASE={$dbname};UID={$user};PWD={$pass};TrustServerCertificate=yes;",
                'user' => $user,
                'pass' => $pass
            ];
            // Fallback driver 17
            $dsnDrivers[] = [
                'dsn' => "odbc:DRIVER={ODBC Driver 17 for SQL Server};SERVER={$host},{$port};DATABASE={$dbname};UID={$user};PWD={$pass};TrustServerCertificate=yes;",
                'user' => $user,
                'pass' => $pass
            ];
        }

        // 3. dblib fallback
        if (extension_loaded('pdo_dblib')) {
            $dsnDrivers[] = [
                'dsn' => "dblib:host={$host}:{$port};dbname={$dbname}",
                'user' => $user,
                'pass' => $pass
            ];
        }

        $lastError = null;
        foreach ($dsnDrivers as $d) {
            try {
                self::$pdo = new PDO($d['dsn'], $d['user'], $d['pass'], [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]);
                return self::$pdo;
            } catch (PDOException $e) {
                $lastError = $e;
            }
        }

        throw new Exception("Gagal terhubung ke database SQL Server: " . ($lastError ? $lastError->getMessage() : "Tidak ada driver PDO SQL Server yang aktif"));
    }
}
