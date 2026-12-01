from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional

from app.utils.datetime_utils import ISTDatetime, OptionalISTDatetime


class ReadinessCriterionItem(BaseModel):
    category: str
    weight: str
    weight_pct: int
    score: float
    details: str
    status: str


class ReadinessHistoryPoint(BaseModel):
    id: int
    overall_score: float
    percentile: Optional[float] = None
    created_at: ISTDatetime

    model_config = ConfigDict(from_attributes=True)


class ReadinessScoreResponse(BaseModel):
    student_id: int
    overall_score: float
    status_tier: str
    percentile: float
    top_target_role: Optional[str] = None
    next_priority: str
    criteria: List[ReadinessCriterionItem] = Field(default_factory=list)
    score_history: List[ReadinessHistoryPoint] = Field(default_factory=list)
    last_calculated_at: OptionalISTDatetime = None
    disclaimer: str = (
        "Diagnostic assessment for student preparation guidance. "
        "Does not guarantee employment outcomes."
    )

    model_config = ConfigDict(from_attributes=True)
