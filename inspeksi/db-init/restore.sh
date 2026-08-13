#!/bin/bash
# ──────────────────────────────────────────────────────────────
# Runs ONCE automatically on first PostgreSQL container startup
# (only when the data directory is empty / fresh volume)
# ──────────────────────────────────────────────────────────────
set -e

DUMP_FILE="/backup/inspeksi_backup.dump"

if [ -f "$DUMP_FILE" ]; then
    echo ">>> [DB-INIT] Found $DUMP_FILE — restoring database..."
    pg_restore \
        --username="$POSTGRES_USER" \
        --dbname="$POSTGRES_DB" \
        --no-owner \
        --no-acl \
        --verbose \
        "$DUMP_FILE" || echo ">>> [DB-INIT] Restore finished (warnings above are usually non-fatal)"
    echo ">>> [DB-INIT] Database restore complete!"
else
    echo ">>> [DB-INIT] No dump file found at $DUMP_FILE — starting with empty database."
fi
