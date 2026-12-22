import logging
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.resume import Resume
from app.models.career import Recommendation, CareerScore
from app.models.interview import InterviewResult
from app.models.progress import ProgressTracking
from app.schemas.readiness import (
    ReadinessCriterionItem,
    ReadinessHistoryPoint,
    ReadinessScoreResponse,
)
from app.services.skill_gap_service import skill_gap_service

logger = logging.getLogger("careerx.readiness")


class ReadinessService:
    """
    Explainable 5-factor job readiness audit engine backed strictly by actual student data:
      - 35% Technical Skills Alignment
      - 25% Project Experience & Scope
      - 15% Education & Coursework
      - 15% Verified Certifications & Proof
      - 10% Interview Readiness & Practice

    Never injects fake floor points or fabricated peer percentiles.
    Criteria without real student data are explicitly marked "Not Enough Data" (score=None, contribution=0.0).
    """

    @staticmethod
    def _criterion_status(score: Optional[float], has_data: bool) -> str:
        if not has_data or score is None:
            return "Not Enough Data"
        if score >= 85.0:
            return "Outstanding"
        if score >= 75.0:
            return "Proficient"
        if score >= 60.0:
            return "Developing"
        return "Needs Action"

    @staticmethod
    def _overall_tier(overall: float, data_coverage_pct: int) -> str:
        if data_coverage_pct == 0:
            return "Not Enough Data"
        if overall >= 80.0:
            return "Job-Ready Tier"
        if overall >= 65.0:
            return "Competitive Tier"
        if overall >= 45.0:
            return "Developing Tier"
        return "Foundation Building"

    def calculate_and_persist_readiness(
        self,
        db: Session,
        user: User,
        force_snapshot: bool = False,
        target_role: Optional[str] = None,
    ) -> ReadinessScoreResponse:
        """Compute transparent weighted readiness criteria from actual DB records and persist snapshot."""
        overview = skill_gap_service.analyze_and_persist_all_gaps(db, user.id, target_role=target_role)
        top_career = (
            next((c for c in overview.ranked_careers if c.role_title == overview.top_career_match), None)
            if overview.top_career_match
            else None
        )

        latest_resume = (
            db.query(Resume)
            .filter(Resume.user_id == user.id)
            .order_by(Resume.created_at.desc(), Resume.id.desc())
            .first()
        )
        analysis = (latest_resume.structured_analysis or {}) if latest_resume else {}

        # 1. Technical Skills Alignment (35%)
        if overview.total_student_skills == 0:
            skills_has_data = False
            skills_score: Optional[float] = None
            skills_details = (
                "Not enough data: no technical skills recorded yet. "
                "Upload your resume or add skills to calculate alignment."
            )
        else:
            skills_has_data = True
            top_pct = overview.highest_match_percentage
            breadth_bonus = min(10.0, overview.total_student_skills * 1.0)
            skills_score = round(min(100.0, top_pct * 0.9 + breadth_bonus), 1)
            matched_preview = ", ".join(top_career.existing_skills[:4]) if top_career else ""
            if overview.top_career_match:
                skills_details = (
                    f"{overview.total_student_skills} skill(s) verified; {round(top_pct, 1)}% match for "
                    f"{overview.top_career_match}"
                    + (f" ({matched_preview})." if matched_preview else ".")
                )
            else:
                skills_details = (
                    f"{overview.total_student_skills} skill(s) recorded, with no matching required "
                    "skills against current target tracks yet."
                )

        # 2. Project Experience & Scope (25%)
        projects = analysis.get("projects", []) or []
        experience = analysis.get("experience", []) or []
        ai_breakdown = (analysis.get("explainable_score") or {}).get("breakdown") or {}
        ai_projects_score = ai_breakdown.get("projects_score")
        if not latest_resume:
            projects_has_data = False
            projects_score: Optional[float] = None
            projects_details = (
                "Not enough data: no resume uploaded yet. "
                "Upload a PDF resume containing projects or experience."
            )
        elif ai_projects_score is not None and float(ai_projects_score) > 0:
            projects_has_data = True
            projects_score = round(min(100.0, float(ai_projects_score)), 1)
            projects_details = (
                f"AI-audited across {len(projects)} project(s) and {len(experience)} experience entry(ies) "
                f"in '{latest_resume.filename}'."
            )
        elif projects or experience:
            projects_has_data = True
            proj_count = len(projects)
            exp_count = len(experience)
            rich_descriptions = sum(
                1 for p in projects if isinstance(p, dict) and len((p.get("description") or "").strip()) >= 30
            )
            projects_score = round(
                min(100.0, proj_count * 25.0 + exp_count * 20.0 + rich_descriptions * 10.0),
                1,
            )
            projects_details = (
                f"{proj_count} project(s) and {exp_count} experience entry(ies) extracted from '{latest_resume.filename}'."
            )
        else:
            projects_has_data = False
            projects_score = None
            projects_details = (
                f"Not enough data: no Projects or Experience section found in '{latest_resume.filename}'. "
                "Add projects with tech stack and measurable outcomes."
            )

        # 3. Education & Coursework (15%)
        edu_items = analysis.get("education", []) or []
        first_edu = edu_items[0] if edu_items and isinstance(edu_items[0], dict) else {}
        effective_university = user.university or first_edu.get("institution")
        effective_major = user.major or first_edu.get("degree")
        effective_grad_year = user.graduation_year or first_edu.get("graduation_year")

        edu_score_val = 0.0
        edu_notes: List[str] = []
        has_core_academic = bool(effective_university or effective_major or edu_items)
        if effective_university:
            edu_score_val += 35.0
            edu_notes.append(str(effective_university))
        if effective_major:
            edu_score_val += 25.0
            edu_notes.append(str(effective_major))
        if has_core_academic and effective_grad_year:
            edu_score_val += 15.0
            edu_notes.append(f"Class of {effective_grad_year}")
        if edu_items:
            edu_score_val += 25.0
            degree = first_edu.get("degree")
            if degree:
                edu_notes.append(str(degree))

        if edu_score_val > 0:
            education_has_data = True
            education_score: Optional[float] = round(min(100.0, edu_score_val), 1)
            education_details = "Verified academic data: " + " • ".join(dict.fromkeys(edu_notes))
        else:
            education_has_data = False
            education_score = None
            education_details = (
                "Not enough data: add your university, major, and graduation year in Profile "
                "or upload a resume with an Education section."
            )

        # 4. Verified Certifications & Proof (15%)
        completed_courses = (
            db.query(Recommendation)
            .filter(Recommendation.user_id == user.id, Recommendation.status == "Completed")
            .count()
        )
        in_progress_courses = (
            db.query(Recommendation)
            .filter(Recommendation.user_id == user.id, Recommendation.status == "In Progress")
            .count()
        )
        completed_progress = (
            db.query(ProgressTracking)
            .filter(ProgressTracking.user_id == user.id, ProgressTracking.status == "Completed")
            .count()
        )
        if completed_courses == 0 and in_progress_courses == 0 and completed_progress == 0:
            certs_has_data = False
            certs_score: Optional[float] = None
            certs_details = (
                "Not enough data: no completed/in-progress courses or mastered milestones logged yet."
            )
        else:
            certs_has_data = True
            certs_score = round(
                min(
                    100.0,
                    completed_courses * 25.0 + in_progress_courses * 10.0 + completed_progress * 15.0,
                ),
                1,
            )
            certs_details = (
                f"{completed_courses} course(s) completed, "
                f"{in_progress_courses} in progress, and {completed_progress} milestone(s) mastered."
            )

        # 5. Interview Readiness & Practice (10%)
        interview_results = (
            db.query(InterviewResult)
            .filter(InterviewResult.user_id == user.id)
            .all()
        )
        if not interview_results:
            interview_has_data = False
            interview_score: Optional[float] = None
            interview_details = (
                "Not enough data: no mock interview answers evaluated yet. "
                "Practice in AI Interview Prep."
            )
        else:
            interview_has_data = True
            scores = [
                float((r.ai_feedback or {}).get("numeric_score", 0.0))
                for r in interview_results
            ]
            avg_10 = sum(scores) / len(scores)
            practice_bonus = min(15.0, len(scores) * 3.5)
            interview_score = round(min(100.0, (avg_10 * 8.5) + practice_bonus), 1)
            interview_details = (
                f"Evaluated {len(scores)} mock interview answer(s) with {round(avg_10, 1)}/10 average score."
            )

        def _make_item(
            category: str,
            weight_pct: int,
            score: Optional[float],
            has_data: bool,
            details: str,
        ) -> ReadinessCriterionItem:
            contribution = round((score or 0.0) * (weight_pct / 100.0), 1) if has_data else 0.0
            return ReadinessCriterionItem(
                category=category,
                weight=f"{weight_pct}%",
                weight_pct=weight_pct,
                score=score,
                weighted_contribution=contribution,
                has_data=has_data,
                details=details,
                status=self._criterion_status(score, has_data),
            )

        criteria = [
            _make_item("Technical Skills Alignment", 35, skills_score, skills_has_data, skills_details),
            _make_item("Project Experience & Scope", 25, projects_score, projects_has_data, projects_details),
            _make_item("Education & Coursework", 15, education_score, education_has_data, education_details),
            _make_item("Verified Certifications & Proof", 15, certs_score, certs_has_data, certs_details),
            _make_item("Interview Readiness & Practice", 10, interview_score, interview_has_data, interview_details),
        ]

        data_coverage_pct = sum(c.weight_pct for c in criteria if c.has_data)
        evaluated_criteria_count = sum(1 for c in criteria if c.has_data)
        overall_score = round(sum(c.weighted_contribution for c in criteria), 1)
        status_tier = self._overall_tier(overall_score, data_coverage_pct)
        # Never fabricate peer rankings/percentiles without a real cohort comparison query
        percentile: Optional[float] = None

        # Prioritize missing highest-weight criterion first, otherwise lowest-scoring evaluated criterion
        missing_criteria = [c for c in criteria if not c.has_data]
        if missing_criteria:
            target = max(missing_criteria, key=lambda c: c.weight_pct)
            next_priority = (
                f"Add data for '{target.category}' ({target.weight} weight): {target.details}"
            )
        else:
            weakest = min(criteria, key=lambda c: c.score if c.score is not None else 0.0)
            next_priority = (
                f"Focus on '{weakest.category}' ({weakest.score}%): {weakest.details}"
            )

        breakdown_dict: Dict[str, Any] = {
            "technical": skills_score,
            "projects": projects_score,
            "education": education_score,
            "certifications": certs_score,
            "interview": interview_score,
            "data_coverage_pct": data_coverage_pct,
        }

        latest_saved = (
            db.query(CareerScore)
            .filter(CareerScore.user_id == user.id)
            .order_by(CareerScore.created_at.desc(), CareerScore.id.desc())
            .first()
        )

        should_insert = (
            force_snapshot
            or latest_saved is None
            or abs(latest_saved.overall_score - overall_score) >= 0.5
            or latest_saved.breakdown != breakdown_dict
        )
        if should_insert:
            snapshot = CareerScore(
                user_id=user.id,
                overall_score=overall_score,
                breakdown=breakdown_dict,
                percentile=percentile,
            )
            db.add(snapshot)
            db.commit()
            db.refresh(snapshot)
            latest_saved = snapshot

        history_rows = (
            db.query(CareerScore)
            .filter(CareerScore.user_id == user.id)
            .order_by(CareerScore.created_at.desc(), CareerScore.id.desc())
            .limit(10)
            .all()
        )

        return ReadinessScoreResponse(
            student_id=user.id,
            overall_score=overall_score,
            status_tier=status_tier,
            percentile=percentile,
            data_coverage_pct=data_coverage_pct,
            evaluated_criteria_count=evaluated_criteria_count,
            total_criteria_count=len(criteria),
            top_target_role=overview.top_career_match,
            next_priority=next_priority,
            criteria=criteria,
            score_history=[
                ReadinessHistoryPoint.model_validate(h) for h in reversed(history_rows)
            ],
            last_calculated_at=latest_saved.created_at if latest_saved else None,
        )


readiness_service = ReadinessService()
