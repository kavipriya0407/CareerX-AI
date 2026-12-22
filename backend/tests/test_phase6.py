import os
import sys
import json
from datetime import date, timedelta
from unittest.mock import patch, MagicMock
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.config import settings
from app.database import Base
from app.models.user import User
from app.models.skill import Skill
from app.models.resume import Resume
from app.models.career import Recommendation, CareerScore
from app.models.interview import InterviewQuestion, InterviewResult
from app.models.progress import ProgressTracking
from app.utils.security import get_password_hash, create_access_token
from app.utils.dependencies import get_current_user
from app.services.ai_service import AIService
from app.routes.interview import (
    get_interview_questions,
    generate_questions,
    evaluate_answer,
)
from app.routes.career import get_readiness_score, recalculate_readiness_score
from app.routes.progress import (
    get_progress,
    add_progress_skill,
    update_progress_skill,
    delete_progress_skill,
)
from app.routes.dashboard import get_dashboard_overview
from app.schemas.interview import (
    InterviewGenerateRequest,
    InterviewEvaluateRequest,
    InterviewGenerationAIResponse,
    InterviewEvaluationAIResponse,
)
from app.schemas.progress import ProgressCreateRequest, ProgressUpdateRequest

# Isolated test database
TEST_DB_URL = "sqlite:///./test_phase6_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def setup_test_db():
    Base.metadata.create_all(bind=test_engine)


def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_phase6_isolated.db"):
        try:
            os.remove("./test_phase6_isolated.db")
        except OSError:
            pass


