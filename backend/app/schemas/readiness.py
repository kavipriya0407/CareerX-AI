from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional

from app.utils.datetime_utils import ISTDatetime, OptionalISTDatetime


class ReadinessCriterionItem(BaseModel):
    category: str
    weight: str
    weight_pct: int
    score: Optional[float] = None
    weighted_contribution: float = 0.0
    has_data: bool = False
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
    percentile: Optional[float] = None
    data_coverage_pct: int = 0
    evaluated_criteria_count: int = 0
    total_criteria_count: int = 5
    top_target_role: Optional[str] = None
    next_priority: str
    criteria: List[ReadinessCriterionItem] = Field(default_factory=list)
    score_history: List[ReadinessHistoryPoint] = Field(default_factory=list)
    last_calculated_at: OptionalISTDatetime = None
    disclaimer: str = (
        "Diagnostic assessment calculated strictly from your available profile, resume, course, and interview data "
        "(weights: 35% / 25% / 15% / 15% / 10%). No peer rankings or placeholder points are fabricated. "
        "Does not guarantee employment outcomes."
    )

    model_config = ConfigDict(from_attributes=True)
