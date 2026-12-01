import os
import sys
import json
from unittest.mock import patch, MagicMock
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database import Base
from app.config import settings
from app.models.user import User
from app.models.resume import Resume
from app.models.skill import Skill
from app.services.ai_service import AIService, ai_service
from app.schemas.ai import ResumeAIAnalysisResponse
from app.routes.resume import analyze_resume_with_ai

# Setup isolated test database
TEST_DB_URL = "sqlite:///./test_ai_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

def setup_test_db():
    Base.metadata.create_all(bind=test_engine)

def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_ai_isolated.db"):
        try:
            os.remove("./test_ai_isolated.db")
        except OSError:
            pass

SAMPLE_RESUME_TEXT = """
Alex Chen
Email: alex.chen@example.com | Phone: +1-555-019-2834
San Francisco, CA

SUMMARY
Passionate Full-Stack Software Engineer with 2+ years of hands-on experience designing REST APIs and cloud applications.

EDUCATION
Bachelor of Science in Computer Science
University of California, Berkeley
Graduation: May 2024 | GPA: 3.82

TECHNICAL SKILLS
Languages: Python, JavaScript, TypeScript, SQL
Frameworks: FastAPI, React, Node.js, Tailwind CSS
Databases: PostgreSQL, Redis, MongoDB
Tools & DevOps: Git, Docker, AWS, Linux

PROJECTS
CareerX AI Platform
- Built end-to-end career guidance platform using FastAPI and React.
- Processed PDF resumes and integrated LLM evaluation pipelines with sub-second extraction.

Cloud Task Orchestrator
- Engineered distributed task queue with Redis and Python workers handling 5,000 tasks/min.

EXPERIENCE
Software Engineering Intern | TechNova Inc. | May 2023 - Aug 2023
- Designed 12 microservice REST endpoints in FastAPI handling 200,000 daily requests.
- Optimized database indexing in PostgreSQL reducing latency by 35%.
"""

SAMPLE_VALID_AI_JSON = {
    "candidate_name": "Alex Chen",
    "contact_email": "alex.chen@example.com",
    "phone": "+1-555-019-2834",
    "summary": "Passionate Full-Stack Software Engineer with experience in REST APIs and cloud systems.",
    "technical_skills": ["Python", "FastAPI", "React", "PostgreSQL", "Docker", "AWS"],
    "soft_skills": ["Problem Solving", "System Architecture", "Cross-functional Collaboration"],
    "education": [
        {
            "degree": "B.S. in Computer Science",
            "institution": "University of California, Berkeley",
            "graduation_year": "2024",
            "gpa": "3.82"
        }
    ],
    "projects": [
        {
            "title": "CareerX AI Platform",
            "technologies": ["FastAPI", "React", "PyMuPDF"],
            "description": "End-to-end career intelligence and resume diagnostics engine.",
            "impact": "Sub-second extraction and verified skill detection."
        }
    ],
    "experience": [
        {
            "role": "Software Engineering Intern",
            "company": "TechNova Inc.",
            "duration": "May 2023 - Aug 2023",
            "responsibilities": [
                "Designed 12 microservice REST endpoints handling 200k daily requests",
                "Optimized database indexing in PostgreSQL reducing latency by 35%"
            ]
        }
    ],
    "explainable_score": {
        "overall_score": 88.5,
        "rating_category": "Competitive",
        "breakdown": {
            "skills_score": 90.0,
            "projects_score": 85.0,
            "experience_score": 88.0,
            "presentation_score": 91.0
        },
        "rationale": "Strong full-stack foundation with measurable internship impact and high GPA from a top-tier institution."
    },
    "feedback": {
        "strengths": [
            "Quantifiable achievements in internship experience (-35% latency)",
            "Solid alignment of modern technologies (FastAPI, React, PostgreSQL)"
        ],
        "weaknesses": [
            "Could expand on automated testing and CI/CD pipelines",
            "Add public GitHub or demo links for projects"
        ],
        "actionable_suggestions": [
            "Include links to live demos or repositories for CareerX AI",
            "Detail cloud deployment infrastructure used in AWS"
        ]
    }
}

