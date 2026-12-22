from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional

from app.utils.datetime_utils import ISTDatetime

class SkillCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Name of the skill, e.g. Python, Docker")
    category: Optional[str] = Field("Technical", max_length=50, description="Category: Technical, Soft Skill, Tool, Framework")
    proficiency: Optional[str] = Field("Intermediate", max_length=50, description="Proficiency level: Beginner, Intermediate, Advanced")

class SkillResponse(BaseModel):
    id: int
    user_id: int
    name: str
    category: Optional[str] = "General"
    proficiency: Optional[str] = "Intermediate"
    is_verified: bool = True
    created_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)

class CareerSkillGapItem(BaseModel):
    role_id: int
    role_title: str
    role_slug: str
    description: str
    demand_level: str = "High"
    match_percentage: float
    compatibility_level: str
    total_required_skills: int
    matched_skills_count: int
    existing_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    partially_matched_skills: List[str] = Field(default_factory=list)
    recommended_skills: List[str] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)

class SkillGapOverviewResponse(BaseModel):
    student_id: int
    total_student_skills: int
    top_career_match: Optional[str] = None
    highest_match_percentage: float = 0.0
    selected_target_role: Optional[str] = None
    ranked_careers: List[CareerSkillGapItem] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
