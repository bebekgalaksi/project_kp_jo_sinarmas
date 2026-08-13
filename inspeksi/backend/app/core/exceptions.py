from fastapi import Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
import logging

logger = logging.getLogger("api_inspeksi")

class AppError(Exception):
    def __init__(self, message: str, status_code: int = 400, error_code: str = "ERR_BAD_REQUEST"):
        self.message = message
        self.status_code = status_code
        self.error_code = error_code

class NotFoundError(AppError):
    def __init__(self, resource: str = "Data"):
        super().__init__(f"{resource} tidak ditemukan.", status.HTTP_404_NOT_FOUND, "ERR_NOT_FOUND")

class UnauthorizedError(AppError):
    def __init__(self, message: str = "Autentikasi diperlukan atau tidak valid."):
        super().__init__(message, status.HTTP_401_UNAUTHORIZED, "ERR_UNAUTHORIZED")

class ForbiddenError(AppError):
    def __init__(self, message: str = "Anda tidak memiliki akses ke sumber daya ini."):
        super().__init__(message, status.HTTP_403_FORBIDDEN, "ERR_FORBIDDEN")

class ConflictError(AppError):
    def __init__(self, message: str = "Data sudah ada atau mengalami konflik."):
        super().__init__(message, status.HTTP_409_CONFLICT, "ERR_CONFLICT")

class ValidationError(AppError):
    def __init__(self, message: str = "Input tidak valid."):
        super().__init__(message, status.HTTP_422_UNPROCESSABLE_ENTITY, "ERR_VALIDATION")

async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    logger.error(f"AppError at {request.method} {request.url.path} -> {exc.error_code}: {exc.message}")
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "code": exc.error_code,
                "message": exc.message
            }
        }
    )

async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    logger.warning(f"HTTPException at {request.method} {request.url.path} -> Status {exc.status_code}: {exc.detail}")
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "code": f"HTTP_{exc.status_code}",
                "message": str(exc.detail)
            }
        }
    )

async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    logger.warning(f"ValidationError at {request.method} {request.url.path} -> {exc.errors()}")
    errors = []
    for err in exc.errors():
        field = " -> ".join([str(loc) for loc in err.get("loc", [])])
        msg = err.get("msg", "Invalid format")
        errors.append(f"{field}: {msg}")
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "success": False,
            "error": {
                "code": "ERR_VALIDATION_FAILED",
                "message": "Validasi input gagal.",
                "details": errors
            }
        }
    )

async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception(f"Unhandled exception at {request.method} {request.url.path}: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "success": False,
            "error": {
                "code": "ERR_INTERNAL_SERVER",
                "message": "Terjadi kesalahan internal server."
            }
        }
    )
