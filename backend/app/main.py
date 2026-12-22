from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from datetime import datetime
import logging
import re

from app.config import settings
from app.database import init_db
from app.utils.datetime_utils import now_ist
from app.routes import health, auth, resume, skills, career, courses, interview, progress, dashboard, notifications, assistant, admin

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("careerx.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: safely initialize database tables
    logger.info("Initializing database schema...")
    init_db()
    yield
    # Shutdown
    logger.info("Application shutdown complete.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="CareerX AI - Intelligent Career Development Platform Backend API",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list or ["*"],
    allow_origin_regex=settings.effective_cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers with /api prefix
app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(resume.router, prefix="/api")
app.include_router(skills.router, prefix="/api")
app.include_router(career.router, prefix="/api")
app.include_router(courses.router, prefix="/api")
app.include_router(interview.router, prefix="/api")
app.include_router(progress.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(assistant.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(admin.feedback_router, prefix="/api")

# Direct root health aliases
@app.get("/health", tags=["Health"])
@app.get("/health/", tags=["Health"])
def direct_health():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "timestamp": now_ist().isoformat(),
    }


def _is_allowed_origin(origin: str) -> bool:
    if not origin:
        return False
    if origin in settings.cors_origins_list:
        return True
    regex = settings.effective_cors_origin_regex
    return bool(regex and re.match(regex, origin))


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled server error on {request.method} {request.url.path}: {exc}")
    response = JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again."},
    )
    origin = request.headers.get("origin", "")
    if _is_allowed_origin(origin):
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Vary"] = "Origin"
    return response

# Root index
@app.get("/")
def root():
    return {
        "message": f"Welcome to {settings.PROJECT_NAME} API v{settings.VERSION}",
        "docs": "/docs",
        "health": "/api/health",
        "api_endpoints": "/api"
    }

# API directory endpoint
@app.get("/api")
@app.get("/api/")
def api_index():
    return {
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "routes": [
            "/api/health",
            "/api/auth/register",
            "/api/auth/login",
            "/api/auth/me",
            "/api/resume/guest-analyze",
            "/api/resume/upload",
            "/api/resume/builder/enhance",
            "/api/resume/builder/export-pdf",
            "/api/resume/analyze",
            "/api/resume/history",
            "/api/skills",
            "/api/skills/gaps",
            "/api/career/recommendations",
            "/api/career/readiness",
            "/api/courses/recommendations",
            "/api/interview/questions",
            "/api/interview/generate",
            "/api/interview/evaluate",
            "/api/progress",
            "/api/dashboard/overview",
            "/api/notifications",
            "/api/assistant/chat"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
