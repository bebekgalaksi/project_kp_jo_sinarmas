<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Response;

/**
 * FileUpload - Handles multipart file uploads for inspeksi_temuan evidence photos.
 *
 * Mirrors the upload logic in the FastAPI maintenance_service.py.
 *
 * Upload directory is relative to the backend root, configurable via
 * the UPLOAD_DIR environment variable (default: inspeksi_temuan).
 */
class FileUpload
{
    /** Allowed MIME types for evidence photos */
    private const ALLOWED_MIME_TYPES = [
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/gif',
        'image/webp',
    ];

    /** Maximum file size: 10MB (in bytes) */
    private const MAX_SIZE_BYTES = 10 * 1024 * 1024;

    /**
     * Save an uploaded file from $_FILES to the upload directory.
     *
     * @param array  $fileEntry   Single entry from $_FILES (e.g. $_FILES['bukti_gambar'])
     * @param string $prefix      Filename prefix (e.g. 'temuan', 'maintenance')
     * @return string             The saved filename (e.g. 'temuan_a3f9b2.jpg')
     */
    public static function save(array $fileEntry, string $prefix = 'file'): string
    {
        // Validate upload error
        if ($fileEntry['error'] !== UPLOAD_ERR_OK) {
            Response::error(
                'File upload error: ' . self::uploadErrorMessage($fileEntry['error']),
                400
            );
        }

        // Validate file size
        if ($fileEntry['size'] > self::MAX_SIZE_BYTES) {
            Response::error('File size exceeds maximum allowed (10MB).', 400);
        }

        // Validate MIME type
        $finfo    = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $fileEntry['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mimeType, self::ALLOWED_MIME_TYPES, true)) {
            Response::error(
                'Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.',
                400
            );
        }

        // Determine extension
        $extension = self::mimeToExtension($mimeType);

        // Generate unique filename: prefix_<6-char hex>.ext
        $uniqueSuffix = bin2hex(random_bytes(3)); // 6 hex chars
        $filename     = "{$prefix}_{$uniqueSuffix}.{$extension}";

        // Resolve upload directory
        $uploadDir = self::uploadDir();
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }

        $destination = $uploadDir . DIRECTORY_SEPARATOR . $filename;

        if (!move_uploaded_file($fileEntry['tmp_name'], $destination)) {
            error_log("[FileUpload] Failed to move file to: {$destination}");
            Response::error('Failed to save uploaded file.', 500);
        }

        return $filename;
    }

    /**
     * Delete a previously uploaded file by its filename.
     *
     * @param string $filename  Just the filename (not full path)
     */
    public static function delete(string $filename): void
    {
        if (empty($filename)) {
            return;
        }

        $path = self::uploadDir() . DIRECTORY_SEPARATOR . $filename;

        if (file_exists($path)) {
            unlink($path);
        }
    }

    /**
     * Get the absolute path to the upload directory.
     */
    public static function uploadDir(): string
    {
        $dir = getenv('UPLOAD_DIR') ?: 'inspeksi_temuan';

        // If relative path, resolve relative to the backend root (one level above /public)
        if (!str_starts_with($dir, '/')) {
            $backendRoot = dirname(__DIR__, 2); // backend/src/Helpers → backend/
            $dir = $backendRoot . DIRECTORY_SEPARATOR . $dir;
        }

        return rtrim($dir, '/\\');
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private static function mimeToExtension(string $mime): string
    {
        return match ($mime) {
            'image/jpeg', 'image/jpg' => 'jpg',
            'image/png'               => 'png',
            'image/gif'               => 'gif',
            'image/webp'              => 'webp',
            default                   => 'jpg',
        };
    }

    private static function uploadErrorMessage(int $code): string
    {
        return match ($code) {
            UPLOAD_ERR_INI_SIZE   => 'File exceeds upload_max_filesize in php.ini.',
            UPLOAD_ERR_FORM_SIZE  => 'File exceeds MAX_FILE_SIZE in the HTML form.',
            UPLOAD_ERR_PARTIAL    => 'File was only partially uploaded.',
            UPLOAD_ERR_NO_FILE    => 'No file was uploaded.',
            UPLOAD_ERR_NO_TMP_DIR => 'Missing a temporary folder.',
            UPLOAD_ERR_CANT_WRITE => 'Failed to write file to disk.',
            UPLOAD_ERR_EXTENSION  => 'A PHP extension blocked the upload.',
            default               => "Unknown error code {$code}.",
        };
    }
}
