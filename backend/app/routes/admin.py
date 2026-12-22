import csv
import io
import logging
from typing import Optional, Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.models.resume import Resume
from app.models.skill import Skill
from app.models.career import CareerScore, JobRole, SkillGap, Recommendation
from app.models.interview import InterviewResult
from app.models.admin import CollegeDirectory, AdminActivityLog, UserFeedback
from app.services.ai_service import ai_service
from app.utils.dependencies import get_current_admin, get_current_user

logger = logging.getLogger("careerx.admin")

router = APIRouter(prefix="/admin", tags=["Admin Management"])
feedback_router = APIRouter(prefix="/feedback", tags=["Student Feedback"])


class AdminUserUpdateRequest(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = Field(None, pattern="^(ADMIN|STUDENT)$")


class AdminCollegeCreateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=200)
    short_name: Optional[str] = Field(None, max_length=100)
    city: Optional[str] = Field(None, max_length=120)
    state: Optional[str] = Field(None, max_length=120)
    country: str = Field("India", max_length=100)
    institution_type: str = Field("University / College", max_length=80)
    is_verified: bool = True


class AdminCollegeUpdateRequest(BaseModel):
    is_verified: Optional[bool] = None
    name: Optional[str] = Field(None, min_length=3, max_length=200)
    city: Optional[str] = Field(None, max_length=120)
    country: Optional[str] = Field(None, max_length=100)


class StudentFeedbackCreateRequest(BaseModel):
    category: str = Field("General", max_length=60)
    subject: str = Field(..., min_length=3, max_length=200)
    message: str = Field(..., min_length=5, max_length=2000)
    rating: Optional[int] = Field(None, ge=1, le=5)


class AdminFeedbackReplyRequest(BaseModel):
    status: Optional[str] = Field(None, pattern="^(Open|In Review|Resolved)$")
    admin_reply: Optional[str] = Field(None, max_length=1500)


def _log_admin_action(
    db: Session,
    admin: User,
    action: str,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    details: Optional[str] = None,
) -> None:
    db.add(AdminActivityLog(
        actor_user_id=admin.id,
        actor_email=admin.email,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details,
    ))


def _normalize_dt_sort_key(dt):
    if dt is None:
        return 0.0
    try:
        return dt.timestamp()
    except Exception:
        return 0.0