def test_missing_api_key():
    """Verify that calling AI service without configured API key raises HTTP 400."""
    with patch.object(settings, "AI_API_KEY", ""), patch.dict(os.environ, {"AI_API_KEY": ""}, clear=False):
        with patch.object(AIService, "_read_runtime_env", return_value={}):
            service = AIService()
            try:
                service.analyze_resume_text(SAMPLE_RESUME_TEXT)
                assert False, "Should have raised HTTPException for missing API key"
            except HTTPException as exc:
                assert exc.status_code == 400
                assert "AI API key is missing" in exc.detail
    print("PASS: test_missing_api_key")

def test_successful_ai_analysis():
    """Verify that valid structured LLM JSON response is parsed into ResumeAIAnalysisResponse."""
    with patch.object(settings, "AI_API_KEY", "test-valid-api-key"):
        with patch.object(settings, "LLM_PROVIDER", "gemini"):
            mock_response_json = {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {"text": json.dumps(SAMPLE_VALID_AI_JSON)}
                            ]
                        }
                    }
                ]
            }
            with patch("httpx.Client.post") as mock_post:
                mock_resp = MagicMock()
                mock_resp.status_code = 200
                mock_resp.json.return_value = mock_response_json
                mock_post.return_value = mock_resp

                service = AIService()
                result = service.analyze_resume_text(SAMPLE_RESUME_TEXT, filename="Alex_Chen_Resume.pdf")

                assert isinstance(result, ResumeAIAnalysisResponse)
                assert result.candidate_name == "Alex Chen"
                assert "Python" in result.technical_skills
                assert "Problem Solving" in result.soft_skills
                assert result.explainable_score.overall_score == 88.5
                assert result.explainable_score.rating_category == "Competitive"
                assert len(result.feedback.strengths) >= 2
                assert len(result.feedback.actionable_suggestions) >= 2
    print("PASS: test_successful_ai_analysis")

def test_invalid_api_response_format():
    """Verify that malformed or non-JSON response from LLM raises HTTP 502."""
    with patch.object(settings, "AI_API_KEY", "test-api-key"):
        with patch("httpx.Client.post") as mock_post:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.json.return_value = {
                "candidates": [
                    {"content": {"parts": [{"text": "I am an AI and here is your feedback in plain text without JSON."}]}}
                ]
            }
            mock_post.return_value = mock_resp

            service = AIService()
            try:
                service.analyze_resume_text(SAMPLE_RESUME_TEXT)
                assert False, "Should have raised 502 for non-JSON output"
            except HTTPException as exc:
                assert exc.status_code == 502
                assert "could not be parsed as valid JSON" in exc.detail
    print("PASS: test_invalid_api_response_format")

def test_api_rate_limit_handling():
    """Verify HTTP 429 response from LLM provider raises HTTP 429 with clear message."""
    with patch.object(settings, "AI_API_KEY", "test-api-key"):
        with patch("httpx.Client.post") as mock_post:
            mock_resp = MagicMock()
            mock_resp.status_code = 429
            mock_resp.text = "Quota exceeded"
            mock_post.return_value = mock_resp

            service = AIService()
            try:
                service.analyze_resume_text(SAMPLE_RESUME_TEXT)
                assert False, "Should have raised 429"
            except HTTPException as exc:
                assert exc.status_code == 429
                assert "rate limit" in exc.detail.lower()
    print("PASS: test_api_rate_limit_handling")

def test_api_timeout_handling():
    """Verify timeout when reaching LLM provider raises HTTP 504."""
    import httpx
    with patch.object(settings, "AI_API_KEY", "test-api-key"):
        with patch("httpx.Client.post", side_effect=httpx.TimeoutException("Timed out")):
            service = AIService()
            try:
                service.analyze_resume_text(SAMPLE_RESUME_TEXT)
                assert False, "Should have raised 504 for timeout"
            except HTTPException as exc:
                assert exc.status_code == 504
                assert "timed out" in exc.detail.lower()
    print("PASS: test_api_timeout_handling")

