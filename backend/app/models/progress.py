from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Date
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class ProgressTracking(Base):
    __tablename__ = "progress_tracking"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    skill_name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False, default="Backend")
    status = Column(String(50), nullable=False, default="In Progress")  # Planned, In Progress, Completed
    hours_spent = Column(Float, default=0.0)
    logged_date = Column(Date, server_default=func.current_date())
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", backref="progress_entries")

    def __repr__(self):
        return f"<ProgressTracking(id={self.id}, skill='{self.skill_name}', status='{self.status}')>"
