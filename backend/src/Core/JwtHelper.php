<?php

declare(strict_types=1);

namespace App\Core;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Firebase\JWT\ExpiredException;
use Firebase\JWT\SignatureInvalidException;
use Firebase\JWT\BeforeValidException;

/**
 * JwtHelper - JWT encode / decode using firebase/php-jwt.
 *
 * Configuration via environment variables:
 *   JWT_SECRET_KEY            - Signing secret (required)
 *   JWT_ALGORITHM             - Algorithm (default: HS256)
 *   JWT_ACCESS_EXPIRE_MINUTES - Token TTL in minutes (default: 480 = 8 hours)
 */
class JwtHelper
{
    private static function secret(): string
    {
        $secret = $_ENV['JWT_SECRET_KEY'] ?? getenv('JWT_SECRET_KEY') ?: 'sinarmas_super_secret_jwt_key_2026_integrated';
        return $secret;
    }

    private static function algorithm(): string
    {
        return $_ENV['JWT_ALGORITHM'] ?? getenv('JWT_ALGORITHM') ?: 'HS256';
    }

    private static function ttlMinutes(): int
    {
        return (int) ($_ENV['JWT_ACCESS_EXPIRE_MINUTES'] ?? getenv('JWT_ACCESS_EXPIRE_MINUTES') ?: 480);
    }

    /**
     * Create a signed JWT token for a given user payload.
     *
     * @param array $payload  Data to embed in the token (e.g. user_id, roles)
     * @return string         Signed JWT string
     */
    public static function encode(array $payload): string
    {
        $now = time();
        $claims = array_merge($payload, [
            'iat' => $now,
            'nbf' => $now,
            'exp' => $now + (self::ttlMinutes() * 60),
        ]);

        return JWT::encode($claims, self::secret(), self::algorithm());
    }

    /**
     * Decode and verify a JWT token.
     *
     * @param string $token   Raw JWT string
     * @return array|null     Decoded payload as associative array, or null on failure
     */
    public static function decode(string $token): ?array
    {
        try {
            $decoded = JWT::decode($token, new Key(self::secret(), self::algorithm()));
            // Convert stdClass to array recursively
            return json_decode(json_encode($decoded), true);
        } catch (ExpiredException) {
            return null; // Token expired
        } catch (SignatureInvalidException) {
            return null; // Tampered token
        } catch (BeforeValidException) {
            return null; // Not yet valid
        } catch (\Exception) {
            return null; // Any other failure
        }
    }

    /**
     * Decode a token and return the payload, or send a 401 response and exit.
     *
     * @param string $token
     * @return array  Decoded payload
     */
    public static function decodeOrFail(string $token): array
    {
        $payload = self::decode($token);
        if ($payload === null) {
            Response::unauthorized('Token is invalid or has expired.');
        }
        return $payload;
    }
}
