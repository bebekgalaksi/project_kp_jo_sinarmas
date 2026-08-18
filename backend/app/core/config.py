# ─── Core Config ─────────────────────────────────────────────
import os
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Sinarmas Integrated System"
    VERSION: str = "2.0.0"
    API_PREFIX: str = "/api"

    # Database (satu database gabungan)
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/sinarmas_integrated"
    SYNC_DATABASE_URL: str = "postgresql://postgres:password@localhost:5432/sinarmas_integrated"

# CORS
    CORS_ORIGINS: list[str] = ["*"]

    # JWT
    SECRET_KEY: str = "sinarmas_super_secret_jwt_key_2026_integrated"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480  # 8 jam

    # Upload directory untuk bukti foto inspeksi
    UPLOAD_DIR: str = "inspeksi_temuan"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

settings = Settings()
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
