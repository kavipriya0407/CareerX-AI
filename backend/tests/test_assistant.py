import os
import sys
from unittest.mock import patch
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.database import Base
from app.config import settings
from app.models.user import User
from app.models.skill import Skill
from app.models.resume import Resume
from app.routes.assistant import chat_with_assistant
from app.schemas.assistant import AssistantChatRequest, AssistantMessage
from app.services.ai_service import ai_service

TEST_DB_URL = "sqlite:///./test_assistant_isolated.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def setup_test_db():
    Base.metadata.create_all(bind=test_engine)


def teardown_test_db():
    Base.metadata.drop_all(bind=test_engine)
    if os.path.exists("./test_assistant_isolated.db"):
        try:
            os.remove("./test_assistant_isolated.db")
        except OSError:
            pass


def test_assistant_route_and_gemini_chat():
    setup_test_db()
    db = TestingSessionLocal()
    try:
        assert "/api/assistant/chat" in app.openapi()["paths"]

        student = User(
            full_name="Asha K",
            email="asha.assistant@university.edu",
            hashed_password="hash",
            university="Anna University",
            major="Computer Science",
            graduation_year=2026,
            is_active=True,
        )
        db.add(student)
        db.commit()
        db.refresh(student)

        db.add(Skill(user_id=student.id, name="Python", category="Technical"))
        db.add(Skill(user_id=student.id, name="SQL", category="Technical"))
        db.add(
            Resume(
                user_id=student.id,
                filename="asha.pdf",
                file_size=1024,
                extracted_text="Python SQL Resume",
                structured_analysis={"projects": [{"title": "Expense Tracker"}]},
                readiness_score=70.0,
            )
        )
        db.commit()

        mock_llm_output = {
            "reply": "A list in Python can be changed after creation (mutable), while a tuple cannot (immutable).",
            "key_points": [
                "Use lists [] when items will change.",
                "Use tuples () for fixed data like coordinates.",
            ],
            "code_example": "nums = [1, 2, 3]\nnums.append(4)\ncoords = (10, 20)",
            "follow_up_prompts": [
                "When are tuples faster than lists?",
                "Can you give a Python interview question on lists?",
            ],
        }

        with patch.object(ai_service, "generate_json_completion", return_value=mock_llm_output) as mock_gen:
            req = AssistantChatRequest(
                message="What is the difference between list and tuple in Python?",
                topic="python",
                history=[AssistantMessage(role="user", content="Hi, I am a beginner.")],
            )
            res = chat_with_assistant(req=req, current_user=student, db=db)
            assert res.ai_powered is True
            assert res.topic == "python"
            assert "mutable" in res.reply.lower()
            assert len(res.key_points) == 2
            assert "append" in (res.code_example or "")
            assert len(res.follow_up_prompts) == 2

            # Verify prompt included student's own real context
            called_prompt = mock_gen.call_args[0][0]
            assert "Python" in called_prompt
            assert "SQL" in called_prompt
            assert "Expense Tracker" in called_prompt

        # Verify missing API key raises clean 400 (never returns fake answer)
        with patch.object(settings, "AI_API_KEY", ""), patch.dict(
            os.environ, {"AI_API_KEY": ""}, clear=False
        ):
            try:
                chat_with_assistant(
                    req=AssistantChatRequest(message="Explain SQL joins", topic="sql"),
                    current_user=student,
                    db=db,
                )
                assert False, "Missing API key must raise HTTPException 400"
            except HTTPException as exc:
                assert exc.status_code == 400

        print("PASS: test_assistant_route_and_gemini_chat")
    finally:
        db.close()
        teardown_test_db()


if __name__ == "__main__":
    print("============================================================")
    print("Starting AI Career Assistant Test Suite")
    print("============================================================")
    test_assistant_route_and_gemini_chat()
    print("============================================================")
    print(">>> ALL AI CAREER ASSISTANT TESTS PASSED 100%! <<<")
    print("============================================================")