def test_database_persistence_and_route_integration():
    """Verify POST /api/resume/{id}/analyze updates database Resume record and skills."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        # Create student user
        user = User(
            full_name="Alex Chen",
            email="alex.ai.test@careerx.ai",
            hashed_password="dummy_hash_for_test",
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        # Create resume record with extracted text
        resume = Resume(
            user_id=user.id,
            filename="Alex_Chen.pdf",
            file_size=12040,
            extracted_text=SAMPLE_RESUME_TEXT,
            structured_analysis={"initial": "parsed"},
            readiness_score=60.0
        )
        db.add(resume)
        db.commit()
        db.refresh(resume)

        # Mock AI service to return valid analysis
        mock_ai_result = ResumeAIAnalysisResponse.model_validate(SAMPLE_VALID_AI_JSON)
        with patch.object(ai_service, "analyze_resume_text", return_value=mock_ai_result):
            updated_resume = analyze_resume_with_ai(
                resume_id=resume.id,
                current_user=user,
                db=db
            )

            # Assert database fields were updated
            assert updated_resume.readiness_score == 88.5
            assert updated_resume.structured_analysis["candidate_name"] == "Alex Chen"
            assert "Python" in updated_resume.structured_analysis["technical_skills"]

            # Assert skills table was synchronized
            db_skills = db.query(Skill).filter(Skill.user_id == user.id).all()
            skill_names = [s.name for s in db_skills]
            assert "Python" in skill_names
            assert "FastAPI" in skill_names
            assert "Problem Solving" in skill_names

            # Verify categories
            tech_skill = db.query(Skill).filter(Skill.user_id == user.id, Skill.name == "Python").first()
            assert tech_skill.category == "Technical"

            soft_skill = db.query(Skill).filter(Skill.user_id == user.id, Skill.name == "Problem Solving").first()
            assert soft_skill.category == "Soft Skill"

        print("PASS: test_database_persistence_and_route_integration")
    finally:
        db.close()
        teardown_test_db()


def test_gemini_404_model_fallback():
    """Verify deprecated Gemini model 404 automatically falls back to active Gemini Flash model."""
    with patch.object(settings, "AI_API_KEY", "test-valid-api-key"):
        with patch.object(settings, "LLM_PROVIDER", "gemini"):
            with patch.object(settings, "AI_MODEL_NAME", "gemini-1.5-flash"):
                with patch.object(AIService, "_read_runtime_env", return_value={}):
                    resp_404 = MagicMock()
                    resp_404.status_code = 404
                    resp_404.text = "models/gemini-1.5-flash is not found for API version v1beta"

                    resp_200 = MagicMock()
                    resp_200.status_code = 200
                    resp_200.json.return_value = {
                        "candidates": [{"content": {"parts": [{"text": json.dumps(SAMPLE_VALID_AI_JSON)}]}}]
                    }

                    with patch("httpx.Client.post", side_effect=[resp_404, resp_200]) as mock_post:
                        service = AIService()
                        result = service.analyze_resume_text(SAMPLE_RESUME_TEXT, filename="Alex_Chen.pdf")
                        assert result.explainable_score.overall_score == 88.5
                        assert mock_post.call_count == 2
                        second_url = mock_post.call_args_list[1][0][0]
                        assert "gemini-3-flash-preview" in second_url
    print("PASS: test_gemini_404_model_fallback")


def test_gemini_invalid_key_returns_502_not_401():
    """Verify invalid Gemini key returns HTTP 502 so client JWT interceptor never logs user out."""
    with patch.object(settings, "AI_API_KEY", "bad-gemini-key"):
        with patch.object(settings, "LLM_PROVIDER", "gemini"):
            bad_resp = MagicMock()
            bad_resp.status_code = 400
            bad_resp.text = '{"error": {"status": "INVALID_ARGUMENT", "message": "API_KEY_INVALID"}}'
            with patch("httpx.Client.post", return_value=bad_resp):
                service = AIService()
                try:
                    service.analyze_resume_text(SAMPLE_RESUME_TEXT)
                    assert False, "Invalid API key should raise HTTPException"
                except HTTPException as exc:
                    assert exc.status_code == 502, f"Expected 502, got {exc.status_code}"
                    assert "authentication failed" in exc.detail.lower()
    print("PASS: test_gemini_invalid_key_returns_502_not_401")


if __name__ == "__main__":
    print("=" * 56)
    print("Starting Automated Task 3 (Real AI Integration) Test Suite")
    print("=" * 56)
    test_missing_api_key()
    test_successful_ai_analysis()
    test_invalid_api_response_format()
    test_api_rate_limit_handling()
    test_api_timeout_handling()
    test_database_persistence_and_route_integration()
    test_gemini_404_model_fallback()
    test_gemini_invalid_key_returns_502_not_401()
    print("=" * 56)
    print(">>> ALL TASK 3 AI INTEGRATION TESTS PASSED 100% <<<")
    print("=" * 56)
