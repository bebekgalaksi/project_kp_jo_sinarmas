from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
import os

from app.core.config import settings
from app.core.logging_config import setup_logging, logger
from app.core.exceptions import (
    AppError,
    app_error_handler,
    http_exception_handler,
    validation_exception_handler,
    generic_exception_handler
)
from app.api import api_router

# 1. Setup logging
setup_logging()
logger.info(f"Starting {settings.PROJECT_NAME} (v{settings.VERSION})...")

# 2. Inisialisasi FastAPI
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="REST API untuk Sistem Inspeksi Peralatan Keselamatan (Emergency Lamp, Safety Shower, Spill Kit) dengan Clean Architecture.",
    docs_url="/docs",
    redoc_url="/redoc"
)

# 3. CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 4. Registrasi Global Exception Handlers
app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(Exception, generic_exception_handler)

# 5. Mounting Folder Static (Untuk file bukti gambar upload)
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/static", StaticFiles(directory="."), name="static")

# 6. Registrasi Seluruh Router API
app.include_router(api_router)

@app.on_event("startup")
async def startup_db_migration():
    from app.database.session import ensure_db_schema
    try:
        await ensure_db_schema()
        logger.info("Startup DB check completed.")
    except Exception as e:
        logger.error(f"Startup DB check failed: {e}")

@app.get("/", tags=["Health"])
async def root_health_check():
    return {
        "success": True,
        "message": f"{settings.PROJECT_NAME} Backend API is running smoothly.",
        "version": settings.VERSION,
        "swagger_docs": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=9120, reload=True)
