<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Response - JSON response helper.
 *
 * Centralises HTTP response formatting so every endpoint returns a
 * consistent envelope:
 *
 *   Success:  { "success": true,  "data": ...,    "message": "..." }
 *   Error:    { "success": false, "message": "...", "errors": [...] }
 */
class Response
{
    /**
     * Send a generic JSON response and terminate execution.
     *
     * @param mixed $data       Response body (will be JSON-encoded)
     * @param int   $statusCode HTTP status code
     */
    public static function json(mixed $data, int $statusCode = 200): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    /**
     * Send a success response.
     *
     * @param mixed  $data       The payload to return
     * @param string $message    Human-readable message
     * @param int    $statusCode HTTP status (default 200)
     */
    public static function success(mixed $data = null, string $message = 'Success', int $statusCode = 200): void
    {
        $body = ['success' => true, 'message' => $message];
        if ($data !== null) {
            $body['data'] = $data;
        }
        self::json($body, $statusCode);
    }

    /**
     * Send a 201 Created response.
     *
     * @param mixed  $data    The newly created resource
     * @param string $message Human-readable message
     */
    public static function created(mixed $data = null, string $message = 'Created successfully'): void
    {
        self::success($data, $message, 201);
    }

    /**
     * Send an error response.
     *
     * @param string     $message    Human-readable error message
     * @param int        $statusCode HTTP status code (default 400)
     * @param array|null $errors     Optional field-level validation errors
     */
    public static function error(string $message, int $statusCode = 400, ?array $errors = null): void
    {
        $body = ['success' => false, 'message' => $message];
        if ($errors !== null) {
            $body['errors'] = $errors;
        }
        self::json($body, $statusCode);
    }

    /**
     * 401 Unauthorized.
     */
    public static function unauthorized(string $message = 'Unauthorized'): void
    {
        self::error($message, 401);
    }

    /**
     * 403 Forbidden.
     */
    public static function forbidden(string $message = 'Forbidden: insufficient permissions'): void
    {
        self::error($message, 403);
    }

    /**
     * 404 Not Found.
     */
    public static function notFound(string $message = 'Resource not found'): void
    {
        self::error($message, 404);
    }

    /**
     * 422 Unprocessable Entity (validation failure).
     *
     * @param array $errors Field-level errors, e.g. ['email' => 'Invalid format']
     */
    public static function validationError(array $errors, string $message = 'Validation failed'): void
    {
        self::error($message, 422, $errors);
    }

    /**
     * 204 No Content (used for successful DELETEs with no body).
     */
    public static function noContent(): void
    {
        http_response_code(204);
        exit;
    }
}
