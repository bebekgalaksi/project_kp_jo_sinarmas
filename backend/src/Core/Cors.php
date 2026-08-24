<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Cors - Cross-Origin Resource Sharing handler.
 *
 * Must be called before any output is sent.
 * Allows requests from the React SPA (Vite dev server on :5173 and production).
 *
 * Configuration via environment variables:
 *   CORS_ALLOWED_ORIGINS  - Comma-separated list of allowed origins.
 *                           Defaults to "*" (all origins).
 *                           Example: "http://localhost:5173,https://yourdomain.com"
 */
class Cors
{
    /**
     * Set CORS headers and handle preflight OPTIONS requests.
     * Call this at the very top of index.php.
     */
    public static function handle(): void
    {
        $allowedOrigins = self::getAllowedOrigins();
        $origin         = $_SERVER['HTTP_ORIGIN'] ?? '';

        // Determine the value for Access-Control-Allow-Origin
        if (in_array('*', $allowedOrigins, true)) {
            // Wildcard: allow all origins
            // Note: credentials cannot be used with wildcard; for dev convenience only.
            header('Access-Control-Allow-Origin: *');
        } elseif ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
            // Specific origin matched
            header("Access-Control-Allow-Origin: {$origin}");
            header('Vary: Origin');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, Accept, X-Requested-With');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Max-Age: 86400'); // Cache preflight for 24 hours

        // Handle preflight request — respond immediately with 204 No Content
        if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }

    /**
     * Parse CORS_ALLOWED_ORIGINS env variable into an array.
     *
     * @return string[]
     */
    private static function getAllowedOrigins(): array
    {
        $raw = $_ENV['CORS_ALLOWED_ORIGINS'] ?? getenv('CORS_ALLOWED_ORIGINS') ?: '*';
        return array_map('trim', explode(',', $raw));
    }
}
