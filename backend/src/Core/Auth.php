<?php

namespace App\Core;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Firebase\JWT\ExpiredException;
use Exception;

class Auth {
    public static function getSecretKey(): string {
        // No hard-coded fallback: a missing/empty secret must fail loudly,
        // otherwise the app would silently sign tokens with a public value.
        $secret = Env::get('JWT_SECRET_KEY') ?: Env::get('SECRET_KEY');
        if (!is_string($secret) || trim($secret) === '') {
            throw new \RuntimeException(
                'JWT_SECRET_KEY is not configured. Set it in the backend .env file.'
            );
        }
        return $secret;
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
        // Resolve the secret OUTSIDE the try block: a configuration error must
        // surface as a server error, not be masked as "invalid token" (401).
        $secret = self::getSecretKey();

        try {
            $decoded = JWT::decode($token, new Key($secret, self::getAlgorithm()));
            return (array)$decoded;
        } catch (ExpiredException $e) {
            Response::unauthorized("Token autentikasi telah kedaluwarsa.");
        } catch (Exception $e) {
            Response::unauthorized("Token autentikasi tidak valid.");
        }
        return [];
    }

    public static function hashPassword(string $plain): string {
        return password_hash($plain, PASSWORD_DEFAULT);
    }

    public static function verifyPassword(string $plain, string $stored): bool {
        if (password_verify($plain, $stored)) {
            return true;
        }
        // Fallback for legacy plain text passwords in database (timing-attack safe)
        return hash_equals($stored, $plain);
    }
}
