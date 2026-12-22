from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional, Annotated
import logging

from app.database import get_db
from app.config import settings
from app.models.user import User
from app.models.resume import Resume
from app.models.skill import Skill
from app.utils.dependencies import get_current_user
from app.services.resume_parser import resume_parser
from app.services.ai_service import ai_service
from app.services.skill_gap_service import skill_gap_service
from app.services.readiness_service import readiness_service
from app.services.notification_service import notification_service
from app.services.pdf_builder import build_ats_resume_pdf
from app.schemas.resume import (
    ResumeResponse,
    ResumeHistoryItem,
    GuestResumeAnalysisResponse,
    GuestRoleEvaluation,
)
from app.schemas.resume_builder import (
    ResumeBuilderEnhanceRequest,
    ResumeBuilderEnhanceResponse,
    ResumeBuilderExportRequest,
)
from app.schemas.ai import ResumeAIAnalysisResponse

logger = logging.getLogger("careerx.resume")
router = APIRouter(prefix="/resume", tags=["Resume Analyzer"])

def _sync_skills_to_user(db: Session, user_id: int, technical_skills: List[str], soft_skills: Optional[List[str]] = None):
    """Synchronize extracted technical and soft skills into candidate's skill profile."""
    existing_skills = {
        s.name.lower() for s in db.query(Skill).filter(Skill.user_id == user_id).all()
    }
    for skill_name in technical_skills:
        clean = skill_name.strip()
        if clean and clean.lower() not in existing_skills:
            new_skill = Skill(
                user_id=user_id,
                name=clean,
                category="Technical",
                proficiency="Extracted from Resume",
                is_verified=True
            )
            db.add(new_skill)
            existing_skills.add(clean.lower())

    if soft_skills:
        for skill_name in soft_skills:
            clean = skill_name.strip()
            if clean and clean.lower() not in existing_skills:
                new_skill = Skill(
                    user_id=user_id,
                    name=clean,
                    category="Soft Skill",
                    proficiency="Extracted from Resume",
                    is_verified=True
                )
                db.add(new_skill)
                existing_skills.add(clean.lower())
    db.commit()

def _extract_validated_pdf(file: UploadFile) -> tuple[bytes, int, str]:
    """Validate uploaded PDF filename/size and extract text via PyMuPDF."""
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file format. Only PDF files are supported."
        )

    try:
        content = file.file.read() if hasattr(file, "file") else file.read()
    except Exception:
        content = b""
    file_size = len(content)

    if file_size > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds the 5MB maximum limit."
        )

    raw_text = resume_parser.extract_text_from_pdf_bytes(content, filename=file.filename)
    return content, file_size, raw_text


def _run_resume_pipeline(
    raw_text: str, filename: str, trigger_ai: bool
) -> tuple[Dict[str, Any], float, str]:
    """Run LLM resume diagnostic when enabled/configured, falling back cleanly to local PyMuPDF parsing."""
    if trigger_ai and ai_service.is_configured():
        try:
            ai_result = ai_service.analyze_resume_text(raw_text, filename=filename)
            return (
                ai_result.model_dump(),
                ai_result.explainable_score.overall_score,
                "ai",
            )
        except Exception as exc:
            logger.warning(f"AI analysis failed during upload, falling back to local parsing: {exc}")

    structured_data = resume_parser.parse_sections(raw_text)
    readiness_score = structured_data.get("readiness_score", 70.0)
    return structured_data, readiness_score, "local_parser"


