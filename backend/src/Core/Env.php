<?php

namespace App\Core;

use Dotenv\Dotenv;

class Env {
    private static bool $loaded = false;

    /**
     * Load environment variables from .env file using vlucas/phpdotenv
     */
    public static function load(?string $dir = null): void {
        if (self::$loaded && $dir === null) {
            return;
        }

        $searchDirs = $dir !== null ? [$dir] : [
            dirname(__DIR__, 2), // e.g. /app or c:/apps/backend
            dirname(__DIR__, 3), // root project dir if any
            getcwd() ?: '',
        ];

        foreach ($searchDirs as $path) {
            if ($path && file_exists($path . '/.env')) {
                try {
                    $dotenv = Dotenv::createUnsafeImmutable($path);
                    $dotenv->safeLoad();
                    self::$loaded = true;
                    return;
                } catch (\Throwable $e) {
                    error_log("Failed loading .env from {$path}: " . $e->getMessage());
                }
            }
        }
    }

    /**
     * Get environment variable value with fallbacks across $_ENV, $_SERVER, and getenv()
     */
    public static function get(string $key, mixed $default = null): mixed {
        if (!self::$loaded) {
            self::load();
        }

        if (array_key_exists($key, $_ENV) && $_ENV[$key] !== null && $_ENV[$key] !== '') {
            return $_ENV[$key];
        }

        if (array_key_exists($key, $_SERVER) && $_SERVER[$key] !== null && $_SERVER[$key] !== '') {
            return $_SERVER[$key];
        }

        $envVal = getenv($key);
        if ($envVal !== false && $envVal !== '') {
            return $envVal;
        }

        return $default;
    }
}
