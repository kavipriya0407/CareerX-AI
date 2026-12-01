from typing import Dict
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.utils.dependencies import get_current_user
from app.services.notification_service import notification_service
from app.schemas.notification import (
    NotificationItemResponse,
    NotificationsListResponse,
)

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get(
    "",
    response_model=NotificationsListResponse,
    summary="Retrieve user-specific notifications and unread count",
)
@router.get("/", response_model=NotificationsListResponse, include_in_schema=False)
def list_notifications(
    limit: int = Query(25, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Fetch notifications strictly scoped to the authenticated student."""
    return notification_service.get_user_notifications(db, current_user.id, limit=limit)


@router.patch(
    "/{notification_id}/read",
    response_model=NotificationItemResponse,
    summary="Mark a specific notification as read",
)
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark one notification belonging to the authenticated student as read."""
    return notification_service.mark_as_read(db, current_user.id, notification_id)


@router.post(
    "/mark-all-read",
    response_model=Dict[str, int],
    summary="Mark all notifications for the current student as read",
)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark every unread notification for the authenticated student as read."""
    return notification_service.mark_all_as_read(db, current_user.id)


@router.delete(
    "/{notification_id}",
    response_model=Dict[str, str],
    summary="Dismiss a notification",
)
def delete_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a notification belonging to the authenticated student."""
    return notification_service.delete_notification(db, current_user.id, notification_id)