@router.post(
    "/guest-analyze",
    response_model=GuestResumeAnalysisResponse,
    summary="Guest Mode basic resume analysis without authentication or persistence"
)
def guest_analyze_resume(
    response: Response,
    file: UploadFile = File(...),
    target_role: Annotated[Optional[str], Form()] = None,
):
    """
    Analyze a single PDF resume for a guest visitor without login or database persistence.
    Returns separated Education, Skills, Projects, Experience, AI-suggested roles,
    and genuine role-specific skill gaps for the selected (or best-matched) target role.
    """
    if response is not None:
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    _, file_size, raw_text = _extract_validated_pdf(file)
    structured_data, readiness_score, analysis_source = _run_resume_pipeline(
        raw_text, filename=file.filename, trigger_ai=True
    )

    deduped_education = resume_parser.deduplicate_education(structured_data.get("education") or [])
    tech_skills = list(structured_data.get("technical_skills") or [])
    soft_skills = list(structured_data.get("soft_skills") or [])
    projects = list(structured_data.get("projects") or [])
    experience = list(structured_data.get("experience") or [])

    # Compute genuine role-specific skill gaps & AI-suggested roles from the actual resume skills
    candidate_skill_set = {
        s.strip() for s in (tech_skills + soft_skills) if isinstance(s, str) and s.strip()
    }
    for proj in projects:
        if isinstance(proj, dict):
            for t in (proj.get("technologies") or []):
                if isinstance(t, str) and t.strip():
                    candidate_skill_set.add(t.strip())

    role_eval = skill_gap_service.evaluate_skills_against_roles(
        candidate_skill_set, target_role=target_role
    )
    selected_eval = role_eval.get("selected_role")
    suggested_roles = [GuestRoleEvaluation(**r) for r in role_eval.get("suggested_roles", [])]
    all_role_evaluations = [GuestRoleEvaluation(**r) for r in role_eval.get("all_roles", [])]

    explainable = structured_data.get("explainable_score") or {}
    ai_feedback = structured_data.get("feedback") or structured_data.get("ai_feedback") or {}

    rating_category = explainable.get("rating_category") or ai_feedback.get("overall_rating")
    if not rating_category:
        if readiness_score >= 80:
            rating_category = "Competitive"
        elif readiness_score >= 60:
            rating_category = "Developing"
        else:
            rating_category = "Needs Work"

    strengths = [s for s in (ai_feedback.get("strengths") or []) if s][:3]
    improvement_areas = [
        s
        for s in (
            ai_feedback.get("actionable_suggestions")
            or ai_feedback.get("improvement_areas")
            or ai_feedback.get("weaknesses")
            or []
        )
        if s
    ][:3]

    return GuestResumeAnalysisResponse(
        filename=file.filename or "resume.pdf",
        file_size=file_size,
        analysis_source=analysis_source,
        readiness_score=round(float(readiness_score), 1),
        rating_category=rating_category,
        score_rationale=explainable.get("rationale"),
        technical_skills=tech_skills[:20],
        soft_skills=soft_skills[:12],
        education=deduped_education,
        projects=projects[:5],
        experience=experience[:5],
        projects_count=len(projects),
        experience_count=len(experience),
        selected_target_role=selected_eval["role_slug"] if selected_eval else None,
        selected_target_role_title=selected_eval["role_title"] if selected_eval else None,
        role_match_percentage=selected_eval["match_percentage"] if selected_eval else 0.0,
        matched_skills=selected_eval["existing_skills"] if selected_eval else [],
        missing_skills=selected_eval["missing_skills"] if selected_eval else [],
        missing_skills_count=selected_eval["missing_skills_count"] if selected_eval else 0,
        suggested_roles=suggested_roles,
        role_evaluations=all_role_evaluations,
        strengths=strengths,
        improvement_areas=improvement_areas,
        guest_mode=True,
    )


@router.post(
    "/upload",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload PDF resume, extract text via PyMuPDF, and optionally run AI analysis"
)
def upload_resume(
    file: UploadFile = File(...),
    trigger_ai: Annotated[
        bool,
        Query(description="Whether to automatically run LLM AI analysis upon upload"),
    ] = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Upload and parse student PDF resume.
    - Validates PDF MIME type and .pdf file extension.
    - Enforces 5MB size limit.
    - Extracts raw text stream locally using PyMuPDF (fitz).
    - If trigger_ai is True and AI_API_KEY is configured, performs real LLM analysis.
    - Otherwise performs local heuristic structural parsing.
    - Persists Resume record in the database.
    - Syncs identified skills into the candidate's skills database profile.
    """
    _, file_size, raw_text = _extract_validated_pdf(file)
    structured_data, readiness_score, _ = _run_resume_pipeline(
        raw_text, filename=file.filename, trigger_ai=bool(trigger_ai)
    )

    # Instantiate Resume database model
    new_resume = Resume(
        user_id=current_user.id,
        filename=file.filename,
        file_size=file_size,
        extracted_text=raw_text,
        structured_analysis=structured_data,
        readiness_score=readiness_score
    )

    db.add(new_resume)
    db.commit()
    db.refresh(new_resume)

    # Sync extracted skills into candidate's skills table
    tech_skills = structured_data.get("technical_skills", [])
    soft_skills = structured_data.get("soft_skills", [])
    _sync_skills_to_user(db, current_user.id, tech_skills, soft_skills)
    readiness_service.calculate_and_persist_readiness(db, current_user)

    notification_service.create_notification(
        db=db,
        user_id=current_user.id,
        title="Resume Parsed Successfully",
        message=f"Extracted {len(tech_skills)} technical skill(s) from '{new_resume.filename}'.",
        category="resume",
        link="/resume-analyzer",
    )

    logger.info(f"Resume {new_resume.id} successfully parsed and stored for user {current_user.id}")
    return new_resume

@router.post(
    "/{resume_id}/analyze",
    response_model=ResumeResponse,
    summary="Trigger genuine LLM AI deep diagnostic analysis on an uploaded resume"
)
def analyze_resume_with_ai(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Perform deep LLM AI analysis on an existing uploaded resume.
    - Validates resume ownership.
    - Analyzes extracted PDF text with genuine LLM (Gemini or OpenAI).
    - Generates explainable score, strengths, weaknesses, and actionable recommendations.
    - Updates database record with structured AI data.
    - Synchronizes newly identified technical & soft skills into candidate profile.
    """
    resume = (
        db.query(Resume)
        .filter(Resume.id == resume_id, Resume.user_id == current_user.id)
        .first()
    )

    if not resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Resume with ID {resume_id} not found."
        )

    if not resume.extracted_text or len(resume.extracted_text.strip()) < 30:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Resume has insufficient text for AI evaluation. Please re-upload a readable PDF."
        )

    # Invoke genuine AI service
    ai_result = ai_service.analyze_resume_text(resume.extracted_text, filename=resume.filename)
    analysis_dict = ai_result.model_dump()

    # Update resume record in database
    resume.structured_analysis = analysis_dict
    resume.readiness_score = ai_result.explainable_score.overall_score

    db.commit()
    db.refresh(resume)

    # Sync skills to database
    _sync_skills_to_user(
        db,
        current_user.id,
        ai_result.technical_skills,
        ai_result.soft_skills
    )
    readiness_service.calculate_and_persist_readiness(db, current_user)

    notification_service.create_notification(
        db=db,
        user_id=current_user.id,
        title="AI Resume Diagnostic Complete",
        message=f"'{resume.filename}' scored {round(resume.readiness_score or 0)}/100 ({ai_result.explainable_score.rating_category}).",
        category="resume",
        link="/resume-analyzer",
    )

    logger.info(f"AI analysis successfully completed and saved for resume {resume_id} (Score: {resume.readiness_score})")
    return resume

