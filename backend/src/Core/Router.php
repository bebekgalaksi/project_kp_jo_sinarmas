<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Router - Simple regex-based HTTP router.
 *
 * Usage (in route definition files):
 *
 *   $router->get('/api/users',          [UserController::class, 'index']);
 *   $router->post('/api/users',         [UserController::class, 'store']);
 *   $router->get('/api/users/{id}',     [UserController::class, 'show']);
 *   $router->put('/api/users/{id}',     [UserController::class, 'update']);
 *   $router->delete('/api/users/{id}',  [UserController::class, 'destroy']);
 *   $router->patch('/api/users/{id}/status', [UserController::class, 'updateStatus']);
 *
 * Route parameters ({id}) are extracted and placed in $request->routeParams.
 */
class Router
{
    /** @var array<int, array{method: string, pattern: string, paramNames: string[], handler: callable|array}> */
    private array $routes = [];

    private Request $request;

    public function __construct(Request $request)
    {
        $this->request = $request;
    }

    // -------------------------------------------------------------------------
    // Route registration methods
    // -------------------------------------------------------------------------

    public function get(string $path, array|callable $handler): void
    {
        $this->addRoute('GET', $path, $handler);
    }

    public function post(string $path, array|callable $handler): void
    {
        $this->addRoute('POST', $path, $handler);
    }

    public function put(string $path, array|callable $handler): void
    {
        $this->addRoute('PUT', $path, $handler);
    }

    public function patch(string $path, array|callable $handler): void
    {
        $this->addRoute('PATCH', $path, $handler);
    }

    public function delete(string $path, array|callable $handler): void
    {
        $this->addRoute('DELETE', $path, $handler);
    }

    // -------------------------------------------------------------------------
    // Dispatch
    // -------------------------------------------------------------------------

    public function dispatch(): void
    {
        $method = $this->request->getMethod();
        $path   = $this->request->getPath();

        foreach ($this->routes as $route) {
            if ($route['method'] !== $method) {
                continue;
            }

            if (preg_match($route['pattern'], $path, $matches)) {
                // Populate route params (e.g. {id} => '42')
                $params = [];
                foreach ($route['paramNames'] as $name) {
                    $params[$name] = $matches[$name] ?? null;
                }
                $this->request->routeParams = $params;

                // Invoke the handler
                $this->invoke($route['handler']);
                return;
            }
        }

        // No matching route found
        Response::error(
            "Route not found: {$method} {$path}",
            404
        );
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private function addRoute(string $method, string $path, array|callable $handler): void
    {
        [$pattern, $paramNames] = $this->compilePath($path);

        $this->routes[] = [
            'method'     => $method,
            'pattern'    => $pattern,
            'paramNames' => $paramNames,
            'handler'    => $handler,
        ];
    }

    /**
     * Convert a route path like /api/users/{id}/status
     * into a regex pattern and extract parameter names.
     *
     * @return array{0: string, 1: string[]}
     */
    private function compilePath(string $path): array
    {
        $paramNames = [];

        // Escape the path for use in a regex, then replace {param} placeholders
        $pattern = preg_replace_callback(
            '/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/',
            function (array $m) use (&$paramNames): string {
                $paramNames[] = $m[1];
                return '(?P<' . $m[1] . '>[^/]+)';
            },
            preg_quote($path, '#')
        );

        // preg_quote escapes { and } — undo that so our replacement works
        // (we already replaced them above, so just anchor the pattern)
        $pattern = '#^' . $pattern . '$#';

        return [$pattern, $paramNames];
    }

    /**
     * Invoke a handler.
     *
     * Supports:
     *   - [ClassName::class, 'method']  → instantiates class, calls method($request)
     *   - Closure / callable            → calls it with $request
     */
    private function invoke(array|callable $handler): void
    {
        if (is_array($handler) && count($handler) === 2) {
            [$class, $method] = $handler;
            $controller = new $class();
            $controller->$method($this->request);
        } elseif (is_callable($handler)) {
            $handler($this->request);
        } else {
            Response::error('Invalid route handler configuration.', 500);
        }
    }
}
