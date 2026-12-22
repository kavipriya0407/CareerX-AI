from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError, OperationalError
from typing import Optional, Annotated
import logging

from pydantic import BaseModel, Field
from app.database import get_db
from app.models.user import User
from app.models.admin import CollegeDirectory, AdminActivityLog
from app.schemas.user import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    UserUpdateRequest,
    PasswordChangeRequest,
)
from app.utils.security import (
    get_password_hash,
    verify_password,
    create_access_token,
    validate_password_strength
)
from app.utils.dependencies import get_current_user
from app.utils.datetime_utils import now_ist
from app.services.notification_service import notification_service
from app.services.college_service import search_colleges, validate_college_name

logger = logging.getLogger("careerx.auth")
router = APIRouter(prefix="/auth", tags=["Authentication"])


class CustomCollegeRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=200)
    city: Optional[str] = Field(None, max_length=120)
    state: Optional[str] = Field(None, max_length=120)
    country: Optional[str] = Field("India", max_length=100)


@router.get(
    "/colleges",
    summary="Search India & international colleges and universities for autocomplete"
)
def get_verified_colleges(
    q: Annotated[Optional[str], Query(description="Search query for college, city, state, or country")] = "",
    country: Annotated[Optional[str], Query(description="Filter by 'all', 'india', or 'international'")] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 15,
    db: Session = Depends(get_db),
):
    """Return college/university suggestions matching the query and optional country filter."""
    return {"colleges": search_colleges(q or "", limit=limit, country=country, db=db)}


@router.post(
    "/colleges/custom",
    status_code=status.HTTP_201_CREATED,
    summary="Add a custom college or university not listed in the directory"
)
def add_custom_college(req: CustomCollegeRequest, db: Session = Depends(get_db)):
    """Validate and save a student-submitted institution to the directory for admin review."""
    normalized, err = validate_college_name(req.name, db=db)
    if err or not normalized:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=err or "Please provide a valid college or university name.",
        )

    existing = (
        db.query(CollegeDirectory)
        .filter(func.lower(CollegeDirectory.name) == normalized.lower())
        .first()
    )
    if existing:
        return {
            "id": existing.id,
            "name": existing.name,
            "short": existing.short_name or "",
            "city": existing.city or "",
            "state": existing.state or "",
            "country": existing.country or "India",
            "verified": bool(existing.is_verified),
        }

    entry = CollegeDirectory(
        name=normalized,
        city=(req.city or "").strip() or None,
        state=(req.state or "").strip() or None,
        country=(req.country or "India").strip() or "India",
        institution_type="Custom Submission",
        is_verified=False,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {
        "id": entry.id,
        "name": entry.name,
        "short": entry.short_name or "",
        "city": entry.city or "",
        "state": entry.state or "",
        "country": entry.country or "India",
        "verified": bool(entry.is_verified),
    }

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student account"
)
def register(req: UserRegisterRequest, db: Session = Depends(get_db)):
    """
    Register a new student account.
    - Validates email format and uniqueness.
    - Hashes password using Argon2id.
    - Stores student in PostgreSQL database.
    - Returns registered profile (password hash is strictly omitted).
    """
    # Normalize full name & email
    cleaned_name = req.full_name.strip()
    if len(cleaned_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Full name must be at least 2 characters long."
        )
    email = req.email.strip().lower()

    # Validate password strength
    password_error = validate_password_strength(req.password)
    if password_error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=password_error
        )

    # Validate college/university name if provided
    normalized_university, uni_error = validate_college_name(req.university, db=db)
    if uni_error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=uni_error,
        )

    # Check for duplicate email case-insensitively
    try:
        existing_user = db.query(User).filter(func.lower(User.email) == email).first()
    except OperationalError as e:
        logger.error(f"Database unavailable during registration lookup: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is unavailable. Please verify PostgreSQL DATABASE_URL on the server."
        )
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address is already registered."
        )

    # Hash password securely using Argon2id
    hashed_pwd = get_password_hash(req.password)

    # Instantiate user model
    new_user = User(
        full_name=cleaned_name,
        email=email,
        hashed_password=hashed_pwd,
        university=normalized_university,
        major=req.major.strip() if req.major else None,
        graduation_year=req.graduation_year,
        github_url=req.github_url.strip() if req.github_url else None,
        bio=req.bio.strip() if req.bio else None,
        permanent_address=req.permanent_address.strip() if req.permanent_address else None,
        is_active=True
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        notification_service.create_notification(
            db=db,
            user_id=new_user.id,
            title="Welcome to CareerX AI",
            message="Complete your student profile and upload your resume to unlock personalized career insights.",
            category="welcome",
            link="/profile",
        )
        db.refresh(new_user)
        logger.info(f"Student successfully registered: id={new_user.id}, email={new_user.email}")
        return new_user
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address is already registered."
        )
    except OperationalError as e:
        db.rollback()
        logger.error(f"Database unavailable during registration commit: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is unavailable. Please verify PostgreSQL DATABASE_URL on the server."
        )
    except Exception as e:
        db.rollback()
        logger.error(f"Error during registration: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Registration failed due to a database error. Please try again."
        )

