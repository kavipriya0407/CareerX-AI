import os
import sys
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.database import Base
from app.models.user import User
from app.models.skill import Skill
from app.models.resume import Resume
from app.models.career import JobRole, SkillGap, Recommendation
from app.utils.security import get_password_hash, create_access_token
from app.utils.dependencies import get_current_user
from app.routes.career import (
    get_career_recommendations,
    get_career_recommendation_detail,
)
from app.routes.courses import (
    get_course_recommendations,
    update_course_recommendation_status,
)
from app.routes.skills import add_my_skill
from app.schemas.skill_gap import SkillCreateRequest
from app.schemas.recommendation import CourseStatusUpdateRequest

# Isolated test database
TEST_DB_URL = "sqlite:///./test_recommendations_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def setup_test_db():
    Base.metadata.create_all(bind=test_engine)


def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_recommendations_isolated.db"):
        try:
            os.remove("./test_recommendations_isolated.db")
        except OSError:
            pass


def _create_student(db, email: str, name: str = "Test Student") -> User:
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


def test_routes_registered_and_auth_enforced():
    """Verify career and course recommendation routes are registered on app and enforce JWT auth."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        openapi_paths = app.openapi()["paths"]
        assert "/api/career/recommendations" in openapi_paths
        assert "get" in openapi_paths["/api/career/recommendations"]
        assert "/api/career/recommendations/{role_slug}" in openapi_paths
        assert "get" in openapi_paths["/api/career/recommendations/{role_slug}"]
        assert "/api/courses/recommendations" in openapi_paths
        assert "get" in openapi_paths["/api/courses/recommendations"]
        assert "/api/courses/recommendations/{recommendation_id}/status" in openapi_paths
        assert "patch" in openapi_paths["/api/courses/recommendations/{recommendation_id}/status"]

        # Verify invalid/missing credentials fail via get_current_user
        try:
            get_current_user(credentials=None, db=db)
            assert False, "Missing credentials should raise 401"
        except HTTPException as exc:
            assert exc.status_code == 401

        try:
            bad_creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="invalid.jwt.token")
            get_current_user(credentials=bad_creds, db=db)
            assert False, "Invalid JWT should raise 401"
        except HTTPException as exc:
            assert exc.status_code == 401

        # Valid JWT resolves student
        user = _create_student(db, "jwt.check@university.edu", "JWT Student")
        token = create_access_token(subject=user.id)
        good_creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
        resolved = get_current_user(credentials=good_creds, db=db)
        assert resolved.id == user.id

        print("PASS: test_routes_registered_and_auth_enforced")
    finally:
        db.close()
        teardown_test_db()


def test_career_recommendations_db_ranking_and_dynamic_update():
    """Verify career recommendations rank from DB skills/resumes and update dynamically."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        user = _create_student(db, "python.candidate@university.edu", "Maya Lin")

        # Empty profile baseline check
        empty_res = get_career_recommendations(current_user=user, db=db)
        assert empty_res.student_id == user.id
        assert empty_res.has_resume is False
        assert empty_res.total_student_skills == 0
        assert len(empty_res.recommendations) == 7
        assert "Upload your PDF resume" in empty_res.recommendations[0].learning_path

        # Seed resume with Python backend skills
        resume = Resume(
            user_id=user.id,
            filename="maya_resume.pdf",
            file_size=24000,
            extracted_text="Python FastAPI PostgreSQL Docker Git REST APIs",
            structured_analysis={
                "technical_skills": ["Python", "FastAPI", "Docker", "Git", "PostgreSQL", "SQL", "REST APIs", "Linux"]
            },
            readiness_score=80.0,
        )
        db.add(resume)
        db.commit()

        payload = get_career_recommendations(current_user=user, db=db)
        assert payload.student_id == user.id
        assert payload.has_resume is True
        assert payload.total_student_skills >= 6
        assert len(payload.recommendations) == 7

        top = payload.recommendations[0]
        assert top.role_slug == "python-developer", f"Expected python-developer first, got {top.role_slug}"
        assert top.match_percentage >= 50.0
        assert "Python" in top.skills_matched
        assert "Redis" in top.skills_missing
        assert top.projected_match_percentage > top.match_percentage
        assert len(top.learning_path) > 20

        # Single role detail endpoint
        detail = get_career_recommendation_detail(
            role_slug="python-developer",
            current_user=user,
            db=db,
        )
        assert detail.role_slug == "python-developer"

        # Unknown role slug returns 404
        try:
            get_career_recommendation_detail(
                role_slug="nonexistent-role",
                current_user=user,
                db=db,
            )
            assert False, "Unknown role_slug should raise 404"
        except HTTPException as exc:
            assert exc.status_code == 404

        # Add missing skills and confirm match percentage increases dynamically
        initial_match = top.match_percentage
        add_my_skill(SkillCreateRequest(name="Redis", category="Backend"), user, db)
        add_my_skill(SkillCreateRequest(name="Celery", category="Backend"), user, db)

        updated_payload = get_career_recommendations(current_user=user, db=db)
        updated_top = next(
            r for r in updated_payload.recommendations if r.role_slug == "python-developer"
        )
        assert updated_top.match_percentage > initial_match
        assert "Redis" in updated_top.skills_matched
        assert "Celery" in updated_top.skills_matched

        # Verify DB persistence in job_roles and skill_gaps
        assert db.query(JobRole).count() == 7
        assert db.query(SkillGap).filter(SkillGap.user_id == user.id).count() == 7

        print("PASS: test_career_recommendations_db_ranking_and_dynamic_update")
    finally:
        db.close()
        teardown_test_db()


