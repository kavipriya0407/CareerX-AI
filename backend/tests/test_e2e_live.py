import os
import sys
import time
import subprocess
import httpx

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from tests.test_resume import generate_sample_pdf_bytes

E2E_DB_PATH = os.path.join(BACKEND_DIR, "test_e2e_live.db")


def _generate_pdf_bytes() -> bytes:
    text = (
        "Jordan Taylor\n"
        "jordan.taylor@university.edu | (555) 234-5678\n\n"
        "EDUCATION\n"
        "B.S. in Computer Science, State Technical Institute, GPA: 3.9 / 4.0\n\n"
        "TECHNICAL SKILLS\n"
        "Python, FastAPI, PostgreSQL, Docker, Git, REST APIs, SQL, React\n\n"
        "PROJECTS\n"
        "CareerX Intelligence Service\n"
        "Built REST APIs with FastAPI, PostgreSQL, and JWT authentication handling 10k reqs/day.\n"
    )
    return generate_sample_pdf_bytes(text)


def run_e2e():
    print("============================================================")
    print("Starting Phase 7 Live HTTP End-to-End Integration Test")
    print("============================================================")

    if os.path.exists(E2E_DB_PATH):
        os.remove(E2E_DB_PATH)

    env = os.environ.copy()
    env["DATABASE_URL"] = "sqlite:///./test_e2e_live.db"
    env["ENVIRONMENT"] = "testing"
    env["AI_API_KEY"] = ""
    env["CORS_ORIGINS"] = "http://localhost:5173,https://careerx-ai.vercel.app"
    env["CORS_ORIGIN_REGEX"] = r"https://.*\.vercel\.app"

    port = 8099
    base_url = f"http://127.0.0.1:{port}"

    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=BACKEND_DIR,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        # 1. Wait for server health
        ready = False
        with httpx.Client(timeout=10.0) as client:
            for _ in range(30):
                try:
                    r = client.get(f"{base_url}/api/health")
                    if r.status_code == 200:
                        health = r.json()
                        assert health["status"] == "online"
                        assert health["database"] == "connected"
                        ready = True
                        break
                except Exception:
                    time.sleep(0.4)

            if not ready:
                proc.terminate()
                out, _ = proc.communicate(timeout=5)
                raise AssertionError(f"Live FastAPI server failed to become healthy within timeout. Server output:\n{out}")
            print("PASS: Live server /api/health & DB check")

            # 2. CORS preflight check (local + Vercel preview regex)
            for origin in ["http://localhost:5173", "https://careerx-preview-123.vercel.app"]:
                cors_res = client.options(
                    f"{base_url}/api/auth/login",
                    headers={
                        "Origin": origin,
                        "Access-Control-Request-Method": "POST",
                        "Access-Control-Request-Headers": "Authorization,Content-Type",
                    },
                )
                assert cors_res.status_code == 200
                assert cors_res.headers.get("access-control-allow-origin") == origin
            print("PASS: CORS headers for localhost & Vercel regex origins")

            # 2b. Guest Mode resume analysis (no auth, no DB persistence)
            guest_res = client.post(
                f"{base_url}/api/resume/guest-analyze",
                files={"file": ("guest_resume.pdf", _generate_pdf_bytes(), "application/pdf")},
            )
            assert guest_res.status_code == 200, guest_res.text
            assert "no-store" in guest_res.headers.get("cache-control", "")
            guest_payload = guest_res.json()
            assert guest_payload["guest_mode"] is True
            assert guest_payload["readiness_score"] > 0
            assert "Python" in guest_payload["technical_skills"]
            print("PASS: Live Guest Mode /api/resume/guest-analyze without login")

            # 3. Registration & Login
            reg_res = client.post(
                f"{base_url}/api/auth/register",
                json={
                    "full_name": "Jordan Taylor",
                    "email": "jordan.e2e@university.edu",
                    "password": "InitialPassword123!",
                    "university": "State Technical Institute",
                    "major": "Computer Science",
                    "graduation_year": 2026,
                },
            )
            assert reg_res.status_code == 201, reg_res.text

            login_res = client.post(
                f"{base_url}/api/auth/login",
                json={"email": "jordan.e2e@university.edu", "password": "InitialPassword123!"},
            )
            assert login_res.status_code == 200, login_res.text
            token = login_res.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}

            # 4. Profile, Graduation Year 2030, Extended Fields & Change Password
            me_res = client.get(f"{base_url}/api/auth/me", headers=headers)
            assert me_res.status_code == 200
            assert me_res.json()["email"] == "jordan.e2e@university.edu"

            prof_put = client.put(
                f"{base_url}/api/auth/me",
                json={
                    "full_name": "Jordan Taylor",
                    "university": "State Technical Institute",
                    "major": "B.S. Computer Science",
                    "graduation_year": 2030,
                    "github_url": "https://github.com/jordan-taylor",
                    "bio": "Backend & AI systems student.",
                    "permanent_address": "101 Tech Park Ave, Austin, TX",
                },
                headers=headers,
            )
            assert prof_put.status_code == 200, prof_put.text
            prof_body = prof_put.json()
            assert prof_body["graduation_year"] == 2030
            assert prof_body["github_url"] == "https://github.com/jordan-taylor"
            assert prof_body["permanent_address"] == "101 Tech Park Ave, Austin, TX"

            notif_res = client.get(f"{base_url}/api/notifications", headers=headers)
            assert notif_res.status_code == 200, notif_res.text
            notif_body = notif_res.json()
            assert notif_body["unread_count"] >= 2
            assert notif_body["notifications"][0]["created_at"].endswith("+05:30"), (
                f"Expected IST +05:30 timestamp, got {notif_body['notifications'][0]['created_at']}"
            )

            # Verify multi-account isolation & HTTP 401/403/404/422 handling over live HTTP
            reg_b = client.post(
                f"{base_url}/api/auth/register",
                json={
                    "full_name": "Second Student",
                    "email": "second.e2e@university.edu",
                    "password": "SecondPassword123!",
                },
            )
            assert reg_b.status_code == 201
            login_b = client.post(
                f"{base_url}/api/auth/login",
                json={"email": "second.e2e@university.edu", "password": "SecondPassword123!"},
            )
            assert login_b.status_code == 200
            headers_b = {"Authorization": f"Bearer {login_b.json()['access_token']}"}

            notif_b = client.get(f"{base_url}/api/notifications", headers=headers_b)
            assert notif_b.status_code == 200
            assert notif_b.json()["student_id"] != notif_body["student_id"]

            # Cross-user notification mark-read returns 404
            a_notif_id = notif_body["notifications"][0]["id"]
            cross_read = client.patch(f"{base_url}/api/notifications/{a_notif_id}/read", headers=headers_b)
            assert cross_read.status_code == 404

            # Unauthenticated request returns 401
            unauth = client.get(f"{base_url}/api/notifications")
            assert unauth.status_code == 401

            # Invalid login returns 401
            bad_login = client.post(
                f"{base_url}/api/auth/login",
                json={"email": "second.e2e@university.edu", "password": "WrongPassword!"},
            )
            assert bad_login.status_code == 401

            # Invalid profile graduation year returns 422
            bad_prof = client.put(
                f"{base_url}/api/auth/me",
                json={"graduation_year": 1999},
                headers=headers_b,
            )
            assert bad_prof.status_code == 422

            pwd_res = client.post(
                f"{base_url}/api/auth/change-password",
                json={
                    "current_password": "InitialPassword123!",
                    "new_password": "UpdatedPassword456!",
                },
                headers=headers,
            )
            assert pwd_res.status_code == 200, pwd_res.text

            relogin = client.post(
                f"{base_url}/api/auth/login",
                json={"email": "jordan.e2e@university.edu", "password": "UpdatedPassword456!"},
            )
            assert relogin.status_code == 200
            print("PASS: Live Auth registration, JWT login, profile, and password change")

            # 5. Resume Upload (PyMuPDF over HTTP multipart)
            pdf_bytes = _generate_pdf_bytes()
            upload_res = client.post(
                f"{base_url}/api/resume/upload",
                files={"file": ("jordan_resume.pdf", pdf_bytes, "application/pdf")},
                headers=headers,
            )
            assert upload_res.status_code == 201, upload_res.text
            resume_id = upload_res.json()["id"]
            assert "Python" in upload_res.json()["extracted_text"]

            hist_res = client.get(f"{base_url}/api/resume/history", headers=headers)
            assert hist_res.status_code == 200 and len(hist_res.json()) == 1
            assert hist_res.json()[0]["id"] == resume_id
            print("PASS: Live Resume PDF upload via PyMuPDF & history persistence")

            # 6. Skill Gaps & Manual Skill Addition
            gaps_res = client.get(f"{base_url}/api/skills/gaps", headers=headers)
            assert gaps_res.status_code == 200
            assert len(gaps_res.json()["ranked_careers"]) == 7

            add_skill_res = client.post(
                f"{base_url}/api/skills/my-skills",
                json={"name": "Redis", "category": "Backend", "proficiency": "Intermediate"},
                headers=headers,
            )
            assert add_skill_res.status_code == 201
            print("PASS: Live Skill Gap diagnostics & skill profile sync")

            # 7. Career & Course Recommendations
            career_res = client.get(f"{base_url}/api/career/recommendations", headers=headers)
            assert career_res.status_code == 200
            assert len(career_res.json()["recommendations"]) == 7

            course_res = client.get(f"{base_url}/api/courses/recommendations", headers=headers)
            assert course_res.status_code == 200
            courses = course_res.json()["courses"]
            assert len(courses) >= 15

            course_patch = client.patch(
                f"{base_url}/api/courses/recommendations/{courses[0]['id']}/status",
                json={"status": "Completed"},
                headers=headers,
            )
            assert course_patch.status_code == 200
            assert course_patch.json()["status"] == "Completed"
            print("PASS: Live Career & Course recommendations with DB status persistence")

            # 8. Interview Prep & Readiness Audit
            q_res = client.get(f"{base_url}/api/interview/questions", headers=headers)
            assert q_res.status_code == 200
            q_id = q_res.json()["questions"][0]["id"]

            eval_res = client.post(
                f"{base_url}/api/interview/evaluate",
                json={
                    "question_id": q_id,
                    "answer": "Async handlers yield on I/O in FastAPI's event loop, whereas sync routes use a threadpool.",
                },
                headers=headers,
            )
            assert eval_res.status_code == 200
            assert eval_res.json()["numeric_score"] >= 5.0

            readiness_res = client.post(f"{base_url}/api/career/readiness/recalculate", headers=headers)
            assert readiness_res.status_code == 200
            assert readiness_res.json()["overall_score"] > 50.0
            print("PASS: Live Interview evaluation & Readiness audit")

            # 9. Progress Tracking & Dashboard Overview
            prog_add = client.post(
                f"{base_url}/api/progress",
                json={"skill_name": "Celery Workers", "category": "Backend", "status": "Completed", "hours_spent": 3.5},
                headers=headers,
            )
            assert prog_add.status_code == 201
            prog_id = prog_add.json()["id"]

            prog_get = client.get(f"{base_url}/api/progress", headers=headers)
            assert prog_get.status_code == 200
            assert prog_get.json()["weekly_hours"] == 3.5

            dash_res = client.get(f"{base_url}/api/dashboard/overview", headers=headers)
            assert dash_res.status_code == 200
            dash = dash_res.json()
            assert dash["resume_status"]["has_resume"] is True
            assert dash["resume_status"]["latest_filename"] == "jordan_resume.pdf"
            assert dash["total_skills_identified"] >= 8
            assert len(dash["recommended_roles"]) == 4
            assert len(dash["recent_activities"]) >= 3

            prog_del = client.delete(f"{base_url}/api/progress/{prog_id}", headers=headers)
            assert prog_del.status_code == 200
            print("PASS: Live Progress tracker & Dashboard overview aggregation")

        print("============================================================")
        print(">>> ALL PHASE 7 LIVE HTTP E2E TESTS PASSED 100%! <<<")
        print("============================================================")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
        if os.path.exists(E2E_DB_PATH):
            try:
                os.remove(E2E_DB_PATH)
            except OSError:
                pass


if __name__ == "__main__":
    run_e2e()
