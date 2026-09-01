<?php

namespace App\Core;

class Request {
    private array $queryParams;
    private array $bodyParams;
    private array $files;
    private array $headers;

    public function __construct() {
        $this->queryParams = $_GET;
        $this->files = $_FILES;
        $this->headers = $this->extractHeaders();
        $this->bodyParams = $this->parseBody();
    }

    private function extractHeaders(): array {
        $headers = [];
        if (function_exists('getallheaders')) {
            $all = getallheaders();
            if (is_array($all)) {
                foreach ($all as $key => $value) {
                    $headers[strtolower($key)] = $value;
                }
            }
        }
        foreach ($_SERVER as $key => $value) {
            if (str_starts_with($key, 'HTTP_')) {
                $name = str_replace('_', '-', strtolower(substr($key, 5)));
                $headers[$name] = $value;
            } elseif (in_array($key, ['CONTENT_TYPE', 'CONTENT_LENGTH', 'REDIRECT_HTTP_AUTHORIZATION'])) {
                $name = str_replace(['redirect_', '_'], ['', '-'], strtolower($key));
                $headers[$name] = $value;
            }
        }
        return $headers;
    }

    private function parseBody(): array {
        $contentType = $this->getHeader('content-type', '');
        if (str_contains($contentType, 'application/json')) {
            $input = file_get_contents('php://input');
            $data = json_decode($input, true);
            return is_array($data) ? $data : [];
        }

        if ($_POST) {
            return $_POST;
        }

        // For PUT/PATCH/DELETE with form-urlencoded or multipart
        $input = file_get_contents('php://input');
        if (!empty($input)) {
            $data = json_decode($input, true);
            if (is_array($data)) {
                return $data;
            }
            parse_str($input, $parsed);
            return is_array($parsed) ? $parsed : [];
        }

        return [];
    }

    public function getHeader(string $name, ?string $default = null): ?string {
        $normalized = strtolower($name);
        return $this->headers[$normalized] ?? $default;
    }

    public function getQuery(?string $key = null, $default = null) {
        if ($key === null) {
            return $this->queryParams;
        }
        return $this->queryParams[$key] ?? $default;
    }

    public function getBody(?string $key = null, $default = null) {
        if ($key === null) {
            return $this->bodyParams;
        }
        return $this->bodyParams[$key] ?? $default;
    }

    public function getFile(string $key): ?array {
        return $this->files[$key] ?? null;
    }

    public function all(): array {
        return array_merge($this->queryParams, $this->bodyParams);
    }
}
