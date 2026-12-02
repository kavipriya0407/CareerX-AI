import logging
import os
from fastapi import APIRouter
from datetime import datetime, timezone
from sqlalchemy import text
from app.config import settings
from app.database import engine, database_url
from app.services.ai_service import ai_service
from app.utils.datetime_utils import now_ist

logger = logging.getLogger("careerx.health")
router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
@router.get("/")
def health_check():
    """Health check endpoint verifying API, database connectivity, and AI configuration."""
    db_status = "disconnected"
    db_error = None
    db_engine = "postgresql" if "postgresql" in database_url else "sqlite"
    is_render = os.getenv("RENDER", "").strip().lower() == "true"
    uses_localhost = "localhost" in database_url or "127.0.0.1" in database_url
    db_configured = bool(database_url) and not (is_render and uses_localhost)

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception as exc:
        db_status = "unavailable"
        db_error = type(exc).__name__
        logger.warning(f"Database health check unavailable: {db_error}")

    ai_configured = ai_service.is_configured()

    payload = {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "database": db_status,
        "database_engine": db_engine,
        "database_configured": db_configured,
        "ai_configured": ai_configured,
        "ai_provider": settings.LLM_PROVIDER.lower().strip(),
        "timestamp": now_ist().isoformat(),
        "timestamp_utc": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }
    if db_error:
        payload["database_error"] = db_error
    return payload
