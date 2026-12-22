import logging
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.skill import Skill
from app.models.resume import Resume
from app.utils.dependencies import get_current_user
from app.services.ai_service import ai_service
from app.schemas.assistant import AssistantChatRequest, AssistantChatResponse

logger = logging.getLogger("careerx.assistant")
router = APIRouter(prefix="/assistant", tags=["AI Career Assistant"])


def _build_student_context(db: Session, user: User) -> str:
    """Summarize only the authenticated student's own profile/skills for tailored coaching."""
    parts = []
    profile_bits = [user.major, user.university, f"Class of {user.graduation_year}" if user.graduation_year else None]
    profile_line = ", ".join(p for p in profile_bits if p)
    if profile_line:
        parts.append(f"Profile: {profile_line}")

    skills = [
        s.name.strip()
        for s in db.query(Skill).filter(Skill.user_id == user.id).limit(20).all()
        if s.name and s.name.strip()
    ]
    if skills:
        parts.append(f"Verified skills: {', '.join(skills)}")

    latest_resume = (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc())
        .first()
    )
    if latest_resume and latest_resume.structured_analysis:
        analysis = latest_resume.structured_analysis
        proj_titles = [
            p.get("title") for p in (analysis.get("projects") or []) if isinstance(p, dict) and p.get("title")
        ][:3]
        if proj_titles:
            parts.append(f"Resume projects: {', '.join(proj_titles)}")

    return "\n".join(parts)


@router.post(
    "/chat",
    response_model=AssistantChatResponse,
    summary="Ask the Gemini-powered AI Career Assistant",
)
def chat_with_assistant(
    req: AssistantChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generate a beginner-friendly Gemini response for Python, Java, SQL, coding doubts,
    placement prep, resume guidance, or interview practice using the student's real context.
    """
    student_context = _build_student_context(db, current_user)
    history_dicts = [{"role": m.role, "content": m.content} for m in req.history]
    result = ai_service.chat_career_assistant(
        message=req.message,
        topic=req.topic,
        history=history_dicts,
        student_context=student_context,
    )
    logger.info(f"AI Career Assistant answered user {current_user.id} on topic '{req.topic}'.")
    return AssistantChatResponse(**result)
