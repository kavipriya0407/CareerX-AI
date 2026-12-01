from typing import Dict
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.utils.dependencies import get_current_user
from app.services.progress_service import progress_service
from app.schemas.progress import (
    ProgressCreateRequest,
    ProgressUpdateRequest,
    ProgressItemResponse,
    ProgressOverviewResponse,
)

router = APIRouter(prefix="/progress", tags=["Skill Development Tracker"])


@router.get(
    "",
    response_model=ProgressOverviewResponse,
    summary="Retrieve database-backed skill progress, weekly hours, and velocity charts",
)
@router.get("/", response_model=ProgressOverviewResponse, include_in_schema=False)
def get_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve tracked skill progress and daily/weekly learning velocity for the authenticated student."""
    return progress_service.get_progress_overview(db, current_user.id)


@router.post(
    "",
    response_model=ProgressItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a new tracked learning skill or study log entry",
)
@router.post(
    "/",
    response_model=ProgressItemResponse,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def add_progress_skill(
    payload: ProgressCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create and persist a new ProgressTracking item."""
    return progress_service.add_progress_entry(db, current_user.id, payload)


@router.patch(
    "/{entry_id}",
    response_model=ProgressItemResponse,
    summary="Update status, category, or study hours for a tracked skill",
)
def update_progress_skill(
    entry_id: int,
    payload: ProgressUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update an existing ProgressTracking record owned by the student."""
    return progress_service.update_progress_entry(db, current_user.id, entry_id, payload)


@router.delete(
    "/{entry_id}",
    response_model=Dict[str, str],
    summary="Delete a tracked learning skill entry",
)
def delete_progress_skill(
    entry_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a ProgressTracking entry owned by the student."""
    return progress_service.delete_progress_entry(db, current_user.id, entry_id)
