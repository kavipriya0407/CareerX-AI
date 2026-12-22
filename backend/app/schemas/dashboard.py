from pydantic import BaseModel, Field
from typing import List, Optional

from app.utils.datetime_utils import ISTDatetime, OptionalISTDatetime
from app.schemas.readiness import ReadinessCriterionItem
from app.schemas.progress import WeeklyVelocityPoint


class DashboardResumeSummary(BaseModel):
    has_resume: bool
    total_resumes: int
    latest_resume_id: Optional[int] = None
    latest_filename: Optional[str] = None
    latest_resume_score: Optional[float] = None
    analysis_mode: str
    last_uploaded_at: OptionalISTDatetime = None


class DashboardRoleSummary(BaseModel):
    role_title: str
    role_slug: str
    match_percentage: float
    compatibility_level: str
    missing_count: int
    skills_needed: List[str] = Field(default_factory=list)


class DashboardActivityItem(BaseModel):
    id: str
    title: str
    timestamp: ISTDatetime
    activity_type: str  # "resume", "course", "interview", "skill", "progress"


class DashboardOverviewResponse(BaseModel):
    student_id: int
    readiness_score: float
    status_tier: str
    percentile: Optional[float] = None
    data_coverage_pct: int = 0
    next_priority: str
    criteria: List[ReadinessCriterionItem] = Field(default_factory=list)
    resume_status: DashboardResumeSummary
    total_skills_identified: int
    missing_skills_count: int
    top_target_role: Optional[str] = None
    weekly_hours: float
    completed_progress_skills: int
    velocity_chart: List[WeeklyVelocityPoint] = Field(default_factory=list)
    recommended_roles: List[DashboardRoleSummary] = Field(default_factory=list)
    recent_activities: List[DashboardActivityItem] = Field(default_factory=list)
