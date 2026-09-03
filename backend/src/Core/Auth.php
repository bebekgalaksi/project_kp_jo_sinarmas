<?php

namespace App\Core;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Firebase\JWT\ExpiredException;
use Exception;

class Auth {
    public static function getSecretKey(): string {
        return getenv('SECRET_KEY') ?: (getenv('JWT_SECRET_KEY') ?: 'sinarmas_super_secret_jwt_key_2026_integrated');
    }

    public static function getAlgorithm(): string {
        return 'HS256';
    }

    public static function createAccessToken($subject, int $expiresMinutes = 480): string {
        $issuedAt = time();
        $expire = $issuedAt + ($expiresMinutes * 60);

        $payload = [
            'iat' => $issuedAt,
            'exp' => $expire,
            'sub' => (string)$subject
        ];

        return JWT::encode($payload, self::getSecretKey(), self::getAlgorithm());
    }

    public static function verifyAccessToken(string $token): array {
        try {
            $decoded = JWT::decode($token, new Key(self::getSecretKey(), self::getAlgorithm()));
            return (array)$decoded;
        } catch (ExpiredException $e) {
            Response::unauthorized("Token autentikasi telah kedaluwarsa.");
        } catch (Exception $e) {
            Response::unauthorized("Token autentikasi tidak valid.");
        }
        return [];
    }

    public static function hashPassword(string $plain): string {
        return password_hash($plain, PASSWORD_BCRYPT);
    }

    public static function verifyPassword(string $plain, string $stored): bool {
        // 1. If stored is a valid hash (e.g. Bcrypt), verify via password_verify
        if (password_verify($plain, $stored)) {
            return true;
        }

        // 2. Backward compatibility: if stored is legacy plaintext
        if (hash_equals($stored, $plain)) {
            return true;
        }

        return false;
    }

    public static function needsRehash(string $stored): bool {
        return password_needs_rehash($stored, PASSWORD_BCRYPT);
    }
}
