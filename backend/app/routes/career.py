from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import Optional, Annotated

from app.database import get_db
from app.models.user import User
from app.utils.dependencies import get_current_user
from app.services.recommendation_service import recommendation_service
from app.services.readiness_service import readiness_service
from app.schemas.recommendation import (
    CareerRecommendationsResponse,
    CareerRecommendationItem,
)
from app.schemas.readiness import ReadinessScoreResponse

router = APIRouter(prefix="/career", tags=["Career & Readiness"])


@router.get(
    "/recommendations",
    response_model=CareerRecommendationsResponse,
    summary="Get personalized database-backed career recommendations ranked by skill match",
)
def get_career_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generate tailored career role recommendations for the authenticated student
    using persisted skills, latest resume analysis, and SkillGapService matching.
    """
    return recommendation_service.get_career_recommendations(db, current_user.id)


@router.get(
    "/recommendations/{role_slug}",
    response_model=CareerRecommendationItem,
    summary="Get personalized career recommendation detail for a specific role slug",
)
def get_career_recommendation_detail(
    role_slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve personalized career recommendation details for a specific role slug."""
    result = recommendation_service.get_career_recommendations(db, current_user.id)
    for rec in result.recommendations:
        if rec.role_slug == role_slug:
            return rec

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Career role '{role_slug}' not found.",
    )

@router.get(
    "/readiness",
    response_model=ReadinessScoreResponse,
    summary="Calculate and return database-backed explainable job readiness breakdown",
)
def get_readiness_score(
    target_role: Annotated[Optional[str], Query(description="Optional target role slug or title")] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Calculate and persist the 5-factor weighted job readiness audit from
    student skills, resume projects, education, courses, and interview practice.
    """
    return readiness_service.calculate_and_persist_readiness(db, current_user, target_role=target_role)


@router.post(
    "/readiness/recalculate",
    response_model=ReadinessScoreResponse,
    summary="Force recalculation and snapshot persistence of job readiness score",
)
def recalculate_readiness_score(
    target_role: Annotated[Optional[str], Query(description="Optional target role slug or title")] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Force on-demand readiness score recalculation and record a new snapshot."""
    return readiness_service.calculate_and_persist_readiness(
        db, current_user, force_snapshot=True, target_role=target_role
    )