def _create_student(db, email: str, name: str = "Phase6 Student") -> User:
    user = User(
        full_name=name,
        email=email,
        hashed_password=get_password_hash("StrongPass123!"),
        university="State Technical Institute",
        major="Computer Science",
        graduation_year=2026,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_phase6_routes_and_auth():
    """Verify all Phase 6 endpoints are registered in OpenAPI and enforce JWT auth."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        paths = app.openapi()["paths"]
        assert "/api/interview/questions" in paths and "get" in paths["/api/interview/questions"]
        assert "/api/interview/generate" in paths and "post" in paths["/api/interview/generate"]
        assert "/api/interview/evaluate" in paths and "post" in paths["/api/interview/evaluate"]
        assert "/api/career/readiness" in paths and "get" in paths["/api/career/readiness"]
        assert "/api/career/readiness/recalculate" in paths and "post" in paths["/api/career/readiness/recalculate"]
        assert "/api/progress" in paths and "get" in paths["/api/progress"] and "post" in paths["/api/progress"]
        assert "/api/progress/{entry_id}" in paths and "patch" in paths["/api/progress/{entry_id}"] and "delete" in paths["/api/progress/{entry_id}"]
        assert "/api/dashboard/overview" in paths and "get" in paths["/api/dashboard/overview"]

        try:
            get_current_user(credentials=None, db=db)
            assert False, "Unauthenticated access should raise 401"
        except HTTPException as exc:
            assert exc.status_code == 401

        user = _create_student(db, "phase6.auth@university.edu")
        token = create_access_token(subject=user.id)
        resolved = get_current_user(
            credentials=HTTPAuthorizationCredentials(scheme="Bearer", credentials=token),
            db=db,
        )
        assert resolved.id == user.id
        print("PASS: test_phase6_routes_and_auth")
    finally:
        db.close()
        teardown_test_db()


def test_ai_service_interview_generation_and_evaluation():
    """Verify AIService interview question generation and answer evaluation with mocked Gemini API."""
    # Missing API key -> 400
    with patch.object(settings, "AI_API_KEY", ""), patch.dict(os.environ, {"AI_API_KEY": ""}, clear=False):
        with patch.object(AIService, "_read_runtime_env", return_value={}):
            svc = AIService()
            try:
                svc.generate_interview_questions("Python Developer", ["Python", "FastAPI"], [], count=3)
                assert False, "Missing API key should raise 400"
            except HTTPException as exc:
                assert exc.status_code == 400

    sample_gen_json = {
        "questions": [
            {
                "type": "Technical",
                "role": "Python Developer",
                "question": "How does FastAPI resolve dependency injection trees and async route handlers?",
                "context": "Based on your Python and FastAPI backend work",
            },
            {
                "type": "Project Deep Dive",
                "role": "Python Developer",
                "question": "In CareerX AI, how did you structure database transactions across resume parsing and skill syncing?",
                "context": "Based on your CareerX AI resume project",
            },
            {
                "type": "HR / Behavioral",
                "role": "Python Developer",
                "question": "Tell me about a time you debugged a tricky production issue under time pressure.",
                "context": "Engineering ownership assessment",
            },
        ]
    }

    sample_eval_json = {
        "numeric_score": 8.7,
        "rating": "Strong Technical Demonstration",
        "strengths": "Accurate explanation of FastAPI dependency caching and asyncio event loop concurrency.",
        "improvements": "Mention threadpool sizing implications for blocking database drivers.",
        "sample_key_points": [
            "Explain async def vs sync def execution",
            "Discuss per-request dependency caching",
        ],
    }

    with patch.object(settings, "AI_API_KEY", "test-valid-key"):
        with patch.object(settings, "LLM_PROVIDER", "gemini"):
            with patch("httpx.Client.post") as mock_post:
                mock_resp = MagicMock()
                mock_resp.status_code = 200
                mock_resp.json.return_value = {
                    "candidates": [{"content": {"parts": [{"text": json.dumps(sample_gen_json)}]}}]
                }
                mock_post.return_value = mock_resp

                svc = AIService()
                gen_res = svc.generate_interview_questions(
                    "Python Developer",
                    ["Python", "FastAPI"],
                    [{"title": "CareerX AI"}],
                    count=3,
                )
                assert isinstance(gen_res, InterviewGenerationAIResponse)
                assert len(gen_res.questions) == 3
                assert gen_res.questions[0].type == "Technical"

                mock_resp.json.return_value = {
                    "candidates": [{"content": {"parts": [{"text": json.dumps(sample_eval_json)}]}}]
                }
                eval_res = svc.evaluate_interview_answer(
                    question_text=gen_res.questions[0].question,
                    question_type="Technical",
                    role_track="Python Developer",
                    student_answer="FastAPI runs async endpoints on the main asyncio loop and caches Depends calls per request.",
                )
                assert isinstance(eval_res, InterviewEvaluationAIResponse)
                assert eval_res.numeric_score == 8.7
                assert len(eval_res.sample_key_points) == 2

    print("PASS: test_ai_service_interview_generation_and_evaluation")


def test_interview_routes_db_persistence_and_isolation():
    """Verify interview generation, evaluation, DB persistence, and cross-user isolation."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        user1 = _create_student(db, "interview1@university.edu", "Maya")
        user2 = _create_student(db, "interview2@university.edu", "Other")

        db.add(
            Resume(
                user_id=user1.id,
                filename="maya_resume.pdf",
                file_size=12000,
                extracted_text="Python FastAPI PostgreSQL Docker",
                structured_analysis={
                    "technical_skills": ["Python", "FastAPI", "PostgreSQL", "Docker"],
                    "projects": [{"title": "CareerX AI", "technologies": ["FastAPI", "React"]}],
                },
                readiness_score=78.0,
            )
        )
        db.commit()

        # Test fallback initialization when AI_API_KEY is empty
        with patch.object(settings, "AI_API_KEY", ""), patch.dict(os.environ, {"AI_API_KEY": ""}, clear=False):
            session = get_interview_questions(current_user=user1, db=db)
            assert session.generation_mode == "resume_fallback"
            assert session.total_questions == 5
            assert db.query(InterviewQuestion).filter(InterviewQuestion.user_id == user1.id).count() == 5

            q_id = session.questions[0].id

            # Short answer rejected by Pydantic ValidationError
            try:
                InterviewEvaluateRequest(question_id=q_id, answer="Too short")
                assert False, "Short answer should raise ValidationError"
            except ValidationError:
                pass

            # Whitespace-only answer >=10 chars rejected by service (422)
            try:
                evaluate_answer(
                    InterviewEvaluateRequest(question_id=q_id, answer="          "),
                    current_user=user1,
                    db=db,
                )
                assert False, "Blank answer should raise 422"
            except HTTPException as exc:
                assert exc.status_code == 422

            # Valid answer evaluated & persisted
            eval_out = evaluate_answer(
                InterviewEvaluateRequest(
                    question_id=q_id,
                    answer=(
                        "In FastAPI, async def coroutines yield control to the asyncio event loop during "
                        "non-blocking I/O such as database or HTTP calls, whereas synchronous def functions "
                        "run in a threadpool. Because of this trade-off, CPU-bound tasks should use background workers."
                    ),
                ),
                current_user=user1,
                db=db,
            )
            assert eval_out.numeric_score >= 6.0
            assert eval_out.evaluation_mode == "rubric_fallback"
            assert db.query(InterviewResult).filter(InterviewResult.user_id == user1.id).count() == 1

            # Reloading session preserves answer & feedback
            reloaded = get_interview_questions(current_user=user1, db=db)
            assert reloaded.evaluated_count == 1
            assert reloaded.average_score == eval_out.numeric_score
            assert reloaded.questions[0].feedback is not None

            # Cross-user isolation -> 404
            try:
                evaluate_answer(
                    InterviewEvaluateRequest(
                        question_id=q_id,
                        answer="Attempting to evaluate another student's question id.",
                    ),
                    current_user=user2,
                    db=db,
                )
                assert False, "Cross-user evaluation should raise 404"
            except HTTPException as exc:
                assert exc.status_code == 404

        # Test live LLM mode via generate_questions
        mock_gen = {
            "questions": [
                {
                    "type": "Technical",
                    "role": "AI Engineer",
                    "question": "How do you design a chunking and vector retrieval pipeline for RAG?",
                    "context": "AI Engineer core architecture",
                },
                {
                    "type": "Project Deep Dive",
                    "role": "AI Engineer",
                    "question": "How did you validate structured JSON responses from Gemini in CareerX AI?",
                    "context": "Based on CareerX AI project",
                },
                {
                    "type": "HR / Behavioral",
                    "role": "AI Engineer",
                    "question": "Describe a time you simplified a complex design for teammates.",
                    "context": "Team communication",
                },
            ]
        }
        with patch.object(settings, "AI_API_KEY", "test-key"):
            with patch("httpx.Client.post") as mock_post:
                mock_resp = MagicMock()
                mock_resp.status_code = 200
                mock_resp.json.return_value = {
                    "candidates": [{"content": {"parts": [{"text": json.dumps(mock_gen)}]}}]
                }
                mock_post.return_value = mock_resp

                gen_session = generate_questions(
                    InterviewGenerateRequest(role_track="AI Engineer", count=3),
                    current_user=user1,
                    db=db,
                )
                assert gen_session.generation_mode == "llm"
                assert gen_session.total_questions == 3
                assert gen_session.role_track == "AI Engineer"

        # Switching domains preserves separate answers/feedback per domain and question
        with patch.object(settings, "AI_API_KEY", ""), patch.dict(os.environ, {"AI_API_KEY": ""}, clear=False):
            py_sess = get_interview_questions(role_track="Python Developer", current_user=user1, db=db)
            ml_sess = get_interview_questions(role_track="Machine Learning Engineer", current_user=user1, db=db)
            assert py_sess.role_track == "Python Developer"
            assert ml_sess.role_track == "Machine Learning Engineer"
            assert py_sess.questions[0].id != ml_sess.questions[0].id
            assert ml_sess.questions[0].latest_answer is None
            assert ml_sess.questions[0].feedback is None

            # Answer ML question 1, verify Python Q1 & ML Q2 remain independent
            evaluate_answer(
                InterviewEvaluateRequest(
                    question_id=ml_sess.questions[0].id,
                    answer="Monitor feature drift and log inference latency using consistent preprocessing pipelines.",
                ),
                current_user=user1,
                db=db,
            )
            ml_revisited = get_interview_questions(role_track="Machine Learning Engineer", current_user=user1, db=db)
            assert ml_revisited.questions[0].latest_answer is not None
            assert ml_revisited.questions[0].feedback is not None
            assert ml_revisited.questions[1].latest_answer is None
            assert ml_revisited.questions[1].feedback is None

            py_revisited = get_interview_questions(role_track="Python Developer", current_user=user1, db=db)
            assert py_revisited.questions[0].latest_answer is None

        print("PASS: test_interview_routes_db_persistence_and_isolation")
    finally:
        db.close()
        teardown_test_db()


def test_readiness_progress_and_dashboard_integration():
    """Verify DB-backed readiness scoring, progress CRUD/velocity, and dashboard overview."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        user1 = _create_student(db, "full.flow@university.edu", "Elena Vance")
        user2 = _create_student(db, "isolated@university.edu", "Bob")

        # Baseline readiness before adding skills/courses/interviews
        baseline = get_readiness_score(current_user=user1, db=db)
        assert baseline.student_id == user1.id
        assert len(baseline.criteria) == 5
        assert [c.weight_pct for c in baseline.criteria] == [35, 25, 15, 15, 10]
        assert sum(c.weight_pct for c in baseline.criteria) == 100
        assert baseline.percentile is None, "No fake percentile rankings allowed"
        # Missing skills/projects/certs/interview must be marked Not Enough Data with 0 contribution
        by_cat = {c.category: c for c in baseline.criteria}
        for missing_cat in [
            "Technical Skills Alignment",
            "Project Experience & Scope",
            "Verified Certifications & Proof",
            "Interview Readiness & Practice",
        ]:
            assert by_cat[missing_cat].has_data is False
            assert by_cat[missing_cat].score is None
            assert by_cat[missing_cat].status == "Not Enough Data"
            assert by_cat[missing_cat].weighted_contribution == 0.0
        assert baseline.overall_score == round(sum(c.weighted_contribution for c in baseline.criteria), 1)
        baseline_score = baseline.overall_score

        # Brand-new user with zero profile fields -> 0% coverage, Not Enough Data
        blank_user = User(
            full_name="Blank Student",
            email="blank.student@university.edu",
            hashed_password="hash",
            is_active=True,
        )
        db.add(blank_user)
        db.commit()
        db.refresh(blank_user)
        blank_score = get_readiness_score(current_user=blank_user, db=db)
        assert blank_score.overall_score == 0.0
        assert blank_score.data_coverage_pct == 0
        assert blank_score.status_tier == "Not Enough Data"
        assert blank_score.percentile is None
        assert all(c.status == "Not Enough Data" and c.score is None for c in blank_score.criteria)

        # Add skills, resume, completed course, interview evaluation, and progress logs
        for skill in ["Python", "FastAPI", "PostgreSQL", "Docker", "Git", "REST APIs", "Redis", "Linux"]:
            db.add(Skill(user_id=user1.id, name=skill, category="Technical"))

        db.add(
            Resume(
                user_id=user1.id,
                filename="elena_resume.pdf",
                file_size=18500,
                extracted_text="Python FastAPI PostgreSQL Docker Git Redis Linux",
                structured_analysis={
                    "technical_skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Git"],
                    "education": [{"degree": "B.S. Computer Science", "institution": "State Tech"}],
                    "projects": [
                        {
                            "title": "CareerX AI",
                            "tech": "FastAPI, React",
                            "description": "Built full-stack career intelligence API and dashboard with JWT auth.",
                        },
                        {
                            "title": "Distributed Queue",
                            "tech": "Redis, Celery",
                            "description": "Processed 5000 background tasks per minute with automated retries.",
                        },
                    ],
                },
                readiness_score=84.0,
            )
        )
        db.add(
            Recommendation(
                user_id=user1.id,
                title="FastAPI Official Tutorial",
                provider="FastAPI",
                url="https://fastapi.tiangolo.com/tutorial/",
                category="Backend",
                status="Completed",
            )
        )
        db.commit()

        # Progress CRUD & velocity
        p1 = add_progress_skill(
            ProgressCreateRequest(
                skill_name="FastAPI Async",
                category="Backend",
                status="In Progress",
                hours_spent=2.5,
                logged_date=date.today(),
            ),
            current_user=user1,
            db=db,
        )
        p2 = add_progress_skill(
            ProgressCreateRequest(
                skill_name="Docker Compose",
                category="DevOps",
                status="Completed",
                hours_spent=3.0,
                logged_date=date.today() - timedelta(days=1),
            ),
            current_user=user1,
            db=db,
        )
        updated_p1 = update_progress_skill(
            entry_id=p1.id,
            payload=ProgressUpdateRequest(status="Completed", hours_spent=4.0),
            current_user=user1,
            db=db,
        )
        assert updated_p1.status == "Completed"
        assert updated_p1.hours_spent == 4.0

        # Cross-user delete protection -> 404
        try:
            delete_progress_skill(entry_id=p2.id, current_user=user2, db=db)
            assert False, "Cross-user delete should raise 404"
        except HTTPException as exc:
            assert exc.status_code == 404

        prog_overview = get_progress(current_user=user1, db=db)
        assert prog_overview.total_skills == 2
        assert prog_overview.completed_skills == 2
        assert prog_overview.weekly_hours == 7.0
        assert len(prog_overview.velocity) == 7
        assert len(prog_overview.weekly_chart) == 6

        # Interview evaluation feeds readiness score
        with patch.object(settings, "AI_API_KEY", ""), patch.dict(os.environ, {"AI_API_KEY": ""}, clear=False):
            sess = get_interview_questions(current_user=user1, db=db)
            evaluate_answer(
                InterviewEvaluateRequest(
                    question_id=sess.questions[0].id,
                    answer="Async coroutines yield to the event loop on I/O, improving concurrency and latency.",
                ),
                current_user=user1,
                db=db,
            )

        # Recalculate readiness & verify score increased and snapshots saved
        recalculated = recalculate_readiness_score(current_user=user1, db=db)
        assert recalculated.overall_score > baseline_score
        assert len(recalculated.score_history) >= 2
        assert db.query(CareerScore).filter(CareerScore.user_id == user1.id).count() >= 2

        # Dashboard overview aggregation
        dash = get_dashboard_overview(current_user=user1, db=db)
        assert dash.student_id == user1.id
        assert dash.readiness_score == recalculated.overall_score
        assert dash.resume_status.has_resume is True
        assert dash.resume_status.latest_filename == "elena_resume.pdf"
        assert dash.total_skills_identified >= 8
        assert dash.weekly_hours == 7.0
        assert dash.completed_progress_skills == 2
        assert len(dash.recommended_roles) == 4
        assert len(dash.velocity_chart) == 6
        assert len(dash.recent_activities) >= 3

        # Delete progress item & verify
        del_res = delete_progress_skill(entry_id=p2.id, current_user=user1, db=db)
        assert "removed" in del_res["message"].lower()
        assert db.query(ProgressTracking).filter(ProgressTracking.user_id == user1.id).count() == 1

        print("PASS: test_readiness_progress_and_dashboard_integration")
    finally:
        db.close()
        teardown_test_db()


def test_readiness_consistency_and_resume_education_project_sync():
    """Verify readiness score never drops due to resume education fallback or zeroed AI projects_score, and stays consistent across refreshes."""
    teardown_test_db()
    setup_test_db()
    db = TestingSessionLocal()
    try:
        user = User(
            full_name="Consistent Student",
            email="consistent.student@university.edu",
            hashed_password=get_password_hash("StrongPass123!"),
            university=None,
            major=None,
            graduation_year=2027,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        db.add(
            Resume(
                user_id=user.id,
                filename="consistent_resume.pdf",
                file_size=8500,
                extracted_text="B.Tech AI & Data Science Anna University 2027 Python FastAPI React",
                structured_analysis={
                    "technical_skills": ["Python"],
                    "education": [
                        {
                            "degree": "B.Tech AI & Data Science",
                            "institution": "Anna University",
                            "graduation_year": "2027",
                        }
                    ],
                    "projects": [
                        {
                            "title": "Smart Placement Engine",
                            "technologies": ["FastAPI", "PostgreSQL", "Docker"],
                            "description": "Built REST APIs and containerized placement analytics pipeline.",
                        }
                    ],
                    "explainable_score": {
                        "overall_score": 72.0,
                        "rating_category": "Developing",
                        "breakdown": {"projects_score": 0.0},
                    },
                },
                readiness_score=72.0,
            )
        )
        db.commit()

        first = get_readiness_score(current_user=user, db=db)
        refreshed = get_readiness_score(current_user=user, db=db)
        dash = get_dashboard_overview(current_user=user, db=db)

        assert first.overall_score > 10.0, f"Expected real score > 10, got {first.overall_score}"
        assert refreshed.overall_score == first.overall_score
        assert dash.readiness_score == first.overall_score

        edu_crit = next(c for c in first.criteria if c.category == "Education & Coursework")
        proj_crit = next(c for c in first.criteria if c.category == "Project Experience & Scope")
        assert edu_crit.score == 100.0
        assert proj_crit.score is not None and proj_crit.score > 0.0
        print("PASS: test_readiness_consistency_and_resume_education_project_sync")
    finally:
        db.close()
        teardown_test_db()


def run_all_tests():
    print("============================================================")
    print("Starting Phase 6 Integration Test Suite")
    print("============================================================")
    test_phase6_routes_and_auth()
    test_ai_service_interview_generation_and_evaluation()
    test_interview_routes_db_persistence_and_isolation()
    test_readiness_progress_and_dashboard_integration()
    test_readiness_consistency_and_resume_education_project_sync()
    print("============================================================")
    print(">>> ALL PHASE 6 INTEGRATION TESTS PASSED 100%! <<<")
    print("============================================================")


if __name__ == "__main__":
    run_all_tests()
