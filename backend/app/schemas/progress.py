from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional, Literal
from datetime import date

from app.utils.datetime_utils import ISTDatetime


class ProgressCreateRequest(BaseModel):
    skill_name: str = Field(..., min_length=1, max_length=100)
    category: str = Field("Backend", min_length=1, max_length=50)
    status: Literal["Planned", "In Progress", "Completed"] = "Planned"
    hours_spent: float = Field(0.0, ge=0.0, le=24.0)
    logged_date: Optional[date] = None


class ProgressUpdateRequest(BaseModel):
    status: Optional[Literal["Planned", "In Progress", "Completed"]] = None
    hours_spent: Optional[float] = Field(None, ge=0.0, le=100.0)
    category: Optional[str] = Field(None, min_length=1, max_length=50)


class ProgressItemResponse(BaseModel):
    id: int
    user_id: int
    skill_name: str
    category: str
    status: str
    hours_spent: float
    logged_date: Optional[date] = None
    created_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)


class DailyVelocityPoint(BaseModel):
    day: str
    date: str
    hours: float
    skills_learned: int


class WeeklyVelocityPoint(BaseModel):
    week: str
    completed: int
    in_progress: int
    hours: float


class ProgressOverviewResponse(BaseModel):
    student_id: int
    weekly_hours: float
    total_hours: float
    total_skills: int
    completed_skills: int
    in_progress_skills: int
    planned_skills: int
    monthly_milestone_pct: float
    velocity: List[DailyVelocityPoint] = Field(default_factory=list)
    weekly_chart: List[WeeklyVelocityPoint] = Field(default_factory=list)
    items: List[ProgressItemResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