@router.get(
    "/history",
    response_model=List[ResumeHistoryItem],
    summary="List all uploaded resumes for current student"
)
def get_resume_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve history of uploaded and analyzed resumes for the authenticated student."""
    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .all()
    )

    history_items: List[ResumeHistoryItem] = []
    for r in resumes:
        analysis = r.structured_analysis or {}
        skills = analysis.get("technical_skills", [])
        history_items.append(
            ResumeHistoryItem(
                id=r.id,
                filename=r.filename,
                file_size=r.file_size,
                readiness_score=r.readiness_score,
                skills_count=len(skills),
                created_at=r.created_at
            )
        )
    return history_items

@router.get(
    "/{resume_id}",
    response_model=ResumeResponse,
    summary="Retrieve specific parsed resume by ID"
)
def get_resume_by_id(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve specific resume analysis record."""
    resume = (
        db.query(Resume)
        .filter(Resume.id == resume_id, Resume.user_id == current_user.id)
        .first()
    )
    if not resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Resume with ID {resume_id} was not found."
        )
    if resume.structured_analysis and isinstance(resume.structured_analysis, dict):
        edus = resume.structured_analysis.get("education")
        if isinstance(edus, list) and len(edus) > 1:
            deduped = resume_parser.deduplicate_education(edus)
            if len(deduped) != len(edus):
                updated_analysis = dict(resume.structured_analysis)
                updated_analysis["education"] = deduped
                resume.structured_analysis = updated_analysis
                db.commit()
                db.refresh(resume)
    return resume


@router.post(
    "/builder/enhance",
    response_model=ResumeBuilderEnhanceResponse,
    summary="Enhance a resume section into ATS-friendly phrasing using Gemini AI"
)
def enhance_resume_builder(
    req: ResumeBuilderEnhanceRequest,
    current_user: User = Depends(get_current_user),
):
    """Use Gemini AI to polish summary, project, or experience drafts without inventing fake facts."""
    result = ai_service.enhance_resume_builder_section(
        section=req.section,
        content=req.content,
        role_target=req.role_target,
        title_or_context=req.title_or_context,
    )
    logger.info(f"Enhanced resume builder '{req.section}' for user {current_user.id}")
    return ResumeBuilderEnhanceResponse(**result)


@router.post(
    "/builder/export-pdf",
    summary="Generate and download an ATS-friendly PDF resume"
)
def export_resume_builder_pdf(
    req: ResumeBuilderExportRequest,
    current_user: User = Depends(get_current_user),
):
    """Build a clean single-column ATS PDF document from the student's resume builder inputs."""
    pdf_bytes = build_ats_resume_pdf(req)
    safe_name = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in req.full_name.strip()) or "CareerX_Resume"
    filename = f"{safe_name}_ATS_Resume.pdf"
    logger.info(f"Exported ATS PDF ({len(pdf_bytes)} bytes) for user {current_user.id}")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )
