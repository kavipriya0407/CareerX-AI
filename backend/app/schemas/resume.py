from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional, Dict, Any

from app.utils.datetime_utils import ISTDatetime

from app.schemas.ai import (
    EducationItem as AIEducationItem,
    ProjectItem as AIProjectItem,
    ExperienceItem as AIExperienceItem,
    ExplainableScore,
    ResumeImprovementFeedback,
    ResumeAIAnalysisResponse,
)

class EducationItem(BaseModel):
    degree: str
    institution: str
    year: Optional[str] = None
    gpa: Optional[str] = None

class ProjectItem(BaseModel):
    title: str
    tech: Optional[str] = None
    description: Optional[str] = None

class ExperienceItem(BaseModel):
    role: str
    company: str
    period: Optional[str] = None
    summary: Optional[str] = None

class AIFeedback(BaseModel):
    overall_rating: str = "Candidate Profile Evaluated"
    strengths: List[str] = Field(default_factory=list)
    improvement_areas: List[str] = Field(default_factory=list)

class StructuredAnalysis(BaseModel):
    candidate_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    education: List[Dict[str, Any]] = Field(default_factory=list)
    technical_skills: List[str] = Field(default_factory=list)
    soft_skills: List[str] = Field(default_factory=list)
    projects: List[Dict[str, Any]] = Field(default_factory=list)
    experience: List[Dict[str, Any]] = Field(default_factory=list)
    explainable_score: Optional[Dict[str, Any]] = None
    feedback: Optional[Dict[str, Any]] = None
    ai_feedback: Optional[AIFeedback] = None

class ResumeResponse(BaseModel):
    id: int
    user_id: int
    filename: str
    file_size: int
    extracted_text: Optional[str] = None
    structured_analysis: Optional[Dict[str, Any]] = None
    readiness_score: Optional[float] = None
    created_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)

class ResumeHistoryItem(BaseModel):
    id: int
    filename: str
    file_size: int
    readiness_score: Optional[float] = None
    skills_count: int = 0
    created_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)


class GuestResumeAnalysisResponse(BaseModel):
    filename: str
    file_size: int
    analysis_source: str = "ai"
    readiness_score: float
    rating_category: str
    score_rationale: Optional[str] = None
    technical_skills: List[str] = Field(default_factory=list)
    soft_skills: List[str] = Field(default_factory=list)
    education: List[Dict[str, Any]] = Field(default_factory=list)
    projects_count: int = 0
    experience_count: int = 0
    strengths: List[str] = Field(default_factory=list)
    improvement_areas: List[str] = Field(default_factory=list)
    guest_mode: bool = True
