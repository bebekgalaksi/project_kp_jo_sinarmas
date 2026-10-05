<?php

namespace App\Core;

class DocsController {
    /**
     * Base path the app is deployed under (e.g. "/fittowork", or "" at root).
     * Backend route prefix is always "/api" inside the app, so the public URL
     * of the OpenAPI spec is <base>/api/docs/openapi.json.
     */
    private static function basePath(): string {
        $base = (string) Env::get('APP_BASE_PATH', '');
        return rtrim($base, '/');
    }

    public static function renderSwaggerUI(): void {
        http_response_code(200);
        header('Content-Type: text/html; charset=utf-8');

        $apiBase = self::basePath() . '/api';        // e.g. /fittowork/api
        $docsUrl = $apiBase . '/docs/openapi.json';  // spec location
        $healthUrl = $apiBase . '/health';
        $appUrl = self::basePath() . '/';            // frontend root

        echo <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Sinarmas Integrated EHFS & FTW API Docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <link rel="icon" type="image/png" href="https://unpkg.com/swagger-ui-dist@5/favicon-32x32.png" sizes="32x32" />
    <style>
        body {
            margin: 0;
            padding: 0;
            background: #fafafa;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }
        .topbar {
            display: none !important;
        }
        .swagger-ui .info {
            margin: 30px 0 20px 0;
        }
        .custom-header {
            background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
            color: #fff;
            padding: 18px 32px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .custom-header h1 {
            margin: 0;
            font-size: 20px;
            font-weight: 700;
            letter-spacing: -0.5px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .custom-header .badge {
            background: #10b981;
            color: #fff;
            font-size: 11px;
            font-weight: 600;
            padding: 3px 9px;
            border-radius: 9999px;
            text-transform: uppercase;
        }
        .custom-header .nav-links a {
            color: #94a3b8;
            text-decoration: none;
            margin-left: 18px;
            font-size: 13px;
            transition: color 0.2s;
        }
        .custom-header .nav-links a:hover {
            color: #38bdf8;
        }
    </style>
</head>
<body>
    <header class="custom-header">
        <h1>
            <span>🛡️ Sinarmas EHFS & FTW API Docs</span>
            <span class="badge">PHP 8.3 & MSSQL</span>
        </h1>
        <div class="nav-links">
            <a href="{$appUrl}" target="_blank">Open Web App</a>
            <a href="{$healthUrl}" target="_blank">Health Check</a>
            <a href="{$docsUrl}" target="_blank">OpenAPI JSON</a>
        </div>
    </header>

    <div id="swagger-ui"></div>

    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
    <script>
        window.onload = () => {
            window.ui = SwaggerUIBundle({
                url: '{$docsUrl}',
                dom_id: '#swagger-ui',
                deepLinking: true,
                presets: [
                    SwaggerUIBundle.presets.apis,
                    SwaggerUIStandalonePreset
                ],
                plugins: [
                    SwaggerUIBundle.plugins.DownloadUrl
                ],
                layout: "BaseLayout",
                persistAuthorization: true,
                docExpansion: "list",
                filter: true
            });
        };
    </script>
</body>
</html>
HTML;
        exit;
    }

    public static function renderOpenApiJson(): void {
        // Public prefix under which the API is reachable (e.g. "/fittowork").
        // Spec paths are absolute within the app ("/api/..."), so the server
        // URL must be that deployment prefix (not a hard-coded host/port).
        $serverBase = self::basePath();

        $spec = [
            'openapi' => '3.0.3',
            'info' => [
                'title' => 'Sinarmas Fit to Work API',
                'description' => "Dokumentasi API resmi untuk Modul Fit to Work (FTW).\n\n**Autentikasi:** Gunakan token JWT Bearer pada tombol **Authorize** setelah login melalui endpoint `/api/auth/login`.",
                'version' => '2.1.0'
            ],
            'servers' => [
                [
                    'url' => $serverBase,
                    'description' => 'Current Server'
                ]
            ],
            'components' => [
                'securitySchemes' => [
                    'BearerAuth' => [
                        'type' => 'http',
                        'scheme' => 'bearer',
                        'bearerFormat' => 'JWT',
                        'description' => 'Masukkan token JWT dari POST /api/auth/login'
                    ]
                ]
            ],
            'tags' => [
                ['name' => 'System', 'description' => 'Health check dan status backend'],
                ['name' => 'Auth', 'description' => 'Autentikasi, login, profil, dan ganti password'],
                ['name' => 'Users (Admin)', 'description' => 'Manajemen data user dan role'],
                ['name' => 'Fit to Work - Lookups', 'description' => 'Data master lookup formulir FTW'],
                ['name' => 'Fit to Work - Pekerja', 'description' => 'Manajemen data pekerja'],
                ['name' => 'Fit to Work - Kesehatan', 'description' => 'Pemeriksaan kesehatan pekerja (bisa berkali-kali dengan timestamp)'],
                ['name' => 'Fit to Work - Rekap', 'description' => 'Rekapitulasi dan summary status pekerja']
            ],
            'paths' => [
                '/health' => [
                    'get' => [
                        'tags' => ['System'],
                        'summary' => 'Health check backend',
                        'responses' => [
                            '200' => [
                                'description' => 'Server OK',
                                'content' => [
                                    'application/json' => [
                                        'example' => ['status' => 'ok', 'message' => 'Backend is running gracefully.']
                                    ]
                                ]
                            ]
                        ]
                    ]
                ],
                '/api/auth/login' => [
                    'post' => [
                        'tags' => ['Auth'],
                        'summary' => 'Login user',
                        'requestBody' => [
                            'required' => true,
                            'content' => [
                                'application/json' => [
                                    'schema' => [
                                        'type' => 'object',
                                        'required' => ['nama_lengkap', 'password'],
                                        'properties' => [
                                            'nama_lengkap' => ['type' => 'string', 'example' => 'master'],
                                            'password' => ['type' => 'string', 'example' => 'kucing']
                                        ]
                                    ]
                                ]
                            ]
                        ],
                        'responses' => [
                            '200' => ['description' => 'Login berhasil'],
                            '401' => ['description' => 'Kredensial salah']
                        ]
                    ]
                ],
                '/api/auth/me' => [
                    'get' => [
                        'tags' => ['Auth'],
                        'summary' => 'Get profil user login aktif',
                        'security' => [['BearerAuth' => []]],
                        'responses' => ['200' => ['description' => 'Data user']]
                    ]
                ],
                '/api/fittowork/pekerja' => [
                    'get' => [
                        'tags' => ['Fit to Work - Pekerja'],
                        'summary' => 'List data pekerja (termasuk total_kesehatan & status)',
                        'security' => [['BearerAuth' => []]],
                        'responses' => ['200' => ['description' => 'Daftar pekerja']]
                    ],
                    'post' => [
                        'tags' => ['Fit to Work - Pekerja'],
                        'summary' => 'Tambah pekerja baru',
                        'security' => [['BearerAuth' => []]],
                        'responses' => ['201' => ['description' => 'Pekerja dibuat']]
                    ]
                ],
                '/api/fittowork/pekerja/template' => [
                    'get' => [
                        'tags' => ['Fit to Work - Pekerja'],
                        'summary' => 'Download template import pekerja (Vendor / Karyawan)',
                        'security' => [['BearerAuth' => []]],
                        'parameters' => [
                            ['name' => 'tipe', 'in' => 'query', 'required' => true, 'schema' => ['type' => 'string', 'enum' => ['vendor', 'karyawan']]]
                        ],
                        'responses' => [
                            '200' => ['description' => 'File .xlsx (Template_Import_Pekerja_[Vendor|Karyawan]_[tanggal].xlsx)'],
                            '400' => ['description' => "Parameter tipe wajib 'vendor' atau 'karyawan'"]
                        ]
                    ]
                ],
                '/api/fittowork/kesehatan' => [
                    'get' => [
                        'tags' => ['Fit to Work - Kesehatan'],
                        'summary' => 'List seluruh riwayat pemeriksaan kesehatan',
                        'security' => [['BearerAuth' => []]],
                        'responses' => ['200' => ['description' => 'Daftar pemeriksaan']]
                    ],
                    'post' => [
                        'tags' => ['Fit to Work - Kesehatan'],
                        'summary' => 'Input pemeriksaan kesehatan (bisa berkali-kali & memiliki waktu)',
                        'security' => [['BearerAuth' => []]],
                        'requestBody' => [
                            'required' => true,
                            'content' => [
                                'application/json' => [
                                    'schema' => [
                                        'type' => 'object',
                                        'required' => ['pekerja_id', 'status_kondisi'],
                                        'properties' => [
                                            'pekerja_id' => ['type' => 'integer', 'example' => 1],
                                            'submitted_at' => ['type' => 'string', 'format' => 'date-time', 'example' => '2026-09-01 08:30:00'],
                                            'status_kondisi' => ['type' => 'string', 'enum' => ['FIT', 'UNFIT'], 'example' => 'FIT'],
                                            'tekanan_darah' => ['type' => 'string', 'example' => '120/80'],
                                            'suhu' => ['type' => 'number', 'example' => 36.5],
                                            'nadi' => ['type' => 'integer', 'example' => 80],
                                            'spo2' => ['type' => 'integer', 'example' => 98],
                                            'romberg_test' => ['type' => 'string', 'example' => 'Negatif'],
                                            'penyakit_sekarang' => ['type' => 'string', 'example' => '-'],
                                            'riwayat_penyakit' => ['type' => 'string', 'example' => '-'],
                                            'petugas_medis' => ['type' => 'string', 'example' => 'master']
                                        ]
                                    ]
                                ]
                            ]
                        ],
                        'responses' => ['201' => ['description' => 'Pemeriksaan tersimpan']]
                    ]
                ],
                '/api/fittowork/kesehatan/pekerja/{pekerjaId}' => [
                    'get' => [
                        'tags' => ['Fit to Work - Kesehatan'],
                        'summary' => 'Get semua riwayat pemeriksaan untuk pekerja tertentu',
                        'security' => [['BearerAuth' => []]],
                        'parameters' => [
                            ['name' => 'pekerjaId', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]
                        ],
                        'responses' => ['200' => ['description' => 'Riwayat pemeriksaan pekerja']]
                    ]
                ],
                '/api/fittowork/kesehatan/{id}' => [
                    'put' => [
                        'tags' => ['Fit to Work - Kesehatan'],
                        'summary' => 'Update data pemeriksaan kesehatan',
                        'security' => [['BearerAuth' => []]],
                        'parameters' => [['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]],
                        'responses' => ['200' => ['description' => 'Pemeriksaan diupdate']]
                    ],
                    'delete' => [
                        'tags' => ['Fit to Work - Kesehatan'],
                        'summary' => 'Hapus data pemeriksaan kesehatan dari riwayat',
                        'security' => [['BearerAuth' => []]],
                        'parameters' => [['name' => 'id', 'in' => 'path', 'required' => true, 'schema' => ['type' => 'integer']]],
                        'responses' => ['200' => ['description' => 'Pemeriksaan dihapus']]
                    ]
                ],
                '/api/fittowork/rekap' => [
                    'get' => [
                        'tags' => ['Fit to Work - Rekap'],
                        'summary' => 'Rekap data kesehatan pekerja berdasar waktu pemeriksaan',
                        'security' => [['BearerAuth' => []]],
                        'responses' => ['200' => ['description' => 'Data rekap']]
                    ]
                ],
                '/api/fittowork/rekap/export' => [
                    'get' => [
                        'tags' => ['Fit to Work - Rekap'],
                        'summary' => 'Export rekap kondisi pekerja ke Excel (berdasarkan filter aktif)',
                        'security' => [['BearerAuth' => []]],
                        'parameters' => [
                            ['name' => 'status_kondisi', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string', 'enum' => ['FIT', 'UNFIT', 'MONITOR', 'BELUM_DIPERIKSA']]],
                            ['name' => 'asal_nama', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']],
                            ['name' => 'vendor_nama', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']],
                            ['name' => 'karyawan_tipe', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']],
                            ['name' => 'tanggal_dari', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string', 'format' => 'date']],
                            ['name' => 'tanggal_sampai', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string', 'format' => 'date']],
                            ['name' => 'search', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']]
                        ],
                        'responses' => [
                            '200' => ['description' => 'File .xlsx (Rekap_Kondisi_Pekerja_[tanggal_jam].xlsx)'],
                            '413' => ['description' => 'Data terlalu besar untuk diekspor sekaligus']
                        ]
                    ]
                ],
                '/api/fittowork/rekap/export-kartu' => [
                    'get' => [
                        'tags' => ['Fit to Work - Rekap'],
                        'summary' => 'Export rekap sebagai kumpulan kartu kesehatan pekerja ke Excel (maks 2.000 kartu)',
                        'security' => [['BearerAuth' => []]],
                        'parameters' => [
                            ['name' => 'status_kondisi', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string', 'enum' => ['FIT', 'UNFIT', 'MONITOR', 'BELUM_DIPERIKSA']]],
                            ['name' => 'asal_nama', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']],
                            ['name' => 'vendor_nama', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']],
                            ['name' => 'karyawan_tipe', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']],
                            ['name' => 'tanggal_dari', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string', 'format' => 'date']],
                            ['name' => 'tanggal_sampai', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string', 'format' => 'date']],
                            ['name' => 'search', 'in' => 'query', 'required' => false, 'schema' => ['type' => 'string']]
                        ],
                        'responses' => [
                            '200' => ['description' => 'File .xlsx (Kartu_Kesehatan_Pekerja_[tanggal_jam].xlsx)'],
                            '413' => ['description' => 'Data terlalu banyak untuk export kartu (maks 2.000)']
                        ]
                    ]
                ]
            ]
        ];

        Response::json($spec);
    }
}
