import os
import sys
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.database import Base, get_db
from app.models.user import User
from app.utils.security import get_password_hash
from app.services.college_service import seed_college_directory

TEST_DB_URL = "sqlite:///./test_admin_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _setup():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        seed_college_directory(db)
        db.add(User(
            full_name="Test Admin",
            email="admin@testcareerx.ai",
            hashed_password=get_password_hash("AdminPass123!"),
            role="ADMIN",
            is_active=True,
        ))
        db.commit()
    finally:
        db.close()


def _teardown():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_admin_isolated.db"):
        try:
            os.remove("./test_admin_isolated.db")
        except Exception:
            pass


def test_rbac_admin_dashboard_and_college_directory():
    _setup()
    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)

        # 1. Register a student (always STUDENT, default graduation_year=2026)
        reg = client.post("/api/auth/register", json={
            "full_name": "Priya Student",
            "email": "priya@student.edu",
            "password": "Password123!",
            "graduation_year": 2026,
        })
        assert reg.status_code == 201, reg.text
        assert reg.json()["role"] == "STUDENT"

        # 2. Student login works, Admin portal login rejects STUDENT with 403
        stu_login = client.post("/api/auth/login", json={
            "email": "priya@student.edu",
            "password": "Password123!",
        })
        assert stu_login.status_code == 200
        stu_token = stu_login.json()["access_token"]
        stu_headers = {"Authorization": f"Bearer {stu_token}"}

        blocked_admin_login = client.post("/api/auth/admin/login", json={
            "email": "priya@student.edu",
            "password": "Password123!",
        })
        assert blocked_admin_login.status_code == 403

        # 3. Student cannot access /api/admin/* endpoints -> 403
        assert client.get("/api/admin/overview", headers=stu_headers).status_code == 403
        assert client.get("/api/admin/users", headers=stu_headers).status_code == 403

        # 3b. Stale STUDENT-scoped JWT cannot access /api/admin/* even if DB role is ADMIN
        from app.utils.security import create_access_token
        admin_db = TestingSessionLocal()
        try:
            adm_row = admin_db.query(User).filter(User.email == "admin@testcareerx.ai").first()
            stale_student_token = create_access_token(subject=adm_row.id, role="STUDENT")
        finally:
            admin_db.close()
        assert client.get(
            "/api/admin/overview",
            headers={"Authorization": f"Bearer {stale_student_token}"},
        ).status_code == 403

        # 4. Student with only graduation_year=2026 and no resume gets 0.0 (not 2/100)
        readiness = client.get("/api/career/readiness", headers=stu_headers)
        assert readiness.status_code == 200
        assert readiness.json()["overall_score"] == 0.0

        # 5. India & International college search + custom college add
        india_cols = client.get("/api/auth/colleges", params={"q": "IIT", "country": "india"})
        assert india_cols.status_code == 200
        assert any("IIT" in c["short"] or "Indian Institute" in c["name"] for c in india_cols.json()["colleges"])

        global_cols = client.get("/api/auth/colleges", params={"q": "Oxford", "country": "international"})
        assert global_cols.status_code == 200
        assert any("Oxford" in c["name"] for c in global_cols.json()["colleges"])

        custom_col = client.post("/api/auth/colleges/custom", json={
            "name": "Horizon Institute of Engineering",
            "city": "Coimbatore",
            "country": "India",
        })
        assert custom_col.status_code == 201
        assert custom_col.json()["verified"] is False
        custom_id = custom_col.json()["id"]

        # 6. Student submits feedback
        fb = client.post("/api/feedback", headers=stu_headers, json={
            "category": "Feature",
            "subject": "Great Resume Builder",
            "message": "PDF export works cleanly.",
            "rating": 5,
        })
        assert fb.status_code == 201
        fb_id = fb.json()["id"]

        # 7. Admin login & full admin workflow
        adm_login = client.post("/api/auth/admin/login", json={
            "email": "admin@testcareerx.ai",
            "password": "AdminPass123!",
        })
        assert adm_login.status_code == 200, adm_login.text
        adm_token = adm_login.json()["access_token"]
        adm_headers = {"Authorization": f"Bearer {adm_token}"}

        ov = client.get("/api/admin/overview", headers=adm_headers)
        assert ov.status_code == 200
        assert ov.json()["total_users"] == 2
        assert ov.json()["open_feedback"] == 1
        assert any(
            log["action"] == "USER_REGISTERED" and log["actor_email"] == "priya@student.edu"
            for log in ov.json()["recent_logs"]
        )

        # Verify custom college as Admin
        ver = client.patch(f"/api/admin/colleges/{custom_id}", headers=adm_headers, json={"is_verified": True})
        assert ver.status_code == 200
        assert ver.json()["verified"] is True

        # Resolve feedback & export CSV report
        res_fb = client.patch(f"/api/admin/feedback/{fb_id}", headers=adm_headers, json={"status": "Resolved"})
        assert res_fb.status_code == 200
        csv_res = client.get("/api/admin/reports/export", headers=adm_headers)
        assert csv_res.status_code == 200
        assert "priya@student.edu" in csv_res.text
    finally:
        app.dependency_overrides.clear()
        _teardown()
