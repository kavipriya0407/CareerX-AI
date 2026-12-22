import os
import sys
from datetime import timedelta
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database import Base
from app.models.user import User
from app.routes.health import health_check
from app.routes.auth import register, login, get_me, update_profile
from app.schemas.user import UserRegisterRequest, UserLoginRequest, UserUpdateRequest
from app.utils.security import (
    create_access_token,
    decode_access_token,
    verify_password,
    get_password_hash
)
from app.utils.dependencies import get_current_user
from fastapi.security import HTTPAuthorizationCredentials

# Isolated SQLite Test Database
TEST_DB_URL = "sqlite:///./test_auth_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

def setup_test_db():
    Base.metadata.create_all(bind=test_engine)

def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_auth_isolated.db"):
        try:
            os.remove("./test_auth_isolated.db")
        except Exception:
            pass

def test_health():
    res = health_check()
    assert res["status"] == "online"
    assert res["service"] == "CareerX AI"
    print("PASS: test_health")

def test_registration_success():
    db = TestingSessionLocal()
    req = UserRegisterRequest(
        full_name="Sarah Connor",
        email="sarah.connor@university.edu",
        password="SecurePassword123!",
        university="State Technical Institute",
        major="Computer Science",
        graduation_year=2026
    )
    user = register(req, db)
    assert user.id is not None
    assert user.email == "sarah.connor@university.edu"
    assert user.full_name == "Sarah Connor"
    assert user.is_active is True
    assert not hasattr(user, "password"), "Plaintext password must not exist on model"
    db.close()
    print("PASS: test_registration_success")

def test_duplicate_registration_fails():
    db = TestingSessionLocal()
    req = UserRegisterRequest(
        full_name="Sarah Duplicate",
        email="sarah.connor@university.edu",
        password="AnotherPassword123!"
    )
    try:
        register(req, db)
        assert False, "Duplicate email registration should have raised HTTPException 409"
    except HTTPException as e:
        assert e.status_code == 409
        assert "already registered" in e.detail.lower()
    finally:
        db.close()
    print("PASS: test_duplicate_registration_fails")

def test_registration_weak_password():
    db = TestingSessionLocal()
    try:
        # Pydantic or security layer validates minimum 6 characters
        req = UserRegisterRequest(
            full_name="Short Pass User",
            email="short.pass@university.edu",
            password="123"  # under 6 chars
        )
        register(req, db)
        assert False, "Short password should have failed validation"
    except Exception as e:
        # Pydantic ValidationError or HTTPException
        assert "at least 6 characters" in str(e).lower()
    finally:
        db.close()
    print("PASS: test_registration_weak_password")

def test_login_success():
    db = TestingSessionLocal()
    req = UserLoginRequest(
        email="sarah.connor@university.edu",
        password="SecurePassword123!"
    )
    token_resp = login(req, db)
    assert token_resp.access_token is not None
    assert token_resp.token_type == "bearer"
    assert token_resp.user.email == "sarah.connor@university.edu"
    assert token_resp.user.full_name == "Sarah Connor"
    db.close()
    print("PASS: test_login_success")

def test_login_incorrect_password():
    db = TestingSessionLocal()
    req = UserLoginRequest(
        email="sarah.connor@university.edu",
        password="WrongPassword999!"
    )
    try:
        login(req, db)
        assert False, "Incorrect password must raise 401"
    except HTTPException as e:
        assert e.status_code == 401
        assert "invalid" in e.detail.lower()
    finally:
        db.close()
    print("PASS: test_login_incorrect_password")

def test_login_nonexistent_email():
    db = TestingSessionLocal()
    req = UserLoginRequest(
        email="nonexistent.user@university.edu",
        password="SomePassword123!"
    )
    try:
        login(req, db)
        assert False, "Non-existent email must raise 401"
    except HTTPException as e:
        assert e.status_code == 401
        assert "invalid" in e.detail.lower()
    finally:
        db.close()
    print("PASS: test_login_nonexistent_email")

def test_current_user_with_valid_jwt():
    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "sarah.connor@university.edu").first()
    token = create_access_token(subject=user.id)
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
    authenticated_user = get_current_user(credentials=credentials, db=db)
    assert authenticated_user.id == user.id
    assert authenticated_user.email == "sarah.connor@university.edu"
    profile = get_me(authenticated_user)
    assert profile.email == "sarah.connor@university.edu"
    db.close()
    print("PASS: test_current_user_with_valid_jwt")

def test_current_user_without_token():
    db = TestingSessionLocal()
    try:
        get_current_user(credentials=None, db=db)
        assert False, "Missing credentials must raise 401"
    except HTTPException as e:
        assert e.status_code == 401
        assert "missing" in e.detail.lower()
    finally:
        db.close()
    print("PASS: test_current_user_without_token")

def test_current_user_invalid_token():
    db = TestingSessionLocal()
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="invalid.tampered.token")
    try:
        get_current_user(credentials=credentials, db=db)
        assert False, "Invalid token must raise 401"
    except HTTPException as e:
        assert e.status_code == 401
        assert "invalid" in e.detail.lower()
    finally:
        db.close()
    print("PASS: test_current_user_invalid_token")

