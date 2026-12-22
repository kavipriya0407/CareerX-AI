from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional, Annotated
import logging

from app.database import get_db
from app.models.user import User
from app.models.skill import Skill
from app.utils.dependencies import get_current_user
from app.services.skill_gap_service import skill_gap_service
from app.services.notification_service import notification_service
from app.schemas.skill_gap import (
    SkillCreateRequest,
    SkillResponse,
    CareerSkillGapItem,
    SkillGapOverviewResponse
)

logger = logging.getLogger("careerx.skills")
router = APIRouter(prefix="/skills", tags=["Skills & Gap Detection"])

# ---------------------------------------------------------
# Candidate Skills Management
# ---------------------------------------------------------

@router.get(
    "/my-skills",
    response_model=List[SkillResponse],
    summary="Get authenticated student's verified skills list"
)
def get_my_skills(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve all skills registered for the authenticated student."""
    skills = (
        db.query(Skill)
        .filter(Skill.user_id == current_user.id)
        .order_by(Skill.created_at.desc())
        .all()
    )
    return skills

@router.post(
    "/my-skills",
    response_model=SkillResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a skill to the student profile and recalculate gaps"
)
def add_my_skill(
    payload: SkillCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Manually add or register a skill to the student's profile.
    Automatically triggers skill gap recalculation.
    """
    cleaned_name = payload.name.strip()
    if not cleaned_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Skill name cannot be empty."
        )

    # Check for duplicate
    existing = (
        db.query(Skill)
        .filter(
            Skill.user_id == current_user.id,
            Skill.name.ilike(cleaned_name)
        )
        .first()
    )

    if existing:
        # Update category and proficiency if different
        existing.category = payload.category or existing.category
        existing.proficiency = payload.proficiency or existing.proficiency
        db.commit()
        db.refresh(existing)
        # Recalculate gaps
        skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id)
        return existing

    new_skill = Skill(
        user_id=current_user.id,
        name=cleaned_name,
        category=payload.category or "Technical",
        proficiency=payload.proficiency or "Intermediate",
        is_verified=True
    )
    db.add(new_skill)
    db.commit()
    db.refresh(new_skill)

    # Recalculate skill gaps with newly added skill
    skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id)
    notification_service.create_notification(
        db=db,
        user_id=current_user.id,
        title="Skill Added to Profile",
        message=f"Added '{new_skill.name}' and recalculated your 7 career role matches.",
        category="skills",
        link="/skill-gaps",
    )
    logger.info(f"Skill '{new_skill.name}' added for user {current_user.id}. Gaps recalculated.")
    return new_skill

@router.delete(
    "/my-skills/{skill_id}",
    summary="Remove a skill from candidate profile and recalculate gaps"
)
def delete_my_skill(
    skill_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a skill from student profile and update skill gaps."""
    skill = (
        db.query(Skill)
        .filter(Skill.id == skill_id, Skill.user_id == current_user.id)
        .first()
    )
    if not skill:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Skill with ID {skill_id} not found."
        )

    skill_name = skill.name
    db.delete(skill)
    db.commit()

    # Recalculate gaps after skill removal
    skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id)
    logger.info(f"Skill '{skill_name}' (ID {skill_id}) removed for user {current_user.id}.")
    return {"message": f"Skill '{skill_name}' removed successfully."}

# ---------------------------------------------------------
# Skill Gap Analysis & Career Role Compatibility
# ---------------------------------------------------------

@router.get(
    "/roles",
    summary="List available target career roles and their required skill counts"
)
def list_available_roles():
    """Return available tech career tracks for target-role selection."""
    from app.services.skill_gap_service import CAREER_ROLES_DATA
    return [
        {
            "slug": r["slug"],
            "title": r["title"],
            "demand_level": r["demand_level"],
            "description": r["description"],
            "required_skills_count": len(r["required_skills"]),
        }
        for r in CAREER_ROLES_DATA
    ]


@router.get(
    "/gaps",
    response_model=SkillGapOverviewResponse,
    summary="Get ranked skill gap analysis across all 7 careers for authenticated student"
)
def get_skill_gaps(
    target_role: Annotated[Optional[str], Query(description="Optional target role slug or title")] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieve personalized skill gap analysis across 7 career roles.
    Pass `target_role` to compute gaps focused on a selected role.
    """
    return skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id, target_role=target_role)

@router.get(
    "/gaps/{role_slug}",
    response_model=CareerSkillGapItem,
    summary="Get detailed skill gap diagnostic for a specific career role"
)
def get_career_role_gap(
    role_slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve skill gap diagnostic for a specific career slug (e.g. 'python-developer')."""
    overview = skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id)
    for career in overview.ranked_careers:
        if career.role_slug == role_slug:
            return career

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Career role '{role_slug}' not found."
    )

@router.post(
    "/recalculate",
    response_model=SkillGapOverviewResponse,
    summary="Force on-demand recalculation of all career skill gaps"
)
def recalculate_skill_gaps(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Force on-demand recalculation of skill gaps for the authenticated student."""
    return skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id)
