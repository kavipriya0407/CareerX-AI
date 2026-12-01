from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.utils.dependencies import get_current_user
from app.services.recommendation_service import recommendation_service
from app.schemas.recommendation import (
    CourseRecommendationsResponse,
    CourseStatusUpdateRequest,
    CourseStatusUpdateResponse,
)

router = APIRouter(prefix="/courses", tags=["Course & Certifications"])


@router.get(
    "/recommendations",
    response_model=CourseRecommendationsResponse,
    summary="Retrieve personalized, DB-persisted course recommendations based on skill gaps",
)
def get_course_recommendations(
    role_slug: Optional[str] = Query(
        None,
        description="Optional career role slug to tailor course recommendations (e.g. 'python-developer')",
    ),
    category: Optional[str] = Query(
        None,
        description="Optional category filter (e.g. 'Backend', 'DevOps', 'Machine Learning')",
    ),
    status: Optional[str] = Query(
        None,
        description="Optional status filter ('Recommended', 'In Progress', 'Completed')",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieve verified, active course and documentation recommendations ranked
    against the authenticated student's skill gaps and persisted in the database.
    """
    return recommendation_service.get_course_recommendations(
        db=db,
        user_id=current_user.id,
        role_slug=role_slug,
        category=category,
        status_filter=status,
    )


@router.patch(
    "/recommendations/{recommendation_id}/status",
    response_model=CourseStatusUpdateResponse,
    summary="Update completion status of a recommended course",
)
def update_course_recommendation_status(
    recommendation_id: int,
    payload: CourseStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update and persist student progress status ('Recommended', 'In Progress', 'Completed')."""
    return recommendation_service.update_course_status(
        db=db,
        user_id=current_user.id,
        recommendation_id=recommendation_id,
        new_status=payload.status,
    )
