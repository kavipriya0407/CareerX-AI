import logging
from typing import Optional, Dict
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.schemas.notification import (
    NotificationItemResponse,
    NotificationsListResponse,
)

logger = logging.getLogger("careerx.notifications")


class NotificationService:
    """Per-user database-backed notification management service."""

    @staticmethod
    def create_notification(
        db: Session,
        user_id: int,
        title: str,
        message: str,
        category: str = "system",
        link: Optional[str] = None,
    ) -> Optional[Notification]:
        """Safely persist a notification scoped strictly to user_id."""
        try:
            item = Notification(
                user_id=user_id,
                title=title[:150],
                message=message,
                category=category,
                link=link,
                is_read=False,
            )
            db.add(item)
            db.commit()
            db.refresh(item)
            return item
        except Exception as exc:
            db.rollback()
            logger.warning(f"Failed to create notification for user {user_id}: {exc}")
            return None

    @staticmethod
    def get_user_notifications(
        db: Session, user_id: int, limit: int = 25
    ) -> NotificationsListResponse:
        rows = (
            db.query(Notification)
            .filter(Notification.user_id == user_id)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
            .limit(limit)
            .all()
        )
        unread_count = (
            db.query(Notification)
            .filter(Notification.user_id == user_id, Notification.is_read.is_(False))
            .count()
        )
        total_count = (
            db.query(Notification)
            .filter(Notification.user_id == user_id)
            .count()
        )
        return NotificationsListResponse(
            student_id=user_id,
            unread_count=unread_count,
            total_count=total_count,
            notifications=[NotificationItemResponse.model_validate(r) for r in rows],
        )

    @staticmethod
    def mark_as_read(
        db: Session, user_id: int, notification_id: int
    ) -> NotificationItemResponse:
        item = (
            db.query(Notification)
            .filter(
                Notification.id == notification_id,
                Notification.user_id == user_id,
            )
            .first()
        )
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Notification with ID {notification_id} not found.",
            )
        item.is_read = True
        db.commit()
        db.refresh(item)
        return NotificationItemResponse.model_validate(item)

    @staticmethod
    def mark_all_as_read(db: Session, user_id: int) -> Dict[str, int]:
        updated = (
            db.query(Notification)
            .filter(Notification.user_id == user_id, Notification.is_read.is_(False))
            .update({"is_read": True}, synchronize_session=False)
        )
        db.commit()
        return {"marked_read": int(updated)}

    @staticmethod
    def delete_notification(
        db: Session, user_id: int, notification_id: int
    ) -> Dict[str, str]:
        item = (
            db.query(Notification)
            .filter(
                Notification.id == notification_id,
                Notification.user_id == user_id,
            )
            .first()
        )
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Notification with ID {notification_id} not found.",
            )
        db.delete(item)
        db.commit()
        return {"message": "Notification dismissed."}


notification_service = NotificationService()
