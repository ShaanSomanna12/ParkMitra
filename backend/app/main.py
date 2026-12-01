from contextlib import asynccontextmanager
import logging
import threading

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from routers import (
    auth,
    bookings,
    favourites,
    parking,
    payments,
    reviews,
    users,
    verification,
)
from services.plate_ocr import init_ocr_reader

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    def _prewarm_ocr() -> None:
        try:
            init_ocr_reader()
        except Exception as exc:
            logger.warning("EasyOCR startup pre-warm deferred: %s", exc)

    threading.Thread(target=_prewarm_ocr, name="easyocr-prewarm", daemon=True).start()
    yield
    try:
        from services.supabase import close_db_pool

        close_db_pool()
    except Exception:
        pass


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Peer-to-peer parking search, booking, "
        "payment, gate verification, and review API."
    ),
    lifespan=lifespan,
)


@app.exception_handler(Exception)
def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled backend error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error."},
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(parking.router)
app.include_router(bookings.router)
app.include_router(reviews.router)
app.include_router(favourites.router)
app.include_router(payments.router)
app.include_router(verification.router)


@app.get("/")
def root():
    return {
        "message": "ParkMitra API is running"
    }


@app.get("/health", tags=["Health"])
def health() -> dict[str, str]:
    return {
        "status": "ok"
    }
