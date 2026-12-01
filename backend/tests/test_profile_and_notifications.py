import os
import sys
from fastapi import HTTPException
from sqlalchemy import create_engine, text, inspect
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.database import Base, ensure_schema_columns
from app.models.user import User
from app.models.notification import Notification
from app.routes.auth import register, login, get_me, update_profile
from app.routes.notifications import (
    list_notifications,
    mark_notification_read,
    mark_all_notifications_read,
    delete_notification,
)
from app.schemas.user import UserRegisterRequest, UserLoginRequest, UserUpdateRequest

# Isolated test database
TEST_DB_URL = "sqlite:///./test_profile_notifications_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def setup_test_db():
    Base.metadata.create_all(bind=test_engine)


def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_profile_notifications_isolated.db"):
        try:
            os.remove("./test_profile_notifications_isolated.db")
        except OSError:
            pass


def test_legacy_users_table_column_migration():
    """Verify ensure_schema_columns safely migrates an existing users table without data loss."""
    mig_url = "sqlite:///./test_migration_isolated.db"
    mig_engine = create_engine(mig_url, connect_args={"check_same_thread": False})
    try:
        with mig_engine.begin() as conn:
            conn.execute(text("DROP TABLE IF EXISTS users"))
            conn.execute(text("""
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name VARCHAR(100) NOT NULL,
                    email VARCHAR(255) NOT NULL UNIQUE,
                    hashed_password VARCHAR(255) NOT NULL,
                    university VARCHAR(150),
                    major VARCHAR(100),
                    graduation_year INTEGER,
                    is_active BOOLEAN NOT NULL DEFAULT 1,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL
                )
            """))
            conn.execute(text(
                "INSERT INTO users (full_name, email, hashed_password) VALUES ('Legacy User', 'legacy@uni.edu', 'hash')"
            ))

        ensure_schema_columns(mig_engine)

        cols = {c["name"] for c in inspect(mig_engine).get_columns("users")}
        assert "github_url" in cols
        assert "bio" in cols
        assert "permanent_address" in cols

        with mig_engine.connect() as conn:
            row = conn.execute(text("SELECT full_name, email FROM users WHERE email='legacy@uni.edu'")).fetchone()
            assert row is not None and row[0] == "Legacy User"
        print("PASS: test_legacy_users_table_column_migration")
    finally:
        mig_engine.dispose()
        if os.path.exists("./test_migration_isolated.db"):
            try:
                os.remove("./test_migration_isolated.db")
            except OSError:
                pass


