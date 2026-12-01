import os
import sys
import io
from fastapi import HTTPException, UploadFile
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database import Base
from app.models.user import User
from app.models.resume import Resume
from app.models.skill import Skill
from app.services.resume_parser import resume_parser
from app.routes.resume import upload_resume, get_resume_history, get_resume_by_id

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

def generate_sample_pdf_bytes(content_text: str) -> bytes:
    """Generate a clean in-memory PDF using PyMuPDF for testing."""
    import pymupdf as fitz
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 72), content_text, fontsize=11)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes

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
    assert parsed["readiness_score"] >= 60.0
    print("PASS: test_resume_parser_service")

def test_empty_scanned_pdf_rejection():
    """Test that a blank PDF triggers a 422 Unprocessable Entity error."""
    import pymupdf as fitz
    doc = fitz.open()
    doc.new_page()  # Blank page with 0 text
    blank_bytes = doc.tobytes()
    doc.close()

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
        print("====================================================")
        print(">>> ALL RESUME ANALYZER TESTS PASSED WITH 100% SUCCESS <<<")
        print("====================================================")
    finally:
        teardown_test_db()

if __name__ == "__main__":
    run_all()
