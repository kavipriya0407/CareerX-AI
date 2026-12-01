import os
import sys
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database import Base
from app.models.user import User
from app.models.skill import Skill
from app.models.career import JobRole, JobRoleSkill, SkillGap
from app.services.skill_gap_service import skill_gap_service, CAREER_ROLES_DATA
from app.routes.skills import get_my_skills, add_my_skill, delete_my_skill, get_skill_gaps, get_career_role_gap
from app.schemas.skill_gap import SkillCreateRequest

# Setup isolated test database
TEST_DB_URL = "sqlite:///./test_skill_gap_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

def setup_test_db():
    Base.metadata.create_all(bind=test_engine)

def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_skill_gap_isolated.db"):
        try:
            os.remove("./test_skill_gap_isolated.db")
        except OSError:
            pass

def test_seven_career_roles_seeding():
    """Verify that all 7 standard tech career roles and skills are seeded in database."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        roles = skill_gap_service.ensure_job_roles_seeded(db)
        assert len(roles) == 7, f"Expected 7 career roles, found {len(roles)}"

        slugs = {r.slug for r in roles}
        expected_slugs = {
            "python-developer",
            "java-developer",
            "data-analyst",
            "data-scientist",
            "machine-learning-engineer",
            "full-stack-developer",
            "ai-engineer"
        }
        assert slugs == expected_slugs, f"Role slugs mismatch: {slugs} vs {expected_slugs}"

        # Verify required skills exist for each
        for role in roles:
            skills = db.query(JobRoleSkill).filter(JobRoleSkill.job_role_id == role.id).all()
            assert len(skills) >= 10, f"Role {role.title} should have at least 10 required skills, has {len(skills)}"

        print("PASS: test_seven_career_roles_seeding")
    finally:
        db.close()
        teardown_test_db()

def test_skill_matching_and_gap_evaluation():
    """Verify normalized matching, partial foundation match, and gap extraction."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        candidate_skills = {"Python", "fastapi", "POSTGRESQL", "docker", "Git", "JavaScript"}
        python_role_skills = [
            "Python", "FastAPI", "SQL", "PostgreSQL", "Git", "Docker",
            "REST APIs", "Redis", "Celery", "Unit Testing", "Object-Oriented Programming", "Linux"
        ]

        (
            existing,
            missing,
            partial,
            recommended,
            match_pct,
            compat
        ) = skill_gap_service.evaluate_role_gap(candidate_skills, python_role_skills)

        # Existing should have normalized matched skills
        assert "Python" in existing
        assert "FastAPI" in existing
        assert "PostgreSQL" in existing
        assert "Docker" in existing
        assert "Git" in existing
        assert len(existing) >= 5

        # Missing should list skills not held
        assert "Redis" in missing
        assert "Celery" in missing
        assert "Unit Testing" in missing

        # Match percentage should be greater than 40% and <= 100%
        assert 40.0 <= match_pct <= 100.0
        assert compat in ["Job Ready", "Competitive", "Developing", "High Growth Potential"]
        assert len(recommended) <= 4

        print("PASS: test_skill_matching_and_gap_evaluation")
    finally:
        db.close()
        teardown_test_db()

def test_analyze_and_persist_all_gaps_for_student():
    """Verify all 7 roles are evaluated, ranked, and persisted to SkillGap database table."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        # Create test student
        student = User(
            full_name="Sarah Connor",
            email="sarah.skills@careerx.ai",
            hashed_password="hash",
            is_active=True
        )
        db.add(student)
        db.commit()
        db.refresh(student)

        # Add initial skills
        initial_skills = ["Python", "FastAPI", "SQL", "Docker", "PyTorch", "LLM APIs", "LangChain"]
        for s in initial_skills:
            db.add(Skill(user_id=student.id, name=s, category="Technical"))
        db.commit()

        # Run full gap evaluation
        overview = skill_gap_service.analyze_and_persist_all_gaps(db, student.id)

        assert overview.student_id == student.id
        assert overview.total_student_skills == len(initial_skills)
        assert len(overview.ranked_careers) == 7

        # Verify ranking is sorted descending
        scores = [c.match_percentage for c in overview.ranked_careers]
        assert scores == sorted(scores, reverse=True), "Ranked careers must be sorted descending by match_percentage"

        # Verify SkillGap table was persisted in DB
        db_gaps = db.query(SkillGap).filter(SkillGap.user_id == student.id).all()
        assert len(db_gaps) == 7

        print("PASS: test_analyze_and_persist_all_gaps_for_student")
    finally:
        db.close()
        teardown_test_db()

def test_manual_skill_add_and_gap_recalculation():
    """Verify adding/deleting skills via route functions updates profile and recomputes gaps."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        student = User(
            full_name="David Chen",
            email="david.chen@careerx.ai",
            hashed_password="hash",
            is_active=True
        )
        db.add(student)
        db.commit()
        db.refresh(student)

        # Initially 0 skills
        initial_gaps = get_skill_gaps(current_user=student, db=db)
        assert initial_gaps.highest_match_percentage == 0.0

        # Add a skill
        add_req = SkillCreateRequest(name="Python", category="Technical", proficiency="Advanced")
        created_skill = add_my_skill(payload=add_req, current_user=student, db=db)
        assert created_skill.name == "Python"

        # Check that gaps were recomputed
        updated_gaps = get_skill_gaps(current_user=student, db=db)
        assert updated_gaps.highest_match_percentage > 0.0

        # Add a second skill
        add_my_skill(
            payload=SkillCreateRequest(name="FastAPI", category="Framework"),
            current_user=student,
            db=db
        )
        my_skills = get_my_skills(current_user=student, db=db)
        assert len(my_skills) == 2

        # Delete the first skill
        del_res = delete_my_skill(skill_id=created_skill.id, current_user=student, db=db)
        assert "removed successfully" in del_res["message"]

        skills_after_del = get_my_skills(current_user=student, db=db)
        assert len(skills_after_del) == 1
        assert skills_after_del[0].name == "FastAPI"

        print("PASS: test_manual_skill_add_and_gap_recalculation")
    finally:
        db.close()
        teardown_test_db()

if __name__ == "__main__":
    print("=" * 56)
    print("Starting Automated Task 4 (Skill Gap Analysis) Test Suite")
    print("=" * 56)
    test_seven_career_roles_seeding()
    test_skill_matching_and_gap_evaluation()
    test_analyze_and_persist_all_gaps_for_student()
    test_manual_skill_add_and_gap_recalculation()
    print("=" * 56)
    print(">>> ALL TASK 4 SKILL GAP TESTS PASSED 100% <<<")
    print("=" * 56)
