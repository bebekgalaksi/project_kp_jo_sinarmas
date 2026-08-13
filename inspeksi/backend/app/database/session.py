from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy import text
from typing import AsyncGenerator
from app.core.config import settings
from app.core.logging_config import logger

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    future=True,
    pool_size=10,
    max_overflow=20
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False
)

_schema_checked = False

async def ensure_db_schema():
    global _schema_checked
    if _schema_checked:
        return
    _schema_checked = True
    logger.info("Verifying and updating PostgreSQL schema for maintenance module...")
    queries = [
        "ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS waktu_perbaikan VARCHAR(20);",
        "ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS hasil_gambar VARCHAR(255);",
        "ALTER TABLE maintenance ADD COLUMN IF NOT EXISTS nama_petugas VARCHAR(150);",
        "ALTER TABLE maintenance ALTER COLUMN tanggal_perbaikan DROP NOT NULL;",
        "ALTER TABLE maintenance ALTER COLUMN waktu_perbaikan DROP NOT NULL;",
        "ALTER TABLE maintenance ALTER COLUMN tindakan_perbaikan DROP NOT NULL;",
        "ALTER TABLE maintenance ALTER COLUMN status_maintenance DROP DEFAULT;",
        "ALTER TABLE maintenance ALTER COLUMN status_maintenance TYPE VARCHAR(50) USING status_maintenance::text;",
        "UPDATE maintenance SET status_maintenance = 'Belum diperbaiki' WHERE status_maintenance IN ('Pending', 'In Progress', 'Proses');",
        "UPDATE maintenance SET status_maintenance = 'Sudah diperbaiki' WHERE status_maintenance IN ('Selesai', 'Completed');",
        "ALTER TABLE maintenance ALTER COLUMN status_maintenance SET DEFAULT 'Belum diperbaiki';",
        """
        INSERT INTO maintenance (inspeksi_id, user_id, status_maintenance, tindakan_perbaikan, nama_petugas)
        SELECT i.inspeksi_id, i.user_id, 'Belum diperbaiki', 'Menunggu tindakan perbaikan atas temuan hasil inspeksi.', ''
        FROM inspeksi i
        WHERE i.status_inspeksi::text ILIKE '%tidak baik%'
          AND NOT EXISTS (
              SELECT 1 FROM maintenance m WHERE m.inspeksi_id = i.inspeksi_id
          );
        """
    ]
    async with AsyncSessionLocal() as session:
        for q in queries:
            try:
                await session.execute(text(q.strip()))
                await session.commit()
            except Exception as e:
                await session.rollback()
                logger.debug(f"Schema update note for statement: {e}")

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    Dependency generator untuk mengelola koneksi AsyncSession database per request.
    Otomatis melakukan rollback jika terjadi eksepsi dalam request cycle.
    """
    if not _schema_checked:
        await ensure_db_schema()

    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception as e:
            logger.error(f"Database session error, rolling back: {str(e)}")
            await session.rollback()
            raise
        finally:
            await session.close()