@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate student and obtain JWT access token"
)
def login(req: UserLoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate student credentials:
    - Verifies email and Argon2id password hash.
    - Issues a signed JWT access token.
    - Returns token and student profile.
    """
    email = req.email.strip().lower()
    try:
        user = db.query(User).filter(func.lower(User.email) == email).first()
    except OperationalError as e:
        logger.error(f"Database unavailable during login: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is unavailable. Please verify PostgreSQL DATABASE_URL on the server."
        )

    # Generic credential check prevents username enumeration
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is deactivated. Please contact support."
        )

    # Generate signed JWT access token with student user ID and role
    access_token = create_access_token(subject=user.id, role=user.role)

    login_time_ist = now_ist().strftime("%d %b %Y, %I:%M %p IST")
    notification_service.create_notification(
        db=db,
        user_id=user.id,
        title="Signed In",
        message=f"Signed in to your CareerX AI account at {login_time_ist}.",
        category="security",
        link="/dashboard",
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )


@router.post(
    "/admin/login",
    response_model=TokenResponse,
    summary="Authenticate administrator account and issue Admin JWT token"
)
def admin_login(req: UserLoginRequest, db: Session = Depends(get_db)):
    """Authenticate an ADMIN user. Rejects non-admin accounts with 403 Forbidden."""
    email = req.email.strip().lower()
    try:
        user = db.query(User).filter(func.lower(User.email) == email).first()
    except OperationalError as e:
        logger.error(f"Database unavailable during admin login: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is unavailable. Please verify PostgreSQL DATABASE_URL on the server."
        )

    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if (user.role or "STUDENT").upper() != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Administrator role is required for this portal.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is deactivated.",
        )

    access_token = create_access_token(subject=user.id, role="ADMIN")
    db.add(AdminActivityLog(
        actor_user_id=user.id,
        actor_email=user.email,
        action="ADMIN_LOGIN",
        target_type="User",
        target_id=str(user.id),
        details="Administrator signed in via /api/auth/admin/login",
    ))
    db.commit()

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )

@router.get(
    "/me",
    response_model=UserResponse,
    summary="Retrieve authenticated student profile"
)
def get_me(current_user: User = Depends(get_current_user)):
    """
    Retrieve profile details for the currently authenticated student.
    Requires Authorization: Bearer <token>.
    """
    return current_user

@router.put(
    "/me",
    response_model=UserResponse,
    summary="Update student profile information"
)
def update_profile(
    req: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update student profile information.
    Protected fields (id, email, password, timestamps) are immutable via this endpoint.
    """
    if req.full_name is not None:
        cleaned_name = req.full_name.strip()
        if len(cleaned_name) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Full name must be at least 2 characters."
            )
        current_user.full_name = cleaned_name
    if req.university is not None:
        normalized_university, uni_error = validate_college_name(req.university)
        if uni_error:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=uni_error,
            )
        current_user.university = normalized_university
    if req.major is not None:
        current_user.major = req.major.strip() or None
    if "graduation_year" in req.model_fields_set:
        current_user.graduation_year = req.graduation_year
    if req.github_url is not None:
        cleaned_github = req.github_url.strip()
        if cleaned_github and not cleaned_github.startswith(("http://", "https://")):
            cleaned_github = f"https://{cleaned_github}"
        current_user.github_url = cleaned_github or None
    if req.bio is not None:
        current_user.bio = req.bio.strip() or None
    if req.permanent_address is not None:
        current_user.permanent_address = req.permanent_address.strip() or None

    try:
        db.commit()
        db.refresh(current_user)
        from app.services.readiness_service import readiness_service
        readiness_service.calculate_and_persist_readiness(db, current_user)
        notification_service.create_notification(
            db=db,
            user_id=current_user.id,
            title="Profile Updated",
            message="Your student profile details were saved permanently.",
            category="profile",
            link="/profile",
        )
        logger.info(f"Student profile updated: id={current_user.id}")
        return current_user
    except Exception as e:
        db.rollback()
        logger.error(f"Profile update error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update profile. Please try again."
        )


@router.post(
    "/change-password",
    summary="Update authenticated student's password",
)
def change_password(
    req: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Verify current password with Argon2id, validate new password, and update hash in DB."""
    if not verify_password(req.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    password_error = validate_password_strength(req.new_password)
    if password_error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=password_error,
        )

    if req.current_password == req.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    current_user.hashed_password = get_password_hash(req.new_password)
    db.commit()
    logger.info(f"Password updated successfully for user id={current_user.id}")
    return {"message": "Password updated successfully."}