def _collect_platform_audit_logs(db: Session, limit: int = 50):
    """Aggregate real chronological audit events across ALL users (registrations, profile updates, resumes, admin actions)."""
    users_list = db.query(User).all()
    name_by_email = {u.email.lower(): u.full_name for u in users_list if u.email}

    events = []

    # 1. Explicit administrative audit records
    for log in (
        db.query(AdminActivityLog)
        .order_by(AdminActivityLog.created_at.desc(), AdminActivityLog.id.desc())
        .limit(limit)
        .all()
    ):
        email_low = (log.actor_email or "").lower()
        events.append({
            "id": f"admin-{log.id}",
            "actor_name": name_by_email.get(email_low) or "Administrator",
            "actor_email": log.actor_email or "admin@careerx.ai",
            "action": log.action,
            "target_type": log.target_type,
            "target_id": log.target_id,
            "details": log.details,
            "created_at": log.created_at,
        })

    # 2. All user registrations & profile updates
    for u in users_list:
        events.append({
            "id": f"reg-{u.id}",
            "actor_name": u.full_name,
            "actor_email": u.email,
            "action": "USER_REGISTERED",
            "target_type": "User",
            "target_id": str(u.id),
            "details": f"{u.full_name} ({u.email}) registered as {u.role}",
            "created_at": u.created_at,
        })
        if u.updated_at and u.created_at:
            diff_sec = abs(_normalize_dt_sort_key(u.updated_at) - _normalize_dt_sort_key(u.created_at))
            if diff_sec > 5:
                events.append({
                    "id": f"prof-{u.id}",
                    "actor_name": u.full_name,
                    "actor_email": u.email,
                    "action": "PROFILE_UPDATED",
                    "target_type": "User",
                    "target_id": str(u.id),
                    "details": f"{u.full_name} updated profile details",
                    "created_at": u.updated_at,
                })

    # 3. Resume uploads across all students
    resume_rows = (
        db.query(Resume, User)
        .join(User, Resume.user_id == User.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .limit(limit)
        .all()
    )
    for r, u in resume_rows:
        score_str = f" (Score: {round(r.readiness_score)}%)" if r.readiness_score is not None else ""
        events.append({
            "id": f"resume-{r.id}",
            "actor_name": u.full_name,
            "actor_email": u.email,
            "action": "RESUME_UPLOADED",
            "target_type": "Resume",
            "target_id": str(r.id),
            "details": f"{u.full_name} uploaded '{r.filename}'{score_str}",
            "created_at": r.created_at,
        })

    events.sort(key=lambda item: _normalize_dt_sort_key(item.get("created_at")), reverse=True)
    return events[:limit]


@router.get("/overview", summary="Admin platform overview metrics")
def get_admin_overview(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    total_students = db.query(User).filter(User.role == "STUDENT").count()
    active_students = db.query(User).filter(User.role == "STUDENT", User.is_active.is_(True)).count()
    total_resumes = db.query(Resume).count()
    total_skills = db.query(Skill).count()
    total_interviews = db.query(InterviewResult).count()
    total_colleges = db.query(CollegeDirectory).count()
    pending_colleges = db.query(CollegeDirectory).filter(CollegeDirectory.is_verified.is_(False)).count()
    open_feedback = db.query(UserFeedback).filter(UserFeedback.status != "Resolved").count()

    avg_resume_score = db.query(func.avg(Resume.readiness_score)).scalar()
    latest_scores = db.query(func.avg(CareerScore.overall_score)).scalar()

    recent_logs = _collect_platform_audit_logs(db, limit=25)

    return {
        "total_users": total_users,
        "total_students": total_students,
        "active_students": active_students,
        "total_resumes": total_resumes,
        "total_skills": total_skills,
        "total_interviews": total_interviews,
        "total_colleges": total_colleges,
        "pending_colleges": pending_colleges,
        "open_feedback": open_feedback,
        "avg_resume_score": round(float(avg_resume_score or 0.0), 1),
        "avg_readiness_score": round(float(latest_scores or 0.0), 1),
        "gemini": {
            "provider": settings.LLM_PROVIDER,
            "model": settings.AI_MODEL_NAME,
            "configured": ai_service.is_configured(),
        },
        "recent_logs": recent_logs,
    }


@router.get("/users", summary="List and search all platform users")
def list_users(
    q: Annotated[Optional[str], Query()] = "",
    role: Annotated[Optional[str], Query()] = None,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    stmt = db.query(User)
    if role and role.upper() in ("ADMIN", "STUDENT"):
        stmt = stmt.filter(User.role == role.upper())
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.filter(
            (User.full_name.ilike(like))
            | (User.email.ilike(like))
            | (User.university.ilike(like))
        )
    users = stmt.order_by(User.created_at.desc(), User.id.desc()).all()

    results = []
    for u in users:
        resumes_count = db.query(Resume).filter(Resume.user_id == u.id).count()
        skills_count = db.query(Skill).filter(Skill.user_id == u.id).count()
        latest_cs = (
            db.query(CareerScore)
            .filter(CareerScore.user_id == u.id)
            .order_by(CareerScore.created_at.desc(), CareerScore.id.desc())
            .first()
        )
        results.append({
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "university": u.university,
            "major": u.major,
            "graduation_year": u.graduation_year,
            "is_active": u.is_active,
            "resumes_count": resumes_count,
            "skills_count": skills_count,
            "readiness_score": round(latest_cs.overall_score, 1) if latest_cs else None,
            "created_at": u.created_at,
        })
    return {"users": results, "total": len(results)}


@router.patch("/users/{user_id}", summary="Activate/deactivate user or update role")
def update_user_status_or_role(
    user_id: int,
    req: AdminUserUpdateRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == admin.id:
        if req.is_active is False or (req.role and req.role != "ADMIN"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Administrators cannot deactivate or demote their own account.",
            )

    if req.is_active is not None:
        target.is_active = req.is_active
    if req.role is not None:
        target.role = req.role.upper()

    _log_admin_action(
        db,
        admin,
        "USER_UPDATED",
        "User",
        str(target.id),
        f"Updated {target.email}: active={target.is_active}, role={target.role}",
    )
    db.commit()
    db.refresh(target)
    return {
        "id": target.id,
        "email": target.email,
        "role": target.role,
        "is_active": target.is_active,
    }


@router.delete("/users/{user_id}", summary="Delete a non-self user account")
def delete_user_account(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own administrator account.")

    email = target.email
    db.delete(target)
    _log_admin_action(db, admin, "USER_DELETED", "User", str(user_id), f"Deleted account {email}")
    db.commit()
    return {"message": f"User '{email}' deleted successfully."}


@router.get("/resumes", summary="Resume analytics across all students")
def get_admin_resumes(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Resume, User)
        .join(User, Resume.user_id == User.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .limit(100)
        .all()
    )
    items = []
    ai_count = 0
    for r, u in rows:
        analysis = r.structured_analysis or {}
        is_ai = "explainable_score" in analysis
        if is_ai:
            ai_count += 1
        items.append({
            "id": r.id,
            "filename": r.filename,
            "file_size": r.file_size,
            "student_name": u.full_name,
            "student_email": u.email,
            "readiness_score": r.readiness_score,
            "skills_count": len(analysis.get("technical_skills", []) or []),
            "analysis_mode": "AI Deep Diagnostic" if is_ai else "PyMuPDF Local",
            "created_at": r.created_at,
        })
    return {
        "total_resumes": len(items),
        "ai_analyzed_count": ai_count,
        "resumes": items,
    }


@router.get("/careers", summary="Aggregated career role & skill gap analytics")
def get_admin_career_analytics(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    roles = db.query(JobRole).all()
    role_stats = []
    for role in roles:
        gaps = db.query(SkillGap).filter(SkillGap.job_role_id == role.id).all()
        avg_match = round(sum(g.match_percentage for g in gaps) / len(gaps), 1) if gaps else 0.0
        role_stats.append({
            "role_title": role.title,
            "role_slug": role.slug,
            "demand_level": role.demand_level,
            "evaluated_students": len(gaps),
            "avg_match_percentage": avg_match,
        })
    role_stats.sort(key=lambda x: x["avg_match_percentage"], reverse=True)

    top_skills_rows = (
        db.query(Skill.name, func.count(Skill.id).label("cnt"))
        .group_by(Skill.name)
        .order_by(func.count(Skill.id).desc())
        .limit(12)
        .all()
    )
    return {
        "roles": role_stats,
        "top_student_skills": [{"name": row[0], "count": row[1]} for row in top_skills_rows],
    }


@router.get("/gemini-monitor", summary="Gemini AI configuration & usage monitoring")
def get_gemini_monitor(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    ai_resumes = 0
    for (analysis,) in db.query(Resume.structured_analysis).all():
        if isinstance(analysis, dict) and "explainable_score" in analysis:
            ai_resumes += 1
    interviews_evaluated = db.query(InterviewResult).count()
    courses_tracked = db.query(Recommendation).count()

    return {
        "provider": settings.LLM_PROVIDER,
        "model_name": settings.AI_MODEL_NAME,
        "api_key_configured": ai_service.is_configured(),
        "timeout_seconds": settings.AI_REQUEST_TIMEOUT_SECONDS,
        "ai_resume_diagnostics": ai_resumes,
        "interview_evaluations": interviews_evaluated,
        "course_recommendations_synced": courses_tracked,
    }


@router.get("/activity-logs", summary="Chronological administrative and platform audit logs")
def get_admin_activity_logs(
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return {"logs": _collect_platform_audit_logs(db, limit=limit)}


@router.get("/colleges", summary="Admin view of full college directory")
def admin_list_colleges(
    q: Annotated[Optional[str], Query()] = "",
    verified: Annotated[Optional[bool], Query()] = None,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    stmt = db.query(CollegeDirectory)
    if verified is not None:
        stmt = stmt.filter(CollegeDirectory.is_verified.is_(verified))
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.filter(
            CollegeDirectory.name.ilike(like)
            | CollegeDirectory.city.ilike(like)
            | CollegeDirectory.country.ilike(like)
        )
    colleges = stmt.order_by(CollegeDirectory.is_verified.asc(), CollegeDirectory.name.asc()).all()
    return {
        "colleges": [
            {
                "id": c.id,
                "name": c.name,
                "short": c.short_name or "",
                "city": c.city or "",
                "state": c.state or "",
                "country": c.country or "India",
                "type": c.institution_type,
                "verified": c.is_verified,
                "created_at": c.created_at,
            }
            for c in colleges
        ]
    }


@router.post("/colleges", status_code=status.HTTP_201_CREATED, summary="Admin add college to directory")
def admin_create_college(
    req: AdminCollegeCreateRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(CollegeDirectory)
        .filter(func.lower(CollegeDirectory.name) == req.name.strip().lower())
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="College already exists in the directory.")

    entry = CollegeDirectory(
        name=req.name.strip(),
        short_name=req.short_name.strip() if req.short_name else None,
        city=req.city.strip() if req.city else None,
        state=req.state.strip() if req.state else None,
        country=req.country.strip() or "India",
        institution_type=req.institution_type.strip() or "University / College",
        is_verified=req.is_verified,
        added_by_user_id=admin.id,
    )
    db.add(entry)
    _log_admin_action(db, admin, "COLLEGE_ADDED", "CollegeDirectory", entry.name, f"Added {entry.name}")
    db.commit()
    db.refresh(entry)
    return {"id": entry.id, "name": entry.name, "verified": entry.is_verified}


@router.patch("/colleges/{college_id}", summary="Admin verify or update a college entry")
def admin_update_college(
    college_id: int,
    req: AdminCollegeUpdateRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    entry = db.query(CollegeDirectory).filter(CollegeDirectory.id == college_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="College entry not found.")
    if req.is_verified is not None:
        entry.is_verified = req.is_verified
    if req.name is not None:
        entry.name = req.name.strip()
    if req.city is not None:
        entry.city = req.city.strip() or None
    if req.country is not None:
        entry.country = req.country.strip() or "India"

    _log_admin_action(db, admin, "COLLEGE_UPDATED", "CollegeDirectory", str(entry.id), f"Verified={entry.is_verified}")
    db.commit()
    return {"id": entry.id, "name": entry.name, "verified": entry.is_verified}


@router.delete("/colleges/{college_id}", summary="Admin delete a college entry")
def admin_delete_college(
    college_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    entry = db.query(CollegeDirectory).filter(CollegeDirectory.id == college_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="College entry not found.")
    name = entry.name
    db.delete(entry)
    _log_admin_action(db, admin, "COLLEGE_DELETED", "CollegeDirectory", str(college_id), f"Deleted {name}")
    db.commit()
    return {"message": f"Removed '{name}' from directory."}


@router.get("/feedback", summary="List all student feedback & issue reports")
def admin_list_feedback(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(UserFeedback).order_by(UserFeedback.created_at.desc(), UserFeedback.id.desc()).all()
    return {
        "feedback": [
            {
                "id": f.id,
                "user_id": f.user_id,
                "user_email": f.user_email,
                "category": f.category,
                "subject": f.subject,
                "message": f.message,
                "rating": f.rating,
                "status": f.status,
                "admin_reply": f.admin_reply,
                "created_at": f.created_at,
            }
            for f in rows
        ]
    }


@router.patch("/feedback/{feedback_id}", summary="Admin update status or reply to feedback")
def admin_update_feedback(
    feedback_id: int,
    req: AdminFeedbackReplyRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    fb = db.query(UserFeedback).filter(UserFeedback.id == feedback_id).first()
    if not fb:
        raise HTTPException(status_code=404, detail="Feedback entry not found.")
    if req.status is not None:
        fb.status = req.status
    if req.admin_reply is not None:
        fb.admin_reply = req.admin_reply.strip() or None
    _log_admin_action(db, admin, "FEEDBACK_UPDATED", "UserFeedback", str(fb.id), f"Status={fb.status}")
    db.commit()
    return {"id": fb.id, "status": fb.status, "admin_reply": fb.admin_reply}


@router.get("/reports/export", summary="Export student readiness & resume CSV report")
def admin_export_csv_report(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["User ID", "Full Name", "Email", "Role", "University", "Major", "Resumes", "Skills", "Readiness Score"])
    users = db.query(User).order_by(User.id.asc()).all()
    for u in users:
        resumes_count = db.query(Resume).filter(Resume.user_id == u.id).count()
        skills_count = db.query(Skill).filter(Skill.user_id == u.id).count()
        cs = (
            db.query(CareerScore)
            .filter(CareerScore.user_id == u.id)
            .order_by(CareerScore.created_at.desc(), CareerScore.id.desc())
            .first()
        )
        writer.writerow([
            u.id,
            u.full_name,
            u.email,
            u.role,
            u.university or "",
            u.major or "",
            resumes_count,
            skills_count,
            round(cs.overall_score, 1) if cs else "Not Calculated",
        ])

    _log_admin_action(db, admin, "REPORT_EXPORTED", "CSV", "students_report", "Exported CSV report")
    db.commit()
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="careerx_admin_report.csv"'},
    )


@feedback_router.post("", status_code=status.HTTP_201_CREATED, summary="Submit student feedback")
def submit_feedback(
    req: StudentFeedbackCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    fb = UserFeedback(
        user_id=current_user.id,
        user_email=current_user.email,
        category=req.category.strip() or "General",
        subject=req.subject.strip(),
        message=req.message.strip(),
        rating=req.rating,
        status="Open",
    )
    db.add(fb)
    db.commit()
    db.refresh(fb)
    return {"id": fb.id, "status": fb.status, "message": "Thank you! Your feedback has been submitted."}


@feedback_router.get("/my", summary="Get authenticated student's feedback submissions")
def get_my_feedback(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(UserFeedback)
        .filter(UserFeedback.user_id == current_user.id)
        .order_by(UserFeedback.created_at.desc())
        .all()
    )
    return {"feedback": [{"id": f.id, "subject": f.subject, "status": f.status, "admin_reply": f.admin_reply, "created_at": f.created_at} for f in rows]}
