from typing import Optional, Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.utils.dependencies import get_current_user
from app.services.interview_service import interview_service
from app.services.notification_service import notification_service
from app.schemas.interview import (
    InterviewGenerateRequest,
    InterviewSessionResponse,
    InterviewEvaluateRequest,
    InterviewEvaluateResponse,
)

router = APIRouter(prefix="/interview", tags=["AI Interview Prep"])


@router.get(
    "/questions",
    response_model=InterviewSessionResponse,
    summary="Retrieve saved mock interview questions and evaluation feedback",
)
def get_interview_questions(
    role_track: Annotated[
        Optional[str],
        Query(description="Optional domain track (e.g. 'Python Developer', 'Machine Learning Engineer')"),
    ] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Fetch the student's mock interview session for the selected domain from the database,
    initializing a personalized question set on first visit.
    """
    return interview_service.get_or_initialize_questions(
        db, current_user.id, role_track=role_track
    )


@router.post(
    "/generate",
    response_model=InterviewSessionResponse,
    summary="Generate fresh AI interview questions tailored to resume and target role",
)
def generate_questions(
    payload: InterviewGenerateRequest = InterviewGenerateRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate and persist tailored Technical, Project Deep Dive, and HR/Behavioral questions."""
    return interview_service.generate_and_persist_questions(
        db=db,
        user_id=current_user.id,
        role_track=payload.role_track,
        count=payload.count,
    )


@router.post(
    "/evaluate",
    response_model=InterviewEvaluateResponse,
    summary="Evaluate a student's mock interview answer with AI feedback and persist result",
)
def evaluate_answer(
    req: InterviewEvaluateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Evaluate candidate answer and save score/feedback in interview_results."""
    result = interview_service.evaluate_and_persist_answer(
        db=db,
        user_id=current_user.id,
        question_id=req.question_id,
        answer=req.answer,
    )
    notification_service.create_notification(
        db=db,
        user_id=current_user.id,
        title="Mock Interview Evaluated",
        message=f"Your interview answer scored {result.score} ({result.rating}).",
        category="interview",
        link="/interview-prep",
    )
    return result
