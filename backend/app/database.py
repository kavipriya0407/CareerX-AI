from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.exc import OperationalError
import logging
from app.config import settings

logger = logging.getLogger("careerx.database")

database_url = (settings.DATABASE_URL or "").strip()
# Render/managed PostgreSQL providers often emit postgres:// URLs; SQLAlchemy 2.0 requires postgresql://
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

engine_args = {}
if "sqlite" in database_url:
    engine_args["connect_args"] = {"check_same_thread": False}
else:
    engine_args["pool_pre_ping"] = True
    engine_args["pool_size"] = 10
    engine_args["max_overflow"] = 20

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

def init_db():
    """Initialize all PostgreSQL/SQLAlchemy database tables safely"""
    try:
        # Import all models to ensure they are registered on Base.metadata
        import app.models  # noqa: F401
        Base.metadata.create_all(bind=engine)
        logger.info("All CareerX database tables initialized successfully.")
        return True
    except OperationalError as e:
        logger.warning(f"Could not connect to database at {database_url}: {e}")
        return False
    except Exception as e:
        logger.error(f"Database initialization error: {e}")
        return False
