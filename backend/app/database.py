from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.exc import OperationalError
import logging
from app.config import settings

logger = logging.getLogger("careerx.database")

database_url = (settings.DATABASE_URL or "").strip().strip('"').strip("'").strip()
# Render/managed PostgreSQL providers often emit postgres:// URLs; SQLAlchemy 2.0 requires postgresql://
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

engine_args = {}
if "sqlite" in database_url:
    engine_args["connect_args"] = {"check_same_thread": False, "timeout": 15}
else:
    engine_args["pool_pre_ping"] = True
    engine_args["pool_size"] = 10
    engine_args["max_overflow"] = 20
    if (
        any(host in database_url for host in (".render.com", ".neon.tech", ".supabase.co"))
        and "sslmode=" not in database_url
    ):
        engine_args["connect_args"] = {"sslmode": "require"}

engine = create_engine(database_url, **engine_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    """FastAPI database dependency providing a transactional DB session per request"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def ensure_schema_columns(target_engine=None):
    """Safely add newly introduced columns to existing tables without data loss."""
    eng = target_engine or engine
    try:
        inspector = inspect(eng)
        if "users" in inspector.get_table_names():
            existing_cols = {col["name"] for col in inspector.get_columns("users")}
            missing_user_cols = {
                "github_url": "VARCHAR(300)",
                "bio": "TEXT",
                "permanent_address": "TEXT",
                "role": "VARCHAR(20) NOT NULL DEFAULT 'STUDENT'",
            }
            with eng.begin() as conn:
                for col_name, col_type in missing_user_cols.items():
                    if col_name not in existing_cols:
                        conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}"))
                        logger.info(f"Migrated users table: added column '{col_name}'.")
    except Exception as e:
        logger.warning(f"Schema column check skipped or failed: {e}")


def _seed_defaults():
    """Seed default Admin account (if none exists) and college directory records."""
    db = SessionLocal()
    try:
        from app.models.user import User
        from app.utils.security import get_password_hash
        from app.services.college_service import seed_college_directory

        from sqlalchemy import func as sql_func
        admin_email = (settings.ADMIN_EMAIL or "admin@careerx.ai").strip().lower()
        existing_by_email = db.query(User).filter(sql_func.lower(User.email) == admin_email).first()
        if existing_by_email:
            if (existing_by_email.role or "STUDENT").strip().upper() != "ADMIN":
                existing_by_email.role = "ADMIN"
                db.commit()
        else:
            existing_admin = db.query(User).filter(User.role == "ADMIN").first()
            if not existing_admin:
                db.add(User(
                    full_name=settings.ADMIN_FULL_NAME or "CareerX Administrator",
                    email=admin_email,
                    hashed_password=get_password_hash(settings.ADMIN_PASSWORD or "CareerXAdmin@2026"),
                    role="ADMIN",
                    is_active=True,
                ))
                db.commit()

        seed_college_directory(db)
    except Exception as e:
        db.rollback()
        logger.warning(f"Default seeding skipped: {e}")
    finally:
        db.close()


def init_db():
    """Initialize all PostgreSQL/SQLAlchemy database tables safely"""
    try:
        # Import all models to ensure they are registered on Base.metadata
        import app.models  # noqa: F401
        Base.metadata.create_all(bind=engine)
        ensure_schema_columns(engine)
        _seed_defaults()
        logger.info("All CareerX database tables initialized successfully.")
        return True
    except OperationalError as e:
        logger.warning(f"Could not connect to database at {database_url}: {e}")
        return False
    except Exception as e:
        logger.error(f"Database initialization error: {e}")
        return False
