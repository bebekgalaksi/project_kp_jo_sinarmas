<?php

namespace App\Core;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Firebase\JWT\ExpiredException;
use Exception;

class Auth {
    public static function getSecretKey(): string {
        return Env::get('SECRET_KEY') ?: (Env::get('JWT_SECRET_KEY') ?: 'sinarmas_super_secret_jwt_key_2026_integrated');
    }

    public static function getAlgorithm(): string {
        return 'HS256';
    }

    public static function createAccessToken($subject, ?int $expiresMinutes = null, array $customClaims = []): string {
        $expiresMinutes = $expiresMinutes ?? (int)Env::get('JWT_ACCESS_EXPIRE_MINUTES', 480);
        $issuedAt = time();
        $expire = $issuedAt + ($expiresMinutes * 60);

        $payload = array_merge([
            'iat' => $issuedAt,
            'exp' => $expire,
            'sub' => (string)$subject
        ], $customClaims);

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

    public static function verifyPassword(string $plain, string $stored): bool {
        return password_verify($plain, $stored) || $plain === $stored;
    }
}
