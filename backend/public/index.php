<?php

/**
 * Sinarmas Integrated System - PHP Front Controller
 * Single entry point for all API requests.
 * Apache rewrites all requests here via .htaccess.
 */

declare(strict_types=1);

// ---------------------------------------------------------------------------
// Bootstrap: Autoloader + Core
// ---------------------------------------------------------------------------
require_once __DIR__ . '/../vendor/autoload.php';

use App\Core\Cors;
use App\Core\Router;
use App\Core\Request;
use App\Core\Response;

// ---------------------------------------------------------------------------
// 0. Load .env file (Fallback if Apache SetEnv isn't working)
// ---------------------------------------------------------------------------
$envFile = __DIR__ . '/../.env';
if (file_exists($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if (empty($line) || str_starts_with($line, '#')) {
            continue;
        }
        $parts = explode('=', $line, 2);
        if (count($parts) === 2) {
            $name = trim($parts[0]);
            $value = trim($parts[1]);
            putenv("{$name}={$value}");
            $_ENV[$name] = $value;
        }
    }
} else {
    error_log('.env file not found at ' . $envFile);
}

// ---------------------------------------------------------------------------
// 1. Handle CORS (must be first — sets headers before any output)
// ---------------------------------------------------------------------------
Cors::handle();

// ---------------------------------------------------------------------------
// 2. Parse incoming request
// ---------------------------------------------------------------------------
$request = new Request();

// ---------------------------------------------------------------------------
// 3. Health check (no auth required)
// ---------------------------------------------------------------------------
if ($request->getPath() === '/health' && $request->getMethod() === 'GET') {
    Response::json([
        'status'  => 'ok',
        'service' => 'Sinarmas Integrated System (PHP)',
        'version' => '2.0.0',
        'php'     => PHP_VERSION,
        'time'    => date('Y-m-d H:i:s'),
    ]);
    exit;
}

// ---------------------------------------------------------------------------
// 4. React SPA fallback
//    Any path that does NOT start with /api or /static is the React frontend.
//    In production Apache serves frontend/dist/index.html directly; during
//    development Vite's dev server handles it. We only need this fallback if
//    Apache is serving the built React files from within this DocumentRoot.
// ---------------------------------------------------------------------------
$path = $request->getPath();

if (!str_starts_with($path, '/api') && !str_starts_with($path, '/static')) {
    
    // Check if the requested file exists in the frontend/dist directory
    $staticFilePath = __DIR__ . '/../../frontend/dist' . $path;
    if (file_exists($staticFilePath) && is_file($staticFilePath)) {
        $extension = pathinfo($staticFilePath, PATHINFO_EXTENSION);
        $mimeTypes = [
            'html' => 'text/html',
            'css' => 'text/css',
            'js' => 'application/javascript',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'svg' => 'image/svg+xml',
            'webp' => 'image/webp',
            'ico' => 'image/x-icon'
        ];
        
        $contentType = $mimeTypes[$extension] ?? 'application/octet-stream';
        header('Content-Type: ' . $contentType);
        readfile($staticFilePath);
        exit;
    }
    
    $spaIndex = __DIR__ . '/../../frontend/dist/index.html';
    if (file_exists($spaIndex)) {
        header('Content-Type: text/html; charset=UTF-8');
        readfile($spaIndex);
    } else {
        // During development (before `npm run build`), inform the developer.
        Response::json([
            'message' => 'React app not built yet. Run: cd frontend && npm run build',
            'hint'    => 'Or use the Vite dev server (npm run dev) on port 5173.',
        ], 200);
    }
    exit;
}

// ---------------------------------------------------------------------------
// 5. Route API requests
// ---------------------------------------------------------------------------
$router = new Router($request);

// --- Load route definitions ---
require_once __DIR__ . '/../src/routes/auth.php';
require_once __DIR__ . '/../src/routes/users.php';
require_once __DIR__ . '/../src/routes/fittowork.php';
require_once __DIR__ . '/../src/routes/inspeksi.php';

// --- Dispatch ---
$router->dispatch();
