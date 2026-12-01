from fastapi import APIRouter
from datetime import datetime, timezone
from sqlalchemy import text
from app.config import settings
from app.database import engine

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
@router.get("/")
def health_check():
    """Health check endpoint verifying API, database connectivity, and AI configuration."""
    db_status = "disconnected"
    db_engine = "postgresql" if "postgresql" in settings.DATABASE_URL else "sqlite"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        db_status = "unavailable"

    ai_configured = bool((settings.AI_API_KEY or "").strip())

    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "database": db_status,
        "database_engine": db_engine,
        "ai_configured": ai_configured,
        "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }
