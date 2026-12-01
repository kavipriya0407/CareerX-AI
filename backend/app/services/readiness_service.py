import logging
from typing import List, Dict, Any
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
    Explainable 5-factor job readiness audit engine backed by PostgreSQL/SQLite:
      - 35% Technical Skills Alignment
      - 25% Project Experience & Scope
      - 15% Education & Coursework
      - 15% Verified Certifications & Proof
      - 10% Interview Readiness & Practice
    """

    @staticmethod
    def _criterion_status(score: float) -> str:
        if score >= 85.0:
            return "Outstanding"
        if score >= 75.0:
            return "Proficient"
        if score >= 60.0:
            return "Developing"
        return "Needs Action"

    @staticmethod
    def _overall_tier(overall: float) -> str:
        if overall >= 80.0:
            return "Job-Ready Tier"
        if overall >= 65.0:
            return "Competitive Tier"
        if overall >= 45.0:
            return "Developing Tier"
        return "Foundation Building"

    @staticmethod
    def _estimate_percentile(overall: float) -> float:
        if overall >= 85.0:
            return 92.0
        if overall >= 75.0:
            return 80.0
        if overall >= 60.0:
            return 62.0
        if overall >= 40.0:
            return 40.0
        return 20.0

    def calculate_and_persist_readiness(
        self,
        db: Session,
        user: User,
        force_snapshot: bool = False,
    ) -> ReadinessScoreResponse:
        """Compute live weighted readiness criteria and persist snapshot in career_scores."""
        overview = skill_gap_service.analyze_and_persist_all_gaps(db, user.id)
        top_career = overview.ranked_careers[0] if overview.ranked_careers else None

        latest_resume = (
            db.query(Resume)
            .filter(Resume.user_id == user.id)
            .order_by(Resume.created_at.desc())
            .first()
        )
        analysis = (latest_resume.structured_analysis or {}) if latest_resume else {}

        # 1. Technical Skills Alignment (35%)
        if overview.total_student_skills == 0:
            skills_score = 15.0
            skills_details = "No technical skills recorded yet. Upload your resume or add skills to compute alignment."
        else:
            top_pct = overview.highest_match_percentage
            breadth_bonus = min(10.0, overview.total_student_skills * 1.0)
            skills_score = round(min(100.0, top_pct * 0.9 + breadth_bonus), 1)
            matched_preview = ", ".join(top_career.existing_skills[:4]) if top_career else ""
            skills_details = (
                f"{overview.total_student_skills} verified skills; {round(top_pct, 1)}% match for "
                f"{overview.top_career_match or 'target track'}"
                + (f" ({matched_preview})." if matched_preview else ".")
            )

        # 2. Project Experience & Scope (25%)
        projects = analysis.get("projects", []) or []
        ai_breakdown = (analysis.get("explainable_score") or {}).get("breakdown") or {}
        if not latest_resume:
            projects_score = 20.0
            projects_details = "No resume uploaded yet. Upload a PDF resume containing project descriptions."
        elif ai_breakdown.get("projects_score") is not None:
            projects_score = round(float(ai_breakdown["projects_score"]), 1)
            projects_details = f"AI-audited across {len(projects)} documented resume project(s)."
        else:
            proj_count = len(projects)
            rich_descriptions = sum(
                1 for p in projects if len((p.get("description") or "").strip()) >= 30
            )
            projects_score = round(min(100.0, 30.0 + proj_count * 22.0 + rich_descriptions * 8.0), 1)
            projects_details = (
                f"{proj_count} technical project(s) parsed from '{latest_resume.filename}'."
                if proj_count
                else f"Resume '{latest_resume.filename}' uploaded; add detailed project bullets to raise score."
            )

        # 3. Education & Coursework (15%)
        edu_items = analysis.get("education", []) or []
        edu_score = 35.0
        edu_notes: List[str] = []
        if user.university:
            edu_score += 20.0
            edu_notes.append(user.university)
        if user.major:
            edu_score += 15.0
            edu_notes.append(user.major)
        if user.graduation_year:
            edu_score += 10.0
        if edu_items:
            edu_score += 15.0
            degree = edu_items[0].get("degree")
            if degree:
                edu_notes.append(degree)
        education_score = round(min(100.0, edu_score), 1)
        education_details = (
            "Verified academic profile: " + " • ".join(dict.fromkeys(edu_notes))
            if edu_notes
            else "Complete your university, major, and graduation year in Profile settings."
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
        certs_score = round(
            min(
                100.0,
                25.0 + completed_courses * 18.0 + in_progress_courses * 8.0 + completed_progress * 10.0,
            ),
            1,
        )
        certs_details = (
            f"{completed_courses} recommended course(s) completed, "
            f"{in_progress_courses} in progress, and {completed_progress} tracked skill milestone(s) mastered."
        )

        # 5. Interview Readiness & Practice (10%)
        interview_results = (
            db.query(InterviewResult)
            .filter(InterviewResult.user_id == user.id)
            .all()
        )
        if not interview_results:
            interview_score = 20.0
            interview_details = "No mock interview answers evaluated yet. Practice in AI Interview Prep."
        else:
            scores = [
                float((r.ai_feedback or {}).get("numeric_score", 7.0))
                for r in interview_results
            ]
            avg_10 = sum(scores) / len(scores)
            practice_bonus = min(15.0, len(scores) * 3.5)
            interview_score = round(min(100.0, (avg_10 * 8.5) + practice_bonus), 1)
            interview_details = (
                f"Evaluated {len(scores)} mock interview answer(s) with {round(avg_10, 1)}/10 average score."
            )

        criteria = [
            ReadinessCriterionItem(
                category="Technical Skills Alignment",
                weight="35%",
                weight_pct=35,
                score=skills_score,
                details=skills_details,
                status=self._criterion_status(skills_score),
            ),
            ReadinessCriterionItem(
                category="Project Experience & Scope",
                weight="25%",
                weight_pct=25,
                score=projects_score,
                details=projects_details,
                status=self._criterion_status(projects_score),
            ),
            ReadinessCriterionItem(
                category="Education & Coursework",
                weight="15%",
                weight_pct=15,
                score=education_score,
                details=education_details,
                status=self._criterion_status(education_score),
            ),
            ReadinessCriterionItem(
                category="Verified Certifications & Proof",
                weight="15%",
                weight_pct=15,
                score=certs_score,
                details=certs_details,
                status=self._criterion_status(certs_score),
            ),
            ReadinessCriterionItem(
                category="Interview Readiness & Practice",
                weight="10%",
                weight_pct=10,
                score=interview_score,
                details=interview_details,
                status=self._criterion_status(interview_score),
            ),
        ]

        overall_score = round(
            skills_score * 0.35
            + projects_score * 0.25
            + education_score * 0.15
            + certs_score * 0.15
            + interview_score * 0.10,
            1,
        )
        status_tier = self._overall_tier(overall_score)
        percentile = self._estimate_percentile(overall_score)

        # Identify lowest-scoring criterion for actionable next priority
        weakest = min(criteria, key=lambda c: c.score)
        next_priority = (
            f"Focus on '{weakest.category}' ({weakest.score}%): {weakest.details}"
        )

        breakdown_dict: Dict[str, Any] = {
            "technical": skills_score,
            "projects": projects_score,
            "education": education_score,
            "certifications": certs_score,
            "interview": interview_score,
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
            top_target_role=overview.top_career_match,
            next_priority=next_priority,
            criteria=criteria,
            score_history=[
                ReadinessHistoryPoint.model_validate(h) for h in reversed(history_rows)
            ],
            last_calculated_at=latest_saved.created_at if latest_saved else None,
        )


readiness_service = ReadinessService()
