<?php

declare(strict_types=1);

namespace App\Core;

use PDO;
use PDOException;

/**
 * Database - PDO SQLSRV singleton connection manager.
 *
 * Connection parameters are read from environment variables so that no
 * credentials are hard-coded in source files.
 *
 * Required environment variables (set in Apache VirtualHost or .env loader):
 *   DB_HOST     - MSSQL host (default: 127.0.0.1)
 *   DB_PORT     - MSSQL port (default: 1433)
 *   DB_NAME     - Database name (default: sinarmas_integrated)
 *   DB_USER     - SQL login (default: sa)
 *   DB_PASSWORD - SA password
 */
class Database
{
    private static ?PDO $instance = null;

    /**
     * Returns the shared PDO instance, creating it on first call.
     */
    public static function getInstance(): PDO
    {
        if (self::$instance === null) {
            self::$instance = self::connect();
        }
        return self::$instance;
    }

    private static function connect(): PDO
    {
        $host     = $_ENV['DB_HOST']     ?? getenv('DB_HOST')     ?: '127.0.0.1';
        $port     = $_ENV['DB_PORT']     ?? getenv('DB_PORT')     ?: '1433';
        $dbName   = $_ENV['DB_NAME']     ?? getenv('DB_NAME')     ?: 'sinarmas_integrated';
        $user     = $_ENV['DB_USER']     ?? getenv('DB_USER')     ?: 'sqladmin';
        $password = $_ENV['DB_PASSWORD'] ?? getenv('DB_PASSWORD') ?: '';

        $dsn = "sqlsrv:Server={$host},{$port};Database={$dbName};TrustServerCertificate=1;Encrypt=0";

        try {
            $pdo = new PDO($dsn, $user, $password, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                // Return native PHP types (int, float, bool) instead of strings
                PDO::SQLSRV_ATTR_FETCHES_NUMERIC_TYPE => true,
            ]);
            return $pdo;
        } catch (PDOException $e) {
            // Log the real error server-side, return a safe message to the client
            error_log('[DB] Connection failed: ' . $e->getMessage());
            http_response_code(503);
            header('Content-Type: application/json');
            echo json_encode([
                'success' => false,
                'message' => 'Database connection unavailable. Please try again later.',
            ]);
            exit;
        }
    }

    /**
     * Convenience: prepare + execute a statement with bound parameters.
     * Returns the PDOStatement on success.
     *
     * @param string $sql
     * @param array  $params  Associative or positional parameter array
     */
    public static function query(string $sql, array $params = []): \PDOStatement
    {
        $stmt = self::getInstance()->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    /**
     * Fetch a single row as an associative array, or null if not found.
     */
    public static function fetchOne(string $sql, array $params = []): ?array
    {
        $row = self::query($sql, $params)->fetch();
        return $row !== false ? $row : null;
    }

    /**
     * Fetch all rows as an array of associative arrays.
     */
    public static function fetchAll(string $sql, array $params = []): array
    {
        return self::query($sql, $params)->fetchAll();
    }

    /**
     * Execute a write statement (INSERT/UPDATE/DELETE).
     * Returns the number of affected rows.
     */
    public static function execute(string $sql, array $params = []): int
    {
        return self::query($sql, $params)->rowCount();
    }

    /**
     * Get the last inserted IDENTITY value via the driver-native API.
     * Note: SELECT SCOPE_IDENTITY() in a separate batch always returns NULL,
     * so the PDO driver method must be used instead.
     */
    public static function lastInsertId(): int
    {
        return (int) self::getInstance()->lastInsertId();
    }

    /**
     * Begin a transaction.
     */
    public static function beginTransaction(): void
    {
        self::getInstance()->beginTransaction();
    }

    /**
     * Commit the current transaction.
     */
    public static function commit(): void
    {
        self::getInstance()->commit();
    }

    /**
     * Roll back the current transaction.
     */
    public static function rollback(): void
    {
        self::getInstance()->rollBack();
    }
}
