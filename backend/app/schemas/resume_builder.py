from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class BuilderEducationItem(BaseModel):
    degree: str = ""
    institution: str = ""
    graduation_year: str = ""
    gpa: str = ""


class BuilderProjectItem(BaseModel):
    title: str = ""
    technologies: str = ""
    description: str = ""


class BuilderExperienceItem(BaseModel):
    role: str = ""
    company: str = ""
    duration: str = ""
    summary: str = ""


class ResumeBuilderEnhanceRequest(BaseModel):
    section: Literal["summary", "project", "experience"] = "summary"
    content: str = Field(..., min_length=5, max_length=3000)
    role_target: Optional[str] = Field(None, max_length=120)
    title_or_context: Optional[str] = Field(None, max_length=200)


class ResumeBuilderEnhanceResponse(BaseModel):
    enhanced_text: str
    bullet_points: List[str] = Field(default_factory=list)
    ats_keywords: List[str] = Field(default_factory=list)


class ResumeBuilderExportRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[str] = ""
    phone: Optional[str] = ""
    location: Optional[str] = ""
    github_url: Optional[str] = ""
    linkedin_url: Optional[str] = ""
    target_role: Optional[str] = ""
    summary: Optional[str] = ""
    technical_skills: List[str] = Field(default_factory=list)
    soft_skills: List[str] = Field(default_factory=list)
    education: List[BuilderEducationItem] = Field(default_factory=list)
    projects: List[BuilderProjectItem] = Field(default_factory=list)
    experience: List[BuilderExperienceItem] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
