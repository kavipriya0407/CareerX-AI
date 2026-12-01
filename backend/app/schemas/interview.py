from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional, Literal

from app.utils.datetime_utils import ISTDatetime, OptionalISTDatetime


class GeneratedInterviewQuestionAI(BaseModel):
    type: Literal["Technical", "Project Deep Dive", "HR / Behavioral"]
    role: str
    question: str = Field(..., min_length=10)
    context: str


class InterviewGenerationAIResponse(BaseModel):
    questions: List[GeneratedInterviewQuestionAI] = Field(..., min_length=1)


class InterviewEvaluationAIResponse(BaseModel):
    numeric_score: float = Field(..., ge=0.0, le=10.0)
    rating: str
    strengths: str
    improvements: str
    sample_key_points: List[str] = Field(default_factory=list)


class InterviewGenerateRequest(BaseModel):
    role_track: Optional[str] = Field(None, max_length=100)
    count: int = Field(5, ge=3, le=8)


class InterviewFeedbackItem(BaseModel):
    score: str
    numeric_score: float
    rating: str
    strengths: str
    improvements: str
    sample_key_points: List[str] = Field(default_factory=list)
    evaluated_at: OptionalISTDatetime = None


class InterviewQuestionItem(BaseModel):
    id: int
    type: str
    role: str
    question: str
    context: str
    created_at: ISTDatetime
    latest_answer: Optional[str] = None
    feedback: Optional[InterviewFeedbackItem] = None

    model_config = ConfigDict(from_attributes=True)


class InterviewSessionResponse(BaseModel):
    student_id: int
    role_track: str
    generation_mode: str  # "llm" or "resume_fallback"
    total_questions: int
    evaluated_count: int
    average_score: Optional[float] = None
    questions: List[InterviewQuestionItem] = Field(default_factory=list)


class InterviewEvaluateRequest(BaseModel):
    question_id: int
    answer: str = Field(..., min_length=10, max_length=5000)


class InterviewEvaluateResponse(BaseModel):
    question_id: int
    result_id: int
    score: str
    numeric_score: float
    rating: str
    strengths: str
    improvements: str
    sample_key_points: List[str] = Field(default_factory=list)
    evaluation_mode: str  # "llm" or "rubric_fallback"
    evaluated_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)
