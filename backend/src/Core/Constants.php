<?php

namespace App\Core;

/**
 * Nilai-nilai domain yang dipakai lintas modul.
 *
 * Tujuan: menghilangkan string/nilai literal yang tersebar di banyak file
 * (rawan typo dan sulit diubah). Bukan pengganti konfigurasi runtime —
 * nilai yang memang bisa berubah per environment tetap dibaca via Env.
 */
final class Constants {
    /** Timezone aplikasi (WIB). */
    public const APP_TIMEZONE = 'Asia/Jakarta';

    /** Offset waktu untuk SWITCHOFFSET SQL Server. */
    public const APP_UTC_OFFSET = '+07:00';

    /** Nama module. */
    public const MODULE_FITTOWORK = 'fittowork';
    public const MODULE_INSPEKSI = 'inspeksi';

    /** Role names di tabel roles. */
    public const ROLE_SUPERADMIN = 'superadmin';
    public const ROLE_FTW_PETUGAS_MEDIS = 'ftw_petugas_medis';
    public const ROLE_FTW_EHFS = 'ftw_ehfs';
    public const ROLE_FTW_SAFETY = 'ftw_safety';

    /** Prefix role per module. */
    public const ROLE_PREFIX_FTW = 'ftw_';
    public const ROLE_PREFIX_INS = 'ins_';

    /**
     * Status kondisi kesehatan.
     * Disimpan HURUF BESAR sesuai nilai yang dikirim frontend
     * (lihat DataKesehatanPage.jsx: status_kondisi: 'FIT').
     */
    public const STATUS_FIT = 'FIT';
    public const STATUS_UNFIT = 'UNFIT';
    public const STATUS_MONITOR = 'MONITOR';

    /** Status upload pekerja. */
    public const UPLOAD_PENDING = 'pending';
    public const UPLOAD_UPLOADED = 'uploaded';
    public const UPLOAD_MANUAL = 'Manual';

    /** Status antrean pemeriksaan kesehatan. */
    public const ANTREAN_MENUNGGU = 'menunggu';
    public const ANTREAN_SELESAI = 'selesai';
    public const ANTREAN_DIBATALKAN = 'dibatalkan';

    /** Jenis scope pemilihan antrean (satu kali import = satu scope). */
    public const SCOPE_KARYAWAN = 'karyawan';
    public const SCOPE_VENDOR = 'vendor';

    /** Nilai romberg test. */
    public const ROMBERG_NEGATIF = 'Negatif';
    public const ROMBERG_POSITIF = 'Positif';

    /** Batas pagination. */
    public const DEFAULT_PAGE_SIZE = 20;
    public const MAX_PAGE_SIZE = 100;

    /**
     * Batas baris untuk respons list legacy (tanpa param page/size).
     * Mencegah satu request memuat seluruh tabel.
     */
    public const LEGACY_LIST_LIMIT = 50;

    /** Batas maksimum baris yang boleh diekspor sekaligus. */
    public const MAX_EXPORT_ROWS = 20000;

    /**
     * Batas maksimum kartu yang boleh diekspor sekaligus pada Export Kartu.
     * Lebih kecil dari MAX_EXPORT_ROWS karena tiap kartu menempati beberapa
     * baris sheet + styling, sehingga file jauh lebih besar per baris data.
     */
    public const MAX_EXPORT_CARDS = 2000;

    /**
     * Semua role yang dianggap "fit to work" (untuk resolusi module & akses).
     */
    public static function ftwRoles(): array {
        return [self::ROLE_SUPERADMIN, self::ROLE_FTW_PETUGAS_MEDIS, self::ROLE_FTW_EHFS];
    }

    /**
     * Cek apakah nama role termasuk dalam modul Fit to Work.
     */
    public static function isFtwRole(string $role): bool {
        return $role === self::ROLE_SUPERADMIN || str_starts_with($role, self::ROLE_PREFIX_FTW);
    }

    /**
     * Cek apakah nama role termasuk dalam modul Inspeksi.
     */
    public static function isInspeksiRole(string $role): bool {
        return str_starts_with($role, self::ROLE_PREFIX_INS);
    }
}
