from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional

from app.utils.datetime_utils import ISTDatetime


class NotificationItemResponse(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    category: str
    link: Optional[str] = None
    is_read: bool
    created_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)


class NotificationsListResponse(BaseModel):
    student_id: int
    unread_count: int
    total_count: int
    notifications: List[NotificationItemResponse] = Field(default_factory=list)
