<?php

namespace App\Config;

use PDO;
use PDOException;
use Exception;

class Database {
    private static ?PDO $pdo = null;

    public static function getConnection(): PDO {
        if (self::$pdo !== null) {
            return self::$pdo;
        }

        $host = $_ENV['DB_HOST'] ?? (getenv('DB_HOST') ?: 'localhost');
        $port = $_ENV['DB_PORT'] ?? (getenv('DB_PORT') ?: '1433');
        $dbname = $_ENV['DB_NAME'] ?? (getenv('DB_NAME') ?: ($_ENV['DB_DATABASE'] ?? (getenv('DB_DATABASE') ?: 'sinarmas_integrated')));
        $user = $_ENV['DB_USER'] ?? (getenv('DB_USER') ?: ($_ENV['DB_USERNAME'] ?? (getenv('DB_USERNAME') ?: 'sqladmin')));
        $pass = $_ENV['DB_PASSWORD'] ?? (getenv('DB_PASSWORD') ?: ($_ENV['MSSQL_SA_PASSWORD'] ?? (getenv('MSSQL_SA_PASSWORD') ?: 'dika')));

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
