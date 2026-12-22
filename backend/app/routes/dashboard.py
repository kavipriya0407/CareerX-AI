from typing import List, Optional, Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.resume import Resume
from app.models.skill import Skill
from app.models.career import Recommendation
from app.models.interview import InterviewResult
from app.models.progress import ProgressTracking
from app.utils.dependencies import get_current_user
from app.services.readiness_service import readiness_service
from app.services.skill_gap_service import skill_gap_service
from app.services.progress_service import progress_service
from app.schemas.dashboard import (
    DashboardOverviewResponse,
    DashboardResumeSummary,
    DashboardRoleSummary,
    DashboardActivityItem,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard Analytics"])


@router.get(
    "/overview",
    response_model=DashboardOverviewResponse,
    summary="Get real database-backed dashboard analytics across all student modules",
)
def get_dashboard_overview(
    target_role: Annotated[Optional[str], Query(description="Optional target role slug or title")] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Aggregate readiness audit, resume status, skill gap rankings, learning velocity,
    and chronological milestone activity for the authenticated student.
    """
    readiness = readiness_service.calculate_and_persist_readiness(db, current_user)
    gaps = skill_gap_service.analyze_and_persist_all_gaps(db, current_user.id, target_role=target_role)
    progress = progress_service.get_progress_overview(db, current_user.id)

    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .all()
    )
    latest_resume = resumes[0] if resumes else None

    if latest_resume:
        analysis = latest_resume.structured_analysis or {}
        has_ai = "explainable_score" in analysis
        resume_summary = DashboardResumeSummary(
            has_resume=True,
            total_resumes=len(resumes),
            latest_resume_id=latest_resume.id,
            latest_filename=latest_resume.filename,
            latest_resume_score=latest_resume.readiness_score,
            analysis_mode="AI Deep Analysis" if has_ai else "PyMuPDF Extracted",
            last_uploaded_at=latest_resume.created_at,
        )
    else:
        resume_summary = DashboardResumeSummary(
            has_resume=False,
            total_resumes=0,
            analysis_mode="Not Uploaded",
        )

    active_role = None
    if gaps.selected_target_role:
        active_role = next(
            (c for c in gaps.ranked_careers if c.role_slug == gaps.selected_target_role),
            None,
        )
    elif gaps.top_career_match and gaps.ranked_careers:
        active_role = next(
            (c for c in gaps.ranked_careers if c.role_title == gaps.top_career_match),
            None,
        )
    missing_skills_count = len(active_role.missing_skills) if active_role else 0

    recommended_roles: List[DashboardRoleSummary] = [
        DashboardRoleSummary(
            role_title=c.role_title,
            role_slug=c.role_slug,
            match_percentage=c.match_percentage,
            compatibility_level=c.compatibility_level,
            missing_count=len(c.missing_skills),
            skills_needed=c.recommended_skills[:3],
        )
        for c in gaps.ranked_careers[:4]
    ]

    # Build chronological activity stream from real DB records
    activities: List[DashboardActivityItem] = []

    for r in resumes[:3]:
        activities.append(
            DashboardActivityItem(
                id=f"resume-{r.id}",
                title=f"Uploaded & analyzed resume '{r.filename}'",
                timestamp=r.created_at,
                activity_type="resume",
            )
        )

    completed_recs = (
        db.query(Recommendation)
        .filter(
            Recommendation.user_id == current_user.id,
            Recommendation.status.in_(["Completed", "In Progress"]),
        )
        .order_by(Recommendation.created_at.desc())
        .limit(3)
        .all()
    )
    for rec in completed_recs:
        verb = "Completed" if rec.status == "Completed" else "Started"
        activities.append(
            DashboardActivityItem(
                id=f"course-{rec.id}",
                title=f"{verb} course '{rec.title}'",
                timestamp=rec.created_at,
                activity_type="course",
            )
        )

    interview_evals = (
        db.query(InterviewResult)
        .filter(InterviewResult.user_id == current_user.id)
        .order_by(InterviewResult.created_at.desc())
        .limit(3)
        .all()
    )
    for ev in interview_evals:
        activities.append(
            DashboardActivityItem(
                id=f"interview-{ev.id}",
                title=f"Completed mock interview evaluation ({ev.ai_score or 'Scored'})",
                timestamp=ev.created_at,
                activity_type="interview",
            )
        )

    recent_progress = (
        db.query(ProgressTracking)
        .filter(ProgressTracking.user_id == current_user.id)
        .order_by(ProgressTracking.created_at.desc())
        .limit(3)
        .all()
    )
    for pr in recent_progress:
        activities.append(
            DashboardActivityItem(
                id=f"progress-{pr.id}",
                title=f"Tracked '{pr.skill_name}' ({pr.status})",
                timestamp=pr.created_at,
                activity_type="progress",
            )
        )

    recent_skills = (
        db.query(Skill)
        .filter(Skill.user_id == current_user.id)
        .order_by(Skill.created_at.desc())
        .limit(2)
        .all()
    )
    for sk in recent_skills:
        activities.append(
            DashboardActivityItem(
                id=f"skill-{sk.id}",
                title=f"Verified skill '{sk.name}' in profile",
                timestamp=sk.created_at,
                activity_type="skill",
            )
        )

    activities.sort(key=lambda a: a.timestamp, reverse=True)

    return DashboardOverviewResponse(
        student_id=current_user.id,
        readiness_score=readiness.overall_score,
        status_tier=readiness.status_tier,
        percentile=readiness.percentile,
        data_coverage_pct=readiness.data_coverage_pct,
        next_priority=readiness.next_priority,
        criteria=readiness.criteria,
        resume_status=resume_summary,
        total_skills_identified=gaps.total_student_skills,
        missing_skills_count=missing_skills_count,
        top_target_role=gaps.top_career_match,
        weekly_hours=progress.weekly_hours,
        completed_progress_skills=progress.completed_skills,
        velocity_chart=progress.weekly_chart,
        recommended_roles=recommended_roles,
        recent_activities=activities[:6],
    )