def test_current_user_expired_token():
    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "sarah.connor@university.edu").first()
    expired_token = create_access_token(subject=user.id, expires_delta=timedelta(minutes=-5))
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=expired_token)
    try:
        get_current_user(credentials=credentials, db=db)
        assert False, "Expired token must raise 401"
    except HTTPException as e:
        assert e.status_code == 401
        assert "expired" in e.detail.lower()
    finally:
        db.close()
    print("PASS: test_current_user_expired_token")

def test_profile_update():
    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "sarah.connor@university.edu").first()
    update_req = UserUpdateRequest(
        full_name="Sarah Connor, M.S.",
        major="Artificial Intelligence",
        university="Advanced Institute of Technology",
        graduation_year=2027
    )
    updated = update_profile(update_req, user, db)
    assert updated.full_name == "Sarah Connor, M.S."
    assert updated.major == "Artificial Intelligence"
    assert updated.university == "Advanced Institute of Technology"
    assert updated.graduation_year == 2027
    db.close()
    print("PASS: test_profile_update")

def test_database_persistence_and_argon2():
    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "sarah.connor@university.edu").first()
    assert user is not None
    assert user.hashed_password.startswith("$argon2id$")
    assert verify_password("SecurePassword123!", user.hashed_password) is True
    assert verify_password("WrongPassword!", user.hashed_password) is False
    db.close()
    print("PASS: test_database_persistence_and_argon2")

def test_registration_normalization_and_cors():
    import re
    from pydantic import ValidationError
    from app.config import Settings

    # 1. Whitespace-padded short name should fail validation cleanly
    try:
        UserRegisterRequest(
            full_name="  A  ",
            email="short.trimmed@university.edu",
            password="SecurePassword123!",
        )
        assert False, "Padded 1-char full_name must fail validation"
    except ValidationError:
        pass

    # 2. Mixed-case duplicate email must raise 409 Conflict
    db = TestingSessionLocal()
    try:
        dup_req = UserRegisterRequest(
            full_name="Case Dup User",
            email="  SARAH.CONNOR@UNIVERSITY.EDU  ",
            password="AnotherPassword123!",
            university="",
            graduation_year="",
        )
        assert dup_req.email == "sarah.connor@university.edu"
        assert dup_req.university is None
        assert dup_req.graduation_year is None
        try:
            register(dup_req, db)
            assert False, "Case-insensitive duplicate email must raise 409"
        except HTTPException as e:
            assert e.status_code == 409
    finally:
        db.close()

    # 3. Verify development CORS regex matches alternate local ports & rejects untrusted origins
    dev_settings = Settings(ENVIRONMENT="development", CORS_ORIGIN_REGEX="")
    pattern = dev_settings.effective_cors_origin_regex
    assert pattern is not None
    assert re.match(pattern, "http://localhost:5174")
    assert re.match(pattern, "http://127.0.0.1:5174")
    assert re.match(pattern, "http://localhost:4173")
    assert re.match(pattern, "http://192.168.1.25:5173")
    assert re.match(pattern, "https://careerx-ai-system.vercel.app")
    assert re.match(pattern, "https://careerx-ai-system-git-main-kavipriya0407.vercel.app")
    assert not re.match(pattern, "https://untrusted.example.com")
    print("PASS: test_registration_normalization_and_cors")


def test_college_autocomplete_and_validation():
    from app.routes.auth import get_verified_colleges
    from app.services.college_service import validate_college_name

    res = get_verified_colleges(q="IIT Madras", limit=5)
    assert len(res["colleges"]) >= 1
    assert any("Indian Institute of Technology Madras" in c["name"] for c in res["colleges"])

    norm, err = validate_college_name("IIT Madras")
    assert err is None and norm == "IIT Madras"

    _, err_spam = validate_college_name("aaaaaa")
    assert err_spam is not None

    _, err_short = validate_college_name("xy")
    assert err_short is not None

    norm_ok, err_ok = validate_college_name("VSB Engineering College")
    assert err_ok is None and norm_ok == "VSB Engineering College"
    print("PASS: test_college_autocomplete_and_validation")


def run_all_tests():
    print("====================================================")
    print("Starting Automated Phase 2 Backend Test Suite")
    print("====================================================")
    setup_test_db()
    try:
        test_health()
        test_registration_success()
        test_duplicate_registration_fails()
        test_registration_weak_password()
        test_login_success()
        test_login_incorrect_password()
        test_login_nonexistent_email()
        test_current_user_with_valid_jwt()
        test_current_user_without_token()
        test_current_user_invalid_token()
        test_current_user_expired_token()
        test_profile_update()
        test_database_persistence_and_argon2()
        test_registration_normalization_and_cors()
        test_college_autocomplete_and_validation()
        print("====================================================")
        print(">>> ALL 15 AUTHENTICATION TESTS PASSED WITH 100% SUCCESS <<<")
        print("====================================================")
    finally:
        teardown_test_db()

if __name__ == "__main__":
    run_all_tests()
