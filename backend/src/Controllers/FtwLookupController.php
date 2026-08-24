<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Middleware\AuthMiddleware;
use App\Models\FtwModels;

class FtwLookupController
{
    private FtwModels $ftwModels;

    public function __construct()
    {
        $this->ftwModels = new FtwModels();
    }

    public function getAsal(Request $request): void
    {
        AuthMiddleware::requireFtwAccess($request);
        Response::json($this->ftwModels->getLookupData('ftw_asal'));
    }

    public function getKaryawan(Request $request): void
    {
        AuthMiddleware::requireFtwAccess($request);
        Response::json($this->ftwModels->getLookupData('ftw_karyawan'));
    }

    public function getVendor(Request $request): void
    {
        AuthMiddleware::requireFtwAccess($request);
        Response::json($this->ftwModels->getLookupData('ftw_vendor'));
    }

    public function getPekerjaan(Request $request): void
    {
        AuthMiddleware::requireFtwAccess($request);
        Response::json($this->ftwModels->getLookupData('ftw_pekerjaan'));
    }
}
