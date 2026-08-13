import os
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Sistem Inspeksi Peralatan Keselamatan"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    
    DATABASE_URL: str = "postgresql+asyncpg://postgres:dika@localhost:5432/magang"
    SYNC_DATABASE_URL: str = "postgresql://postgres:dika@localhost:5432/magang"
    
    SECRET_KEY: str = "sinarmas_super_secret_jwt_key_2026_inspeksi"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 jam
    
    UPLOAD_DIR: str = "inspeksi_temuan"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

settings = Settings()

# Pastikan folder upload untuk bukti gambar ada
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
