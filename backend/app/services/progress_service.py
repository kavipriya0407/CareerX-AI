import logging
from datetime import date, timedelta
from typing import List, Dict
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.progress import ProgressTracking
from app.schemas.progress import (
    ProgressCreateRequest,
    ProgressUpdateRequest,
    ProgressItemResponse,
    DailyVelocityPoint,
    WeeklyVelocityPoint,
    ProgressOverviewResponse,
)

logger = logging.getLogger("careerx.progress")


class ProgressService:
    """
    Database-backed service for tracking learning milestones, study hours,
    daily velocity, and 6-week progress trends via ProgressTracking.
    """

    @staticmethod
    def get_progress_overview(db: Session, user_id: int) -> ProgressOverviewResponse:
        entries = (
            db.query(ProgressTracking)
            .filter(ProgressTracking.user_id == user_id)
            .order_by(ProgressTracking.created_at.desc(), ProgressTracking.id.desc())
            .all()
        )

        today = date.today()
        week_start = today - timedelta(days=6)

        completed_skills = sum(1 for e in entries if e.status == "Completed")
        in_progress_skills = sum(1 for e in entries if e.status == "In Progress")
        planned_skills = sum(1 for e in entries if e.status == "Planned")
        total_skills = len(entries)

        total_hours = round(sum(float(e.hours_spent or 0.0) for e in entries), 1)
        weekly_hours = round(
            sum(
                float(e.hours_spent or 0.0)
                for e in entries
                if e.logged_date and e.logged_date >= week_start
            ),
            1,
        )

        if total_skills > 0:
            monthly_milestone_pct = round(
                ((completed_skills + 0.5 * in_progress_skills) / total_skills) * 100, 1
            )
        else:
            monthly_milestone_pct = 0.0

        # Build 7-day rolling daily velocity
        daily_hours: Dict[date, float] = {}
        daily_completed: Dict[date, int] = {}
        for offset in range(6, -1, -1):
            d = today - timedelta(days=offset)
            daily_hours[d] = 0.0
            daily_completed[d] = 0

        for e in entries:
            d = e.logged_date or (e.created_at.date() if e.created_at else today)
            if d in daily_hours:
                daily_hours[d] += float(e.hours_spent or 0.0)
                if e.status == "Completed":
                    daily_completed[d] += 1

        velocity: List[DailyVelocityPoint] = []
        for offset in range(6, -1, -1):
            d = today - timedelta(days=offset)
            velocity.append(
                DailyVelocityPoint(
                    day=d.strftime("%a"),
                    date=d.isoformat(),
                    hours=round(daily_hours[d], 1),
                    skills_learned=daily_completed[d],
                )
            )

        # Build 6-week historical trend for dashboard AreaChart
        weekly_chart: List[WeeklyVelocityPoint] = []
        for w_idx in range(5, -1, -1):
            w_end = today - timedelta(days=w_idx * 7)
            w_start = w_end - timedelta(days=6)
            label = f"Week {6 - w_idx}"

            # Cumulative completed up to w_end; active in-progress in/before w_end
            cum_completed = 0
            active_in_prog = 0
            w_hours = 0.0
            for e in entries:
                d = e.logged_date or (e.created_at.date() if e.created_at else today)
                if d <= w_end:
                    if e.status == "Completed":
                        cum_completed += 1
                    elif e.status == "In Progress":
                        active_in_prog += 1
                if w_start <= d <= w_end:
                    w_hours += float(e.hours_spent or 0.0)

            weekly_chart.append(
                WeeklyVelocityPoint(
                    week=label,
                    completed=cum_completed,
                    in_progress=active_in_prog,
                    hours=round(w_hours, 1),
                )
            )

        return ProgressOverviewResponse(
            student_id=user_id,
            weekly_hours=weekly_hours,
            total_hours=total_hours,
            total_skills=total_skills,
            completed_skills=completed_skills,
            in_progress_skills=in_progress_skills,
            planned_skills=planned_skills,
            monthly_milestone_pct=monthly_milestone_pct,
            velocity=velocity,
            weekly_chart=weekly_chart,
            items=[ProgressItemResponse.model_validate(e) for e in entries],
        )

    @staticmethod
    def add_progress_entry(
        db: Session, user_id: int, payload: ProgressCreateRequest
    ) -> ProgressItemResponse:
        clean_name = payload.skill_name.strip()
        if not clean_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Skill name cannot be empty.",
            )

        entry = ProgressTracking(
            user_id=user_id,
            skill_name=clean_name,
            category=payload.category.strip(),
            status=payload.status,
            hours_spent=round(float(payload.hours_spent), 2),
            logged_date=payload.logged_date or date.today(),
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        logger.info(f"Added progress entry '{entry.skill_name}' for user {user_id}.")
        return ProgressItemResponse.model_validate(entry)

    @staticmethod
    def update_progress_entry(
        db: Session, user_id: int, entry_id: int, payload: ProgressUpdateRequest
    ) -> ProgressItemResponse:
        entry = (
            db.query(ProgressTracking)
            .filter(
                ProgressTracking.id == entry_id,
                ProgressTracking.user_id == user_id,
            )
            .first()
        )
        if not entry:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Progress item with ID {entry_id} not found.",
            )

        if payload.status is not None:
            entry.status = payload.status
        if payload.hours_spent is not None:
            entry.hours_spent = round(float(payload.hours_spent), 2)
        if payload.category is not None:
            entry.category = payload.category.strip()

        db.commit()
        db.refresh(entry)
        return ProgressItemResponse.model_validate(entry)

    @staticmethod
    def delete_progress_entry(db: Session, user_id: int, entry_id: int) -> Dict[str, str]:
        entry = (
            db.query(ProgressTracking)
            .filter(
                ProgressTracking.id == entry_id,
                ProgressTracking.user_id == user_id,
            )
            .first()
        )
        if not entry:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Progress item with ID {entry_id} not found.",
            )

        name = entry.skill_name
        db.delete(entry)
        db.commit()
        return {"message": f"Tracked skill '{name}' removed."}


progress_service = ProgressService()
