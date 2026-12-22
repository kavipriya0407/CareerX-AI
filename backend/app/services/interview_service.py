import logging
import re
from typing import List, Dict, Any, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.models.interview import InterviewQuestion, InterviewResult
from app.models.resume import Resume
from app.models.skill import Skill
from app.schemas.interview import (
    InterviewQuestionItem,
    InterviewFeedbackItem,
    InterviewSessionResponse,
    InterviewEvaluateResponse,
)
from app.services.ai_service import ai_service
from app.services.skill_gap_service import skill_gap_service

logger = logging.getLogger("careerx.interview")

ROLE_QUESTION_BANK: Dict[str, List[Tuple[str, str]]] = {
    "Python Developer": [
        (
            "Technical",
            "How do Python generators and async/await coroutines differ in how they manage memory and I/O concurrency in a FastAPI service?",
        ),
        (
            "Technical",
            "How would you design database connection pooling, indexing, and background job retries using PostgreSQL, Redis, and Celery?",
        ),
    ],
    "Java Developer": [
        (
            "Technical",
            "Explain how Spring Boot dependency injection and Hibernate lazy loading work, and how you avoid the N+1 query problem.",
        ),
        (
            "Technical",
            "How do you design idempotent REST microservices with Kafka event consumers and graceful retry handling?",
        ),
    ],
    "Data Analyst": [
        (
            "Technical",
            "Explain the difference between INNER JOIN, LEFT JOIN, and window functions (ROW_NUMBER vs RANK) when auditing KPI metrics in SQL.",
        ),
        (
            "Technical",
            "How do you handle missing values, outliers, and skewed distributions before publishing an executive dashboard?",
        ),
    ],
    "Data Scientist": [
        (
            "Technical",
            "How do you diagnose and resolve overfitting vs underfitting when tuning a tree-based or linear predictive model?",
        ),
        (
            "Technical",
            "Explain why precision-recall AUC is often preferred over accuracy for imbalanced classification problems.",
        ),
    ],
    "Machine Learning Engineer": [
        (
            "Technical",
            "How do you prevent training-serving skew and monitor data drift after deploying a model behind a containerized FastAPI endpoint?",
        ),
        (
            "Technical",
            "Compare batch inference vs real-time inference architectures and explain the latency/throughput trade-offs.",
        ),
    ],
    "Full Stack Developer": [
        (
            "Technical",
            "How do JWT authentication, CORS policies, and React state synchronization work together to protect an authenticated SPA?",
        ),
        (
            "Technical",
            "How do you prevent unnecessary React re-renders and optimize slow PostgreSQL-backed API endpoints?",
        ),
    ],
    "AI Engineer": [
        (
            "Technical",
            "Explain how chunking strategy, embedding model selection, and hybrid retrieval affect accuracy in a RAG architecture.",
        ),
        (
            "Technical",
            "How do you enforce structured JSON outputs, timeouts, and hallucination guardrails in production LLM pipelines?",
        ),
    ],
}


