<?php

namespace App\Core;

class Response {
    public static function json($data, int $statusCode = 200): void {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $statusCode = 400, string $errorCode = 'ERR_BAD_REQUEST', $details = null): void {
        $payload = [
            'success' => false,
            'error' => [
                'code' => $errorCode,
                'message' => $message
            ]
        ];
        if ($details !== null) {
            $payload['error']['details'] = $details;
        }
        self::json($payload, $statusCode);
    }

    public static function notFound(string $resource = "Data"): void {
        self::error("{$resource} tidak ditemukan.", 404, 'ERR_NOT_FOUND');
    }

    public static function unauthorized(string $message = "Autentikasi diperlukan atau tidak valid."): void {
        self::error($message, 401, 'ERR_UNAUTHORIZED');
    }

    public static function forbidden(string $message = "Anda tidak memiliki akses ke sumber daya ini."): void {
        self::error($message, 403, 'ERR_FORBIDDEN');
    }

    public static function conflict(string $message = "Data sudah ada atau mengalami konflik."): void {
        self::error($message, 409, 'ERR_CONFLICT');
    }

    public static function validation(string $message = "Validasi input gagal.", $details = null): void {
        self::error($message, 422, 'ERR_VALIDATION_FAILED', $details);
    }
}
