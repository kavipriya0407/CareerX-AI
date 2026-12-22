import os
import sys
import io
from fastapi import HTTPException, Response, UploadFile
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database import Base
from app.models.user import User
from app.models.resume import Resume
from app.models.skill import Skill
from app.services.resume_parser import resume_parser
from app.routes.resume import (
    upload_resume,
    get_resume_history,
    get_resume_by_id,
    guest_analyze_resume,
)

# Isolated test DB
TEST_DB_URL = "sqlite:///./test_resume_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

def setup_test_db():
    Base.metadata.create_all(bind=test_engine)

def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_resume_isolated.db"):
        try:
            os.remove("./test_resume_isolated.db")
        except Exception:
            pass

def _build_minimal_pdf_bytes(content_text: str) -> bytes:
    """Build a valid minimal PDF byte stream in pure Python (used if PyMuPDF DLL is blocked)."""
    ops = ["BT", "/F1 11 Tf", "50 750 Td"]
    for idx, line in enumerate(content_text.splitlines()):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx > 0:
            ops.append("0 -14 Td")
        ops.append(f"({escaped}) Tj")
    ops.append("ET")
    stream_data = "\n".join(ops).encode("latin-1", errors="replace")

    objs = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("ascii") + stream_data + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii"))
    return bytes(out)


def generate_sample_pdf_bytes(content_text: str) -> bytes:
    """Generate a clean in-memory PDF using PyMuPDF (with pure-Python fallback)."""
    try:
        import pymupdf as fitz
        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((50, 72), content_text, fontsize=11)
        pdf_bytes = doc.tobytes()
        doc.close()
        return pdf_bytes
    except (ImportError, OSError):
        return _build_minimal_pdf_bytes(content_text)

def test_resume_parser_service():
    """Test PyMuPDF text stream extraction and structural parsing."""
    sample_text = (
        "Alex Morgan\n"
        "alex.morgan@university.edu | (555) 123-4567\n\n"
        "EDUCATION\n"
        "Bachelor of Science in Computer Science\n"
        "State Technical Institute, GPA: 3.8 / 4.0\n\n"
        "SKILLS\n"
        "Python, FastAPI, Docker, SQL, PostgreSQL, React, Git, Linux, PyTorch\n\n"
        "PROJECTS\n"
        "CareerX AI Platform\n"
        "Engineered end-to-end full stack application with FastAPI and PyMuPDF.\n\n"
        "EXPERIENCE\n"
        "Software Engineering Intern\n"
        "Nexus Labs\n"
        "Developed automated API microservices and optimized queries."
    )
    pdf_bytes = generate_sample_pdf_bytes(sample_text)
    assert len(pdf_bytes) > 0

    extracted = resume_parser.extract_text_from_pdf_bytes(pdf_bytes, filename="alex_resume.pdf")
    assert "Alex Morgan" in extracted
    assert "FastAPI" in extracted

    parsed = resume_parser.parse_sections(extracted)
    assert parsed["candidate_name"] == "Alex Morgan"
    assert parsed["email"] == "alex.morgan@university.edu"
    assert "Python" in parsed["technical_skills"]
    assert "FastAPI" in parsed["technical_skills"]
    assert len(parsed["education"]) >= 1
    assert parsed["readiness_score"] >= 55.0
    print("PASS: test_resume_parser_service")

def test_empty_scanned_pdf_rejection():
    """Test that a blank PDF triggers a 422 Unprocessable Entity error."""
    blank_bytes = generate_sample_pdf_bytes("")

    try:
        resume_parser.extract_text_from_pdf_bytes(blank_bytes)
        assert False, "Blank PDF should have raised 422 error"
    except HTTPException as e:
        assert e.status_code == 422
        assert "no extractable text" in e.detail.lower()
    print("PASS: test_empty_scanned_pdf_rejection")

def test_corrupted_pdf_rejection():
    """Test that random invalid bytes trigger a 400 Bad Request error."""
    corrupted_bytes = b"not a valid pdf header content"
    try:
        resume_parser.extract_text_from_pdf_bytes(corrupted_bytes)
        assert False, "Corrupted bytes should have raised 400 error"
    except HTTPException as e:
        assert e.status_code == 400
        assert "corrupted" in e.detail.lower()
    print("PASS: test_corrupted_pdf_rejection")

