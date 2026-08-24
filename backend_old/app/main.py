from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.exceptions import AppError, app_error_handler, generic_exception_handler, validation_exception_handler, http_exception_handler
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.modules.shared.api import shared_router
from app.modules.fittowork.api import ftw_router
from app.modules.inspeksi.api import ins_router
import uvicorn
import logging
from app.core.logging_config import setup_logging

setup_logging()
logger = logging.getLogger("app")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Sistem Terintegrasi Inspeksi & Fit to Work",
    version="1.0.0",
)

# Exception handlers
app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(Exception, generic_exception_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files — serve bukti gambar inspeksi
app.mount(f"/static/{settings.UPLOAD_DIR}", StaticFiles(directory=settings.UPLOAD_DIR), name="static_inspeksi_temuan")

# Include Routers
app.include_router(shared_router, prefix="/api")
app.include_router(ftw_router, prefix="/api")
app.include_router(ins_router, prefix="/api/inspeksi")  # ins_router used root paths in old project, so prefix with /api/inspeksi

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "message": "Backend is running gracefully."}

if __name__ == "__main__":
    logger.info(f"Starting server on port 8000")
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)

