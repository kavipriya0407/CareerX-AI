from typing import List, Literal, Optional
from pydantic import BaseModel, Field


AssistantTopic = Literal[
    "general",
    "python",
    "java",
    "sql",
    "coding",
    "placement",
    "resume",
    "interview",
]


class AssistantMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class AssistantChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000, description="Student question or doubt")
    topic: AssistantTopic = Field("general", description="Selected coaching topic")
    history: List[AssistantMessage] = Field(
        default_factory=list,
        max_length=12,
        description="Recent conversation turns for follow-up context",
    )


class AssistantChatResponse(BaseModel):
    reply: str
    topic: str = "general"
    key_points: List[str] = Field(default_factory=list)
    code_example: Optional[str] = None
    follow_up_prompts: List[str] = Field(default_factory=list)
    model_provider: str = "gemini"
    ai_powered: bool = True
