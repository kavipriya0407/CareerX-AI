from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict

class EducationItem(BaseModel):
    degree: Optional[str] = Field(None, description="Degree and major (e.g. B.S. in Computer Science)")
    institution: Optional[str] = Field(None, description="University or college name")
    graduation_year: Optional[str] = Field(None, description="Year or expected year of graduation")
    gpa: Optional[str] = Field(None, description="GPA or grade if mentioned")

class ProjectItem(BaseModel):
    title: Optional[str] = Field(None, description="Project name or title")
    technologies: List[str] = Field(default_factory=list, description="Technologies, languages, frameworks used")
    description: Optional[str] = Field(None, description="Summary of what the project does")
    impact: Optional[str] = Field(None, description="Measurable outcomes, metrics, or notable achievements")

class ExperienceItem(BaseModel):
    role: Optional[str] = Field(None, description="Job or internship title")
    company: Optional[str] = Field(None, description="Organization or company name")
    duration: Optional[str] = Field(None, description="Time period (e.g. May 2024 - Aug 2024)")
    responsibilities: List[str] = Field(default_factory=list, description="Key tasks and contributions")

class ScoreBreakdown(BaseModel):
    skills_score: float = Field(..., ge=0, le=100, description="0-100 score on technical and soft skill depth")
    projects_score: float = Field(..., ge=0, le=100, description="0-100 score on project complexity and technology stack")
    experience_score: float = Field(..., ge=0, le=100, description="0-100 score on work/internship/leadership experience")
    presentation_score: float = Field(..., ge=0, le=100, description="0-100 score on formatting, clarity, and action verbs")

class ExplainableScore(BaseModel):
    overall_score: float = Field(..., ge=0, le=100, description="Composite job-readiness score out of 100")
    rating_category: str = Field(..., description="Rating label: Needs Work, Developing, Competitive, or Exceptional")
    breakdown: ScoreBreakdown
    rationale: str = Field(..., description="Clear explanation of the score calculation and evaluation basis")

class ResumeImprovementFeedback(BaseModel):
    strengths: List[str] = Field(default_factory=list, description="Key resume strengths and positive elements")
    weaknesses: List[str] = Field(default_factory=list, description="Key gaps, missing details, or weaker areas")
    actionable_suggestions: List[str] = Field(default_factory=list, description="Specific, prioritized recommendations for improvement")

class ResumeAIAnalysisResponse(BaseModel):
    candidate_name: Optional[str] = Field(None, description="Candidate name extracted from resume")
    contact_email: Optional[str] = Field(None, description="Contact email address")
    phone: Optional[str] = Field(None, description="Contact phone number")
    summary: Optional[str] = Field(None, description="Professional summary or headline")
    technical_skills: List[str] = Field(default_factory=list, description="Hard skills, tools, languages, platforms")
    soft_skills: List[str] = Field(default_factory=list, description="Interpersonal, problem-solving, and communication skills")
    education: List[EducationItem] = Field(default_factory=list, description="Educational background")
    projects: List[ProjectItem] = Field(default_factory=list, description="Academic, personal, or open-source projects")
    experience: List[ExperienceItem] = Field(default_factory=list, description="Professional or internship experience")
    explainable_score: ExplainableScore
    feedback: ResumeImprovementFeedback

    model_config = ConfigDict(extra="ignore")
