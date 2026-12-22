from typing import List
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "CareerX AI"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # Security & JWT Authentication
    SECRET_KEY: str = "careerx-ai-dev-secret-key-1234567890-very-secure"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Database Configuration (PostgreSQL default)
    # Format: postgresql://username:password@localhost:5432/careerx_db
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/careerx_db"

    # CORS & Client configuration
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174,"
        "http://localhost:4173,http://127.0.0.1:4173,"
        "http://localhost:3000,http://127.0.0.1:3000,"
        "https://careerx-ai-system.vercel.app"
    )
    CORS_ORIGIN_REGEX: str = ""

    # AI Configuration
    LLM_PROVIDER: str = "gemini"  # "gemini" or "openai"
    AI_API_KEY: str = ""
    AI_MODEL_NAME: str = "gemini-3-flash-preview"
    AI_API_BASE_URL: str = ""
    AI_REQUEST_TIMEOUT_SECONDS: float = 45.0

    # Default Admin Seeding (Override in production .env)
    ADMIN_EMAIL: str = "admin@careerx.ai"
    ADMIN_PASSWORD: str = "CareerXAdmin@2026"
    ADMIN_FULL_NAME: str = "CareerX Administrator"

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        if self.FRONTEND_URL and self.FRONTEND_URL.strip() not in origins:
            origins.append(self.FRONTEND_URL.strip())
        return origins

    @property
    def effective_cors_origin_regex(self) -> str | None:
        configured = self.CORS_ORIGIN_REGEX.strip()
        if configured:
            return configured
        if self.ENVIRONMENT.strip().lower() != "production":
            return (
                r"^(https?://(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0|"
                r"192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|"
                r"172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?|"
                r"https://[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.vercel\.app)$"
            )
        return r"^https://[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.vercel\.app$"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()