def test_course_recommendations_persistence_and_filtering():
    """Verify course recommendations match skill gaps, persist in DB, and support status updates."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        user1 = _create_student(db, "ml.student@university.edu", "Alex Rivera")
        user2 = _create_student(db, "other.student@university.edu", "Other User")

        for s in ["Python", "SQL", "Git"]:
            db.add(Skill(user_id=user1.id, name=s, category="Technical", proficiency="Intermediate"))
        db.commit()

        # 1. Fetch personalized course recommendations
        body = get_course_recommendations(
            role_slug=None,
            category=None,
            status=None,
            current_user=user1,
            db=db,
        )
        assert body.student_id == user1.id
        assert body.total_courses >= 15
        assert body.completed_count == 0
        assert body.in_progress_count == 0

        first_course = body.courses[0]
        assert first_course.id > 0
        assert first_course.status == "Recommended"
        assert first_course.url.startswith("https://")
        assert len(first_course.addresses_missing_skills) > 0

        # 2. Update course status and verify DB persistence
        patch_res = update_course_recommendation_status(
            recommendation_id=first_course.id,
            payload=CourseStatusUpdateRequest(status="Completed"),
            current_user=user1,
            db=db,
        )
        assert patch_res.status == "Completed"

        body_after = get_course_recommendations(
            role_slug=None,
            category=None,
            status=None,
            current_user=user1,
            db=db,
        )
        assert body_after.completed_count == 1
        updated_item = next(c for c in body_after.courses if c.id == first_course.id)
        assert updated_item.status == "Completed"

        # 3. Role-specific filtering
        role_body = get_course_recommendations(
            role_slug="ai-engineer",
            category=None,
            status=None,
            current_user=user1,
            db=db,
        )
        assert role_body.filter_role_slug == "ai-engineer"
        assert role_body.filter_role_title == "AI Engineer"
        assert role_body.total_courses >= 3
        assert all(
            "ai-engineer" in c.target_roles or len(c.addresses_missing_skills) > 0
            for c in role_body.courses
        )

        # 4. Category and status filters
        completed_only = get_course_recommendations(
            role_slug=None,
            category=None,
            status="Completed",
            current_user=user1,
            db=db,
        )
        assert completed_only.total_courses == 1
        assert completed_only.courses[0].id == first_course.id

        # 5. Invalid role_slug -> 404
        try:
            get_course_recommendations(
                role_slug="unknown-track",
                category=None,
                status=None,
                current_user=user1,
                db=db,
            )
            assert False, "Unknown role_slug should raise 404"
        except HTTPException as exc:
            assert exc.status_code == 404

        # 6. Invalid status -> Pydantic ValidationError
        try:
            CourseStatusUpdateRequest(status="InvalidStatus")
            assert False, "Invalid status should raise ValidationError"
        except ValidationError:
            pass

        # 7. Cross-user isolation -> 404 when user2 tries to mutate user1's recommendation
        try:
            update_course_recommendation_status(
                recommendation_id=first_course.id,
                payload=CourseStatusUpdateRequest(status="In Progress"),
                current_user=user2,
                db=db,
            )
            assert False, "Cross-user status mutation should raise 404"
        except HTTPException as exc:
            assert exc.status_code == 404

        # Verify recommendations persisted in DB table
        persisted_count = db.query(Recommendation).filter(Recommendation.user_id == user1.id).count()
        assert persisted_count >= 15
        completed_db = (
            db.query(Recommendation)
            .filter(Recommendation.user_id == user1.id, Recommendation.status == "Completed")
            .count()
        )
        assert completed_db == 1

        print("PASS: test_course_recommendations_persistence_and_filtering")
    finally:
        db.close()
        teardown_test_db()


def run_all_tests():
    print("============================================================")
    print("Starting Phase 5 Part 2 Recommendation Integration Tests")
    print("============================================================")
    test_routes_registered_and_auth_enforced()
    test_career_recommendations_db_ranking_and_dynamic_update()
    test_course_recommendations_persistence_and_filtering()
    print("============================================================")
    print(">>> ALL PHASE 5 PART 2 RECOMMENDATION TESTS PASSED 100%! <<<")
    print("============================================================")


if __name__ == "__main__":
    run_all_tests()