def test_upload_resume_and_database_persistence():
    """Test POST /api/resume/upload and verify database persistence."""
    db = TestingSessionLocal()
    user = User(
        full_name="Alex Test",
        email="alex.resume.test@university.edu",
        hashed_password="some_argon2_hash",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    resume_text = (
        "Alex Test Candidate\n"
        "alex.resume.test@university.edu\n\n"
        "EDUCATION\n"
        "B.S. in Computer Science, Tech University\n\n"
        "SKILLS\n"
        "Python, React, FastAPI, Docker, SQL\n\n"
        "PROJECTS\n"
        "AI Diagnostic Service\n"
        "Built automated resume scanning service."
    )
    pdf_bytes = generate_sample_pdf_bytes(resume_text)

    upload_file = UploadFile(
        file=io.BytesIO(pdf_bytes),
        filename="alex_candidate_resume.pdf"
    )

    created_resume = upload_resume(file=upload_file, current_user=user, db=db)
    assert created_resume.id is not None
    assert created_resume.user_id == user.id
    assert created_resume.filename == "alex_candidate_resume.pdf"
    assert "Python" in created_resume.extracted_text

    # Verify query from database
    db_resume = db.query(Resume).filter(Resume.id == created_resume.id).first()
    assert db_resume is not None
    assert db_resume.file_size == len(pdf_bytes)
    assert db_resume.readiness_score > 0

    # Verify skills table synchronization
    skills = db.query(Skill).filter(Skill.user_id == user.id).all()
    skill_names = [s.name for s in skills]
    assert "Python" in skill_names
    assert "FastAPI" in skill_names

    # Test history endpoint
    history = get_resume_history(current_user=user, db=db)
    assert len(history) == 1
    assert history[0].filename == "alex_candidate_resume.pdf"
    assert history[0].skills_count >= 3

    # Test get by ID endpoint
    single = get_resume_by_id(resume_id=created_resume.id, current_user=user, db=db)
    assert single.id == created_resume.id

    # Test 404 for invalid ID
    try:
        get_resume_by_id(resume_id=9999, current_user=user, db=db)
        assert False, "Non-existent resume should raise 404"
    except HTTPException as e:
        assert e.status_code == 404

    db.close()
    print("PASS: test_upload_resume_and_database_persistence")


def test_duplicate_education_removal():
    """Verify headline/summary repetitions of B.Tech AI & Data Science are deduplicated to 1 clean record."""
    sample_text = (
        "Madhushree K\n"
        "B.Tech – Artificial Intelligence & Data Science\n"
        "9384777464 | madhushree@example.com | github.com/madhushree\n\n"
        "SUMMARY\n"
        "B.Tech Artificial Intelligence and Data Science student with an 8.7 CGPA and hands-on learning in Python.\n\n"
        "EDUCATION\n"
        "B.Tech – Artificial Intelligence & Data Science\n"
        "CGPA: 8.7/10\n"
        "VSB Engineering College\n"
        "2022 - 2026\n\n"
        "SKILLS\n"
        "Python, Java, FastAPI, Docker, SQL\n"
    )
    parsed = resume_parser.parse_sections(sample_text)
    edus = parsed["education"]
    assert len(edus) == 1, f"Expected 1 deduplicated education item, got {len(edus)}: {edus}"
    assert "Artificial Intelligence" in edus[0]["degree"]
    assert edus[0]["institution"] == "VSB Engineering College"
    assert edus[0]["gpa"] == "8.7/10"
    assert edus[0]["year"] == "2022 - 2026"
    print("PASS: test_duplicate_education_removal")

def test_guest_resume_analysis_without_auth():
    """Verify Guest Mode analyzes a single PDF without authentication or DB writes."""
    from unittest.mock import patch
    from app.schemas.ai import (
        ResumeAIAnalysisResponse,
        ExplainableScore,
        ScoreBreakdown,
        ResumeImprovementFeedback,
        EducationItem,
    )

    pdf_bytes = generate_sample_pdf_bytes(
        "Guest Candidate\nB.Tech Computer Science\nMIT Anna University\nSkills: Python, React, FastAPI, SQL"
    )

    # 1. Verify mocked AI guest response with duplicate education deduplication & role gaps
    mock_ai = ResumeAIAnalysisResponse(
        candidate_name="Guest Candidate",
        technical_skills=["Python", "React", "FastAPI", "SQL"],
        soft_skills=["Communication"],
        education=[
            EducationItem(degree="B.Tech Computer Science", institution="MIT Anna University", graduation_year="2026", gpa="8.5"),
            EducationItem(degree="B.Tech Computer Science", institution=None, graduation_year=None, gpa=None),
        ],
        explainable_score=ExplainableScore(
            overall_score=79.5,
            rating_category="Competitive",
            breakdown=ScoreBreakdown(skills_score=82, projects_score=78, experience_score=70, presentation_score=85),
            rationale="Solid core backend & frontend stack for entry-level engineering.",
        ),
        feedback=ResumeImprovementFeedback(
            strengths=["Clean Python & React skills", "Strong degree foundation"],
            weaknesses=["Limited quantified impact"],
            actionable_suggestions=["Add unit test metrics", "Highlight deployment architecture"],
        ),
    )

    with patch("app.routes.resume.ai_service.is_configured", return_value=True), patch(
        "app.routes.resume.ai_service.analyze_resume_text", return_value=mock_ai
    ):
        resp = Response()
        res = guest_analyze_resume(
            response=resp,
            file=UploadFile(file=io.BytesIO(pdf_bytes), filename="guest_cv.pdf"),
            target_role="full-stack-developer",
        )
        assert res.guest_mode is True
        assert res.filename == "guest_cv.pdf"
        assert res.analysis_source == "ai"
        assert res.readiness_score == 79.5
        assert res.rating_category == "Competitive"
        assert len(res.education) == 1
        assert "Python" in res.technical_skills
        assert res.selected_target_role == "full-stack-developer"
        assert res.missing_skills_count == len(res.missing_skills)
        assert len(res.suggested_roles) >= 1
        assert len(res.role_evaluations) == 7
        assert "no-store" in resp.headers.get("Cache-Control", "")

    # 2. Verify local parser fallback produces no fake projects/experience when absent
    with patch("app.routes.resume.ai_service.is_configured", return_value=False):
        res_local = guest_analyze_resume(
            response=Response(),
            file=UploadFile(file=io.BytesIO(pdf_bytes), filename="guest_local.pdf"),
            target_role=None,
        )
        assert res_local.guest_mode is True
        assert res_local.analysis_source == "local_parser"
        assert res_local.readiness_score > 0
        assert res_local.projects == []
        assert res_local.experience == []
        assert len(res_local.strengths) > 0

    # 3. Verify non-PDF rejection
    try:
        guest_analyze_resume(
            response=Response(),
            file=UploadFile(file=io.BytesIO(b"hello"), filename="notes.txt"),
        )
        assert False, "Non-PDF upload must fail with 400"
    except HTTPException as e:
        assert e.status_code == 400

    # 4. Verify no DB rows were added for guests
    db = TestingSessionLocal()
    assert db.query(Resume).count() == 1  # only the authenticated resume from earlier test
    db.close()
    print("PASS: test_guest_resume_analysis_without_auth")


def test_resume_builder_enhance_and_pdf_export():
    """Verify ATS Resume Builder AI enhancement and pure-Python ATS PDF download."""
    from unittest.mock import patch
    from app.routes.resume import enhance_resume_builder, export_resume_builder_pdf
    from app.schemas.resume_builder import (
        ResumeBuilderEnhanceRequest,
        ResumeBuilderExportRequest,
        BuilderEducationItem,
        BuilderProjectItem,
        BuilderExperienceItem,
    )

    db = TestingSessionLocal()
    try:
        user = db.query(User).first()
        mock_enhanced = {
            "enhanced_text": "Engineered a scalable FastAPI and React career analytics platform with PostgreSQL persistence.",
            "bullet_points": ["Built REST APIs with FastAPI and PostgreSQL"],
            "ats_keywords": ["FastAPI", "React", "PostgreSQL"],
        }
        with patch("app.routes.resume.ai_service.generate_json_completion", return_value=mock_enhanced):
            enh = enhance_resume_builder(
                req=ResumeBuilderEnhanceRequest(
                    section="project",
                    content="Built a career app with FastAPI and React.",
                    role_target="Full Stack Developer",
                    title_or_context="CareerX AI",
                ),
                current_user=user,
            )
            assert "FastAPI" in enh.enhanced_text
            assert len(enh.ats_keywords) >= 2

        export_req = ResumeBuilderExportRequest(
            full_name="Alex Morgan",
            email="alex.morgan@university.edu",
            target_role="Full Stack Developer",
            summary="Computer Science student building reliable web applications.",
            technical_skills=["Python", "FastAPI", "React", "PostgreSQL", "Docker"],
            soft_skills=["Problem Solving", "Teamwork"],
            education=[
                BuilderEducationItem(
                    degree="B.Tech Computer Science",
                    institution="Anna University",
                    graduation_year="2026",
                    gpa="8.8/10",
                )
            ],
            projects=[
                BuilderProjectItem(
                    title="CareerX Platform",
                    technologies="Python, FastAPI, React",
                    description="Built ATS resume analyzer and job readiness dashboard.",
                )
            ],
            experience=[
                BuilderExperienceItem(
                    role="Backend Intern",
                    company="Tech Labs",
                    duration="May 2025 - Jul 2025",
                    summary="Implemented REST APIs and automated integration tests.",
                )
            ],
            certifications=["AWS Cloud Practitioner"],
        )
        pdf_resp = export_resume_builder_pdf(req=export_req, current_user=user)
        assert pdf_resp.media_type == "application/pdf"
        assert pdf_resp.body.startswith(b"%PDF-1.4")
        extracted = resume_parser.extract_text_from_pdf_bytes(pdf_resp.body, filename="Alex_Morgan_ATS_Resume.pdf")
        assert "Alex Morgan" in extracted
        assert "FastAPI" in extracted
        assert "Anna University" in extracted
        print("PASS: test_resume_builder_enhance_and_pdf_export")
    finally:
        db.close()


def run_all():
    print("====================================================")
    print("Starting Automated Task 2 (Resume Analyzer) Test Suite")
    print("====================================================")
    setup_test_db()
    try:
        test_resume_parser_service()
        test_empty_scanned_pdf_rejection()
        test_corrupted_pdf_rejection()
        test_upload_resume_and_database_persistence()
        test_duplicate_education_removal()
        test_guest_resume_analysis_without_auth()
        test_resume_builder_enhance_and_pdf_export()
        print("====================================================")
        print(">>> ALL RESUME ANALYZER TESTS PASSED WITH 100% SUCCESS <<<")
        print("====================================================")
    finally:
        teardown_test_db()

if __name__ == "__main__":
    run_all()