def test_two_students_profile_persistence_and_isolation():
    """Verify 2024-2030 graduation years, dynamic profile saving, persistence after re-login, and account isolation."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        # Register Student A (graduation year 2029)
        student_a = register(
            UserRegisterRequest(
                full_name="Ananya Sharma",
                email="ananya.sharma@uni.edu",
                password="PasswordA123!",
                university="IIT Madras",
                major="B.Tech Artificial Intelligence",
                graduation_year=2029,
            ),
            db,
        )
        # Register Student B (graduation year 2030)
        student_b = register(
            UserRegisterRequest(
                full_name="Rohan Verma",
                email="rohan.verma@uni.edu",
                password="PasswordB123!",
                university="NIT Trichy",
                major="B.E. Computer Science",
                graduation_year=2030,
            ),
            db,
        )

        assert student_a.id != student_b.id
        student_a_id = student_a.id
        student_b_id = student_b.id
        assert student_a.graduation_year == 2029
        assert student_b.graduation_year == 2030
        assert student_a.github_url is None
        assert student_a.bio is None
        assert student_a.permanent_address is None

        # Update Student A's complete profile including 2030 graduation year, github, bio, permanent address
        updated_a = update_profile(
            UserUpdateRequest(
                full_name="Ananya S.",
                university="IIT Madras",
                major="M.Tech Data Science",
                graduation_year=2030,
                github_url="github.com/ananya-ai",
                bio="Focused on NLP and backend distributed systems.",
                permanent_address="42 Gandhi Nagar, Adyar, Chennai 600020",
            ),
            current_user=student_a,
            db=db,
        )
        assert updated_a.full_name == "Ananya S."
        assert updated_a.graduation_year == 2030
        assert updated_a.github_url == "https://github.com/ananya-ai"
        assert updated_a.bio == "Focused on NLP and backend distributed systems."
        assert updated_a.permanent_address == "42 Gandhi Nagar, Adyar, Chennai 600020"

        # Simulate logout & fresh login with a brand-new DB session
        db.close()
        db = TestingSessionLocal()

        login_a = login(UserLoginRequest(email="ananya.sharma@uni.edu", password="PasswordA123!"), db)
        assert login_a.user.id == student_a_id
        assert login_a.user.full_name == "Ananya S."
        assert login_a.user.graduation_year == 2030
        assert login_a.user.github_url == "https://github.com/ananya-ai"
        assert login_a.user.bio == "Focused on NLP and backend distributed systems."
        assert login_a.user.permanent_address == "42 Gandhi Nagar, Adyar, Chennai 600020"

        # Verify Student B never sees Student A's data
        login_b = login(UserLoginRequest(email="rohan.verma@uni.edu", password="PasswordB123!"), db)
        assert login_b.user.id == student_b_id
        assert login_b.user.full_name == "Rohan Verma"
        assert login_b.user.university == "NIT Trichy"
        assert login_b.user.graduation_year == 2030
        assert login_b.user.github_url is None
        assert login_b.user.bio is None
        assert login_b.user.permanent_address is None

        print("PASS: test_two_students_profile_persistence_and_isolation")
    finally:
        db.close()
        teardown_test_db()


def test_user_specific_notifications_lifecycle_and_isolation():
    """Verify notifications are scoped per user, support read/unread & empty state, and block cross-user access."""
    setup_test_db()
    db = TestingSessionLocal()
    try:
        paths = app.openapi()["paths"]
        assert "/api/notifications" in paths and "get" in paths["/api/notifications"]
        assert "/api/notifications/{notification_id}/read" in paths and "patch" in paths["/api/notifications/{notification_id}/read"]
        assert "/api/notifications/mark-all-read" in paths and "post" in paths["/api/notifications/mark-all-read"]
        assert "/api/notifications/{notification_id}" in paths and "delete" in paths["/api/notifications/{notification_id}"]

        user_a = register(
            UserRegisterRequest(full_name="Student A", email="notif.a@uni.edu", password="Password123!"),
            db,
        )
        user_b = register(
            UserRegisterRequest(full_name="Student B", email="notif.b@uni.edu", password="Password123!"),
            db,
        )

        # Updating A creates a second notification only for A
        update_profile(UserUpdateRequest(bio="Student A Bio"), current_user=user_a, db=db)

        list_a = list_notifications(limit=25, current_user=user_a, db=db)
        list_b = list_notifications(limit=25, current_user=user_b, db=db)

        assert list_a.student_id == user_a.id
        assert list_a.total_count == 2
        assert list_a.unread_count == 2

        assert list_b.student_id == user_b.id
        assert list_b.total_count == 1
        assert list_b.unread_count == 1

        # Cross-user isolation: B cannot read-mark or delete A's notification
        a_notif_id = list_a.notifications[0].id
        try:
            mark_notification_read(notification_id=a_notif_id, current_user=user_b, db=db)
            assert False, "Cross-user mark_read should raise 404"
        except HTTPException as exc:
            assert exc.status_code == 404

        try:
            delete_notification(notification_id=a_notif_id, current_user=user_b, db=db)
            assert False, "Cross-user delete should raise 404"
        except HTTPException as exc:
            assert exc.status_code == 404

        # Mark single notification read for A
        marked = mark_notification_read(notification_id=a_notif_id, current_user=user_a, db=db)
        assert marked.is_read is True

        after_one = list_notifications(limit=25, current_user=user_a, db=db)
        assert after_one.unread_count == 1

        # Mark all read for A
        res_all = mark_all_notifications_read(current_user=user_a, db=db)
        assert res_all["marked_read"] == 1

        after_all = list_notifications(limit=25, current_user=user_a, db=db)
        assert after_all.unread_count == 0

        # Dismiss all notifications for A -> verify clean empty state
        for n in after_all.notifications:
            delete_notification(notification_id=n.id, current_user=user_a, db=db)

        empty_a = list_notifications(limit=25, current_user=user_a, db=db)
        assert empty_a.total_count == 0
        assert empty_a.unread_count == 0
        assert empty_a.notifications == []

        # Student B's notification remains untouched
        still_b = list_notifications(limit=25, current_user=user_b, db=db)
        assert still_b.total_count == 1
        assert still_b.unread_count == 1

        # Verify IST (+05:30) timezone offset on serialized notification timestamps
        notif_tz_offset = still_b.notifications[0].created_at.utcoffset()
        assert notif_tz_offset is not None and notif_tz_offset.total_seconds() == 5.5 * 3600

        # Verify naive UTC DB timestamps convert accurately to IST (+05:30)
        from datetime import datetime
        from app.utils.datetime_utils import to_ist
        naive_utc = datetime(2026, 12, 1, 7, 53, 53)
        ist_dt = to_ist(naive_utc)
        assert ist_dt.hour == 13 and ist_dt.minute == 23 and ist_dt.isoformat().endswith("+05:30")

        print("PASS: test_user_specific_notifications_lifecycle_and_isolation")
    finally:
        db.close()
        teardown_test_db()


def run_all_tests():
    print("============================================================")
    print("Starting Profile Persistence, Isolation & Notifications Tests")
    print("============================================================")
    test_legacy_users_table_column_migration()
    test_two_students_profile_persistence_and_isolation()
    test_user_specific_notifications_lifecycle_and_isolation()
    print("============================================================")
    print(">>> ALL PROFILE & NOTIFICATIONS TESTS PASSED 100%! <<<")
    print("============================================================")


if __name__ == "__main__":
    run_all_tests()
