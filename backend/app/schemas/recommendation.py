from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional, Literal


class CareerRecommendationItem(BaseModel):
    role_id: int
    role_title: str
    role_slug: str
    description: str
    demand_level: str = "High"
    match_percentage: float
    compatibility_level: str
    tag: str
    total_required_skills: int
    matched_skills_count: int
    skills_required: List[str] = Field(default_factory=list)
    skills_matched: List[str] = Field(default_factory=list)
    skills_missing: List[str] = Field(default_factory=list)
    partially_matched_skills: List[str] = Field(default_factory=list)
    recommended_skills: List[str] = Field(default_factory=list)
    learning_path: str
    projected_match_percentage: float

    model_config = ConfigDict(from_attributes=True)


class CareerRecommendationsResponse(BaseModel):
    student_id: int
    total_student_skills: int
    has_resume: bool
    top_career_match: Optional[str] = None
    highest_match_percentage: float = 0.0
    recommendations: List[CareerRecommendationItem] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class CourseRecommendationItem(BaseModel):
    id: int
    title: str
    provider: str
    url: str
    category: str
    course_type: str
    duration: str
    level: str
    status: str = "Recommended"
    description: str
    skills_taught: List[str] = Field(default_factory=list)
    addresses_missing_skills: List[str] = Field(default_factory=list)
    target_roles: List[str] = Field(default_factory=list)
    relevance_score: float = 0.0

    model_config = ConfigDict(from_attributes=True)


class CourseRecommendationsResponse(BaseModel):
    student_id: int
    filter_role_slug: Optional[str] = None
    filter_role_title: Optional[str] = None
    total_courses: int
    completed_count: int
    in_progress_count: int
    courses: List[CourseRecommendationItem] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class CourseStatusUpdateRequest(BaseModel):
    status: Literal["Recommended", "In Progress", "Completed"]


class CourseStatusUpdateResponse(BaseModel):
    id: int
    title: str
    status: str
    message: str

    model_config = ConfigDict(from_attributes=True)
