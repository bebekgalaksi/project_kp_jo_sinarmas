<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Middleware\AuthMiddleware;
use App\Models\FtwModels;

class FtwRekapController
{
    private FtwModels $ftwModels;

    public function __construct()
    {
        $this->ftwModels = new FtwModels();
    }

    public function index(Request $request): void
    {
        AuthMiddleware::requireFtwMedisOrEhfs($request);
        
        // Recap of ALL workers (LEFT JOIN health data) — mirrors old API contract
        $rekap = $this->ftwModels->getRekapList();
        
        Response::json($rekap);
    }

    public function summary(Request $request): void
    {
        AuthMiddleware::requireFtwMedisOrEhfs($request);
        
        // Can be 'daily' or 'monthly'
        $period = $request->query('period', 'daily');
        if (!in_array($period, ['daily', 'monthly'], true)) {
            $period = 'daily';
        }

        $summary = $this->ftwModels->getRekapSummary($period);
        
        Response::json($summary);
    }
}
