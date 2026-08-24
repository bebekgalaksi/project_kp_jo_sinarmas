<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Request - Incoming HTTP request wrapper.
 *
 * Provides clean access to:
 *   - HTTP method
 *   - URL path (without query string)
 *   - Query parameters ($_GET)
 *   - JSON body (parsed from php://input)
 *   - Form data ($_POST)
 *   - Uploaded files ($_FILES)
 *   - Headers
 *   - Route parameters (populated by Router)
 */
class Request
{
    private string $method;
    private string $path;
    private array  $queryParams;
    private array  $body;
    private array  $files;
    private array  $headers;

    /** Route parameters extracted by the Router (e.g. ['id' => '42']) */
    public array $routeParams = [];

    public function __construct()
    {
        $this->method      = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $this->path        = $this->parsePath();
        $this->queryParams = $_GET ?? [];
        $this->body        = $this->parseBody();
        $this->files       = $_FILES ?? [];
        $this->headers     = $this->parseHeaders();
    }

    // -------------------------------------------------------------------------
    // Accessors
    // -------------------------------------------------------------------------

    public function getMethod(): string
    {
        return $this->method;
    }

    public function getPath(): string
    {
        return $this->path;
    }

    /**
     * Get a single query parameter value, or $default if not present.
     */
    public function query(string $key, mixed $default = null): mixed
    {
        return $this->queryParams[$key] ?? $default;
    }

    /**
     * Get all query parameters.
     */
    public function queryAll(): array
    {
        return $this->queryParams;
    }

    /**
     * Get a value from the parsed JSON body or form data.
     */
    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $default;
    }

    /**
     * Get the full parsed body array.
     */
    public function all(): array
    {
        return $this->body;
    }

    /**
     * Get a specific uploaded file entry from $_FILES.
     */
    public function file(string $key): ?array
    {
        return $this->files[$key] ?? null;
    }

    /**
     * Get all uploaded files.
     */
    public function files(): array
    {
        return $this->files;
    }

    /**
     * Get a request header value (case-insensitive).
     */
    public function header(string $name, ?string $default = null): ?string
    {
        $normalized = strtolower(str_replace('_', '-', $name));
        return $this->headers[$normalized] ?? $default;
    }

    /**
     * Get the Bearer token from the Authorization header, or null.
     */
    public function bearerToken(): ?string
    {
        $auth = $this->header('authorization');
        if ($auth && str_starts_with($auth, 'Bearer ')) {
            return substr($auth, 7);
        }
        return null;
    }

    /**
     * Get a route parameter (populated by Router after path matching).
     */
    public function param(string $key, mixed $default = null): mixed
    {
        return $this->routeParams[$key] ?? $default;
    }

    /**
     * Check if the request expects JSON (Accept or Content-Type header).
     */
    public function isJson(): bool
    {
        $contentType = $this->header('content-type', '');
        $accept      = $this->header('accept', '');
        return str_contains($contentType, 'application/json')
            || str_contains($accept, 'application/json');
    }

    /**
     * Check if the request is a multipart form (file upload).
     */
    public function isMultipart(): bool
    {
        $contentType = $this->header('content-type', '');
        return str_contains($contentType, 'multipart/form-data');
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private function parsePath(): string
    {
        $uri = $_SERVER['REQUEST_URI'] ?? '/';
        // Strip query string
        $path = parse_url($uri, PHP_URL_PATH);
        // Normalize: remove trailing slash (except root)
        return rtrim($path ?: '/', '/') ?: '/';
    }

    private function parseBody(): array
    {
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';

        // JSON body
        if (str_contains($contentType, 'application/json')) {
            $raw = file_get_contents('php://input');
            if (!empty($raw)) {
                $decoded = json_decode($raw, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    return $decoded;
                }
            }
            return [];
        }

        // Multipart / form-urlencoded: use $_POST
        return $_POST ?? [];
    }

    private function parseHeaders(): array
    {
        $headers = [];

        if (function_exists('getallheaders')) {
            foreach (getallheaders() as $name => $value) {
                $headers[strtolower(str_replace('_', '-', $name))] = $value;
            }
        } else {
            // Fallback: read from $_SERVER
            foreach ($_SERVER as $key => $value) {
                if (str_starts_with($key, 'HTTP_')) {
                    $name = strtolower(str_replace('_', '-', substr($key, 5)));
                    $headers[$name] = $value;
                }
            }
            if (isset($_SERVER['CONTENT_TYPE'])) {
                $headers['content-type'] = $_SERVER['CONTENT_TYPE'];
            }
            if (isset($_SERVER['CONTENT_LENGTH'])) {
                $headers['content-length'] = $_SERVER['CONTENT_LENGTH'];
            }
        }

        return $headers;
    }
}