class InterviewService:
    """
    Service for AI-powered mock interview question generation, answer evaluation,
    and persistent session tracking in InterviewQuestion & InterviewResult tables.
    """

    @staticmethod
    def _has_live_ai_key() -> bool:
        return ai_service.is_configured()

    def _get_candidate_context(
        self, db: Session, user_id: int
    ) -> Tuple[str, List[str], List[Dict[str, Any]], str]:
        """Gather target role, verified skills, resume projects, and raw text."""
        overview = skill_gap_service.analyze_and_persist_all_gaps(db, user_id)
        default_role = overview.top_career_match or "Full Stack Developer"

        db_skills = [
            s.name for s in db.query(Skill).filter(Skill.user_id == user_id).all() if s.name
        ]
        latest_resume = (
            db.query(Resume)
            .filter(Resume.user_id == user_id)
            .order_by(Resume.created_at.desc())
            .first()
        )

        projects: List[Dict[str, Any]] = []
        resume_excerpt = ""
        resume_skills: List[str] = []

        if latest_resume:
            resume_excerpt = latest_resume.extracted_text or ""
            analysis = latest_resume.structured_analysis or {}
            projects = analysis.get("projects", []) or []
            resume_skills = analysis.get("technical_skills", []) or []

        merged_skills = list(dict.fromkeys(db_skills + resume_skills))
        return default_role, merged_skills, projects, resume_excerpt

    @staticmethod
    def _generate_fallback_questions(
        role_track: str,
        skills: List[str],
        projects: List[Dict[str, Any]],
        count: int,
    ) -> List[Dict[str, str]]:
        """
        Resume- and skill-aware deterministic fallback when AI_API_KEY is not configured.
        """
        bank = ROLE_QUESTION_BANK.get(role_track, ROLE_QUESTION_BANK["Python Developer"])
        generated: List[Dict[str, str]] = []

        for q_type, q_text in bank:
            generated.append(
                {
                    "type": q_type,
                    "role": role_track,
                    "question": q_text,
                    "context": f"Core {role_track} technical benchmark",
                }
            )

        # Project Deep Dive based on actual resume project if available
        if projects:
            first_proj = projects[0]
            proj_title = first_proj.get("title") or "your recent technical project"
            proj_tech = first_proj.get("technologies") or first_proj.get("tech") or ", ".join(skills[:3]) or "modern stack"
            if isinstance(proj_tech, list):
                proj_tech = ", ".join(proj_tech)
            generated.append(
                {
                    "type": "Project Deep Dive",
                    "role": role_track,
                    "question": (
                        f"In your project '{proj_title}' ({proj_tech}), what was the hardest architectural "
                        f"bottleneck or bug you encountered, and what trade-offs guided your final design?"
                    ),
                    "context": f"Based on your resume project: {proj_title}",
                }
            )
        else:
            focus_skill = skills[0] if skills else role_track
            generated.append(
                {
                    "type": "Project Deep Dive",
                    "role": role_track,
                    "question": (
                        f"Walk through a system or feature you built using {focus_skill}. How did you structure "
                        f"error handling, data validation, and automated testing?"
                    ),
                    "context": f"Tailored to your {focus_skill} background",
                }
            )

        # Skill-specific question if candidate has multiple skills
        if len(skills) >= 2:
            generated.append(
                {
                    "type": "Technical",
                    "role": role_track,
                    "question": (
                        f"You list {skills[0]} and {skills[1]} in your profile. How would you integrate them cleanly "
                        f"in a production {role_track} service, and how would you debug latency issues between them?"
                    ),
                    "context": f"Based on your verified skills: {skills[0]}, {skills[1]}",
                }
            )

        # HR / Behavioral question
        generated.append(
            {
                "type": "HR / Behavioral",
                "role": role_track,
                "question": (
                    "Tell me about a time you received critical feedback on your code or project architecture, "
                    "or had to learn an unfamiliar technology under a tight deadline. How did you handle it?"
                ),
                "context": f"Engineering Teamwork • Behavioral assessment for {role_track}",
            }
        )

        # Additional behavioral/system question if count > len(generated)
        if len(generated) < count:
            generated.append(
                {
                    "type": "HR / Behavioral",
                    "role": role_track,
                    "question": (
                        "Describe a project where requirements changed mid-way. How did you reprioritize tasks "
                        "and communicate scope impacts to your team?"
                    ),
                    "context": f"Ownership & Prioritization • Communication assessment for {role_track}",
                }
            )

        return generated[:count]

    @staticmethod
    def _evaluate_fallback_answer(
        question_text: str,
        question_type: str,
        student_answer: str,
    ) -> Dict[str, Any]:
        """
        Structured rubric-based fallback evaluator when AI_API_KEY is unconfigured.
        Grades based on length, technical terminology, trade-off reasoning, and clarity.
        """
        clean = student_answer.strip()
        words = re.findall(r"\b\w+\b", clean)
        word_count = len(words)
        lower = clean.lower()

        # Check structural & technical depth signals
        reasoning_markers = [
            "because", "trade-off", "tradeoff", "latency", "complexity", "scale", "cache",
            "index", "async", "thread", "error", "test", "security", "validation", "database",
            "example", "result", "learned", "improved", "metric", "architecture", "memory",
        ]
        hits = sum(1 for m in reasoning_markers if m in lower)

        base_score = 4.5
        if word_count >= 25:
            base_score += 1.5
        if word_count >= 50:
            base_score += 1.0
        if word_count >= 80:
            base_score += 0.5
        base_score += min(hits * 0.6, 2.2)

        numeric_score = round(min(9.5, max(3.5, base_score)), 1)

        if numeric_score >= 8.5:
            rating = "Strong Technical Demonstration"
        elif numeric_score >= 7.0:
            rating = "Solid Foundation"
        elif numeric_score >= 5.5:
            rating = "Developing Response"
        else:
            rating = "Needs Deeper Detail"

        strengths = (
            f"Provided a structured {word_count}-word response addressing the {question_type.lower()} prompt"
            + (
                " with relevant engineering reasoning and trade-off awareness."
                if hits >= 2
                else "."
            )
        )

        improvements = (
            "Expand with concrete production metrics, failure-mode handling, and explicit architectural trade-offs "
            "(latency, memory, or maintainability)."
            if numeric_score < 8.5
            else "Strong coverage; consider mentioning one edge case or monitoring metric to make it senior-ready."
        )

        key_points = [
            "State the core mechanism or decision clearly up front",
            "Compare at least one alternative approach and its trade-offs",
            "Back up the explanation with a concrete project example or measurable outcome",
        ]

        return {
            "numeric_score": numeric_score,
            "rating": rating,
            "strengths": strengths,
            "improvements": improvements,
            "sample_key_points": key_points,
        }

    @staticmethod
    def _build_session_response(
        db: Session,
        user_id: int,
        questions: List[InterviewQuestion],
        role_track: str,
        generation_mode: str,
    ) -> InterviewSessionResponse:
        question_ids = [q.id for q in questions]
        results_by_qid: Dict[int, InterviewResult] = {}

        if question_ids:
            results = (
                db.query(InterviewResult)
                .filter(
                    InterviewResult.user_id == user_id,
                    InterviewResult.question_id.in_(question_ids),
                )
                .order_by(InterviewResult.created_at.asc())
                .all()
            )
            for res in results:
                results_by_qid[res.question_id] = res

        items: List[InterviewQuestionItem] = []
        numeric_scores: List[float] = []

        for q in questions:
            res = results_by_qid.get(q.id)
            feedback_item: Optional[InterviewFeedbackItem] = None
            latest_answer: Optional[str] = None

            if res:
                latest_answer = res.student_answer
                fb = res.ai_feedback or {}
                num_score = float(fb.get("numeric_score", 7.5))
                numeric_scores.append(num_score)
                feedback_item = InterviewFeedbackItem(
                    score=res.ai_score or f"{num_score} / 10",
                    numeric_score=num_score,
                    rating=res.ai_rating or "Evaluated",
                    strengths=fb.get("strengths", ""),
                    improvements=fb.get("improvements", ""),
                    sample_key_points=fb.get("sample_key_points", []),
                    evaluated_at=res.created_at,
                )

            items.append(
                InterviewQuestionItem(
                    id=q.id,
                    type=q.question_type,
                    role=q.role_track,
                    question=q.question_text,
                    context=q.context or f"Tailored for {q.role_track}",
                    created_at=q.created_at,
                    latest_answer=latest_answer,
                    feedback=feedback_item,
                )
            )

        avg_score = round(sum(numeric_scores) / len(numeric_scores), 1) if numeric_scores else None
        return InterviewSessionResponse(
            student_id=user_id,
            role_track=role_track,
            generation_mode=generation_mode,
            total_questions=len(items),
            evaluated_count=len(numeric_scores),
            average_score=avg_score,
            questions=items,
        )

    def get_or_initialize_questions(
        self,
        db: Session,
        user_id: int,
        role_track: Optional[str] = None,
    ) -> InterviewSessionResponse:
        """
        Retrieve persisted mock interview questions and latest evaluations for the
        requested domain (or student's latest/top role), initializing on first visit.
        """
        requested_role = role_track.strip() if role_track and role_track.strip() else None

        if not requested_role:
            latest_q = (
                db.query(InterviewQuestion)
                .filter(InterviewQuestion.user_id == user_id)
                .order_by(InterviewQuestion.id.desc())
                .first()
            )
            if latest_q:
                requested_role = latest_q.role_track
            else:
                requested_role, _, _, _ = self._get_candidate_context(db, user_id)

        existing = (
            db.query(InterviewQuestion)
            .filter(
                InterviewQuestion.user_id == user_id,
                InterviewQuestion.role_track == requested_role,
            )
            .order_by(InterviewQuestion.id.asc())
            .all()
        )
        if existing:
            mode = "llm" if self._has_live_ai_key() else "resume_fallback"
            return self._build_session_response(db, user_id, existing, requested_role, mode)

        return self.generate_and_persist_questions(
            db=db,
            user_id=user_id,
            role_track=requested_role,
            count=5,
        )

    def generate_and_persist_questions(
        self,
        db: Session,
        user_id: int,
        role_track: Optional[str] = None,
        count: int = 5,
    ) -> InterviewSessionResponse:
        """
        Generate fresh tailored interview questions via LLM (or resume-based fallback
        when AI_API_KEY is unconfigured) and persist them in InterviewQuestion.
        """
        default_role, skills, projects, resume_excerpt = self._get_candidate_context(db, user_id)
        target_role = (role_track or default_role).strip() or "Python Developer"

        generation_mode = "resume_fallback"
        raw_questions: List[Dict[str, str]] = []

        if self._has_live_ai_key():
            try:
                ai_res = ai_service.generate_interview_questions(
                    role_track=target_role,
                    skills=skills,
                    projects=projects,
                    resume_excerpt=resume_excerpt,
                    count=count,
                )
                raw_questions = [q.model_dump() for q in ai_res.questions]
                generation_mode = "llm"
            except Exception as exc:
                logger.warning(f"LLM interview generation failed, falling back locally: {exc}")
                raw_questions = self._generate_fallback_questions(
                    role_track=target_role,
                    skills=skills,
                    projects=projects,
                    count=count,
                )
        else:
            raw_questions = self._generate_fallback_questions(
                role_track=target_role,
                skills=skills,
                projects=projects,
                count=count,
            )

        # Replace only questions for this specific domain track so other domains stay saved
        db.query(InterviewQuestion).filter(
            InterviewQuestion.user_id == user_id,
            InterviewQuestion.role_track == target_role,
        ).delete(synchronize_session=False)
        db.commit()

        persisted: List[InterviewQuestion] = []
        for q_item in raw_questions:
            rec = InterviewQuestion(
                user_id=user_id,
                role_track=target_role,
                question_type=q_item.get("type") or "Technical",
                question_text=q_item["question"],
                context=q_item.get("context") or f"Tailored for {target_role}",
            )
            db.add(rec)
            persisted.append(rec)

        db.commit()
        for rec in persisted:
            db.refresh(rec)

        logger.info(
            f"Generated {len(persisted)} interview questions ({generation_mode}) for user {user_id} ({target_role})."
        )
        return self._build_session_response(db, user_id, persisted, target_role, generation_mode)

    def evaluate_and_persist_answer(
        self,
        db: Session,
        user_id: int,
        question_id: int,
        answer: str,
    ) -> InterviewEvaluateResponse:
        """
        Evaluate a student's answer via LLM (or rubric fallback if no API key) and
        save the evaluation to InterviewResult.
        """
        question = (
            db.query(InterviewQuestion)
            .filter(
                InterviewQuestion.id == question_id,
                InterviewQuestion.user_id == user_id,
            )
            .first()
        )
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Interview question with ID {question_id} not found.",
            )

        clean_answer = answer.strip()
        if len(clean_answer) < 10:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Answer must be at least 10 characters long for evaluation.",
            )

        evaluation_mode = "rubric_fallback"
        if self._has_live_ai_key():
            try:
                ai_eval = ai_service.evaluate_interview_answer(
                    question_text=question.question_text,
                    question_type=question.question_type,
                    role_track=question.role_track,
                    student_answer=clean_answer,
                    context=question.context or "",
                )
                eval_dict = ai_eval.model_dump()
                evaluation_mode = "llm"
            except Exception as exc:
                logger.warning(f"LLM answer evaluation failed, using rubric fallback: {exc}")
                eval_dict = self._evaluate_fallback_answer(
                    question_text=question.question_text,
                    question_type=question.question_type,
                    student_answer=clean_answer,
                )
        else:
            eval_dict = self._evaluate_fallback_answer(
                question_text=question.question_text,
                question_type=question.question_type,
                student_answer=clean_answer,
            )

        numeric_score = round(float(eval_dict["numeric_score"]), 1)
        formatted_score = f"{numeric_score} / 10"

        result_row = InterviewResult(
            question_id=question.id,
            user_id=user_id,
            student_answer=clean_answer,
            ai_score=formatted_score,
            ai_rating=eval_dict["rating"],
            ai_feedback={
                "numeric_score": numeric_score,
                "strengths": eval_dict["strengths"],
                "improvements": eval_dict["improvements"],
                "sample_key_points": eval_dict.get("sample_key_points", []),
                "evaluation_mode": evaluation_mode,
            },
        )
        db.add(result_row)
        db.commit()
        db.refresh(result_row)

        logger.info(
            f"Evaluated interview question {question.id} for user {user_id}: {formatted_score} ({evaluation_mode})."
        )
        return InterviewEvaluateResponse(
            question_id=question.id,
            result_id=result_row.id,
            score=formatted_score,
            numeric_score=numeric_score,
            rating=result_row.ai_rating,
            strengths=eval_dict["strengths"],
            improvements=eval_dict["improvements"],
            sample_key_points=eval_dict.get("sample_key_points", []),
            evaluation_mode=evaluation_mode,
            evaluated_at=result_row.created_at,
        )


interview_service = InterviewService()
