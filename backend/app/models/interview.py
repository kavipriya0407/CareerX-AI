from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float, JSON
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    role_track = Column(String(100), nullable=False)
    question_type = Column(String(50), nullable=False)  # Technical, Project Deep Dive, HR / Behavioral
    question_text = Column(Text, nullable=False)
    context = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    results = relationship("InterviewResult", back_populates="question", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<InterviewQuestion(id={self.id}, type='{self.question_type}')>"

class InterviewResult(Base):
    __tablename__ = "interview_results"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    question_id = Column(Integer, ForeignKey("interview_questions.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    student_answer = Column(Text, nullable=False)
    ai_score = Column(String(50), nullable=True)
    ai_rating = Column(String(100), nullable=True)
    ai_feedback = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    question = relationship("InterviewQuestion", back_populates="results")
    user = relationship("User", backref="interview_results")
