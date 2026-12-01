import logging
from typing import List, Dict, Any, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.career import JobRole, Recommendation
from app.models.resume import Resume
from app.schemas.recommendation import (
    CareerRecommendationItem,
    CareerRecommendationsResponse,
    CourseRecommendationItem,
    CourseRecommendationsResponse,
    CourseStatusUpdateResponse,
)
from app.services.skill_gap_service import skill_gap_service

logger = logging.getLogger("careerx.recommendations")

# Verified, genuine courses and official documentation mapped to skill-gap competencies
VERIFIED_COURSE_CATALOG: List[Dict[str, Any]] = [
    {
        "title": "FastAPI Official Documentation & Production Tutorial",
        "provider": "FastAPI / Tiangolo",
        "url": "https://fastapi.tiangolo.com/tutorial/",
        "category": "Backend",
        "course_type": "Official Docs & Tutorial",
        "duration": "15 hours",
        "level": "Intermediate",
        "description": "Official step-by-step guide to building production REST APIs with FastAPI, Pydantic v2, and dependency injection.",
        "skills": ["FastAPI", "Python", "REST APIs", "Pydantic"],
        "target_roles": ["python-developer", "full-stack-developer", "machine-learning-engineer", "ai-engineer"],
    },
    {
        "title": "PostgreSQL Tutorial & Query Optimization",
        "provider": "PostgreSQL Tutorial",
        "url": "https://www.postgresqltutorial.com/",
        "category": "Database",
        "course_type": "Interactive Guide",
        "duration": "12 hours",
        "level": "Beginner to Intermediate",
        "description": "Master relational schema design, joins, indexing, constraints, and SQL query optimization in PostgreSQL.",
        "skills": ["PostgreSQL", "SQL"],
        "target_roles": ["python-developer", "java-developer", "full-stack-developer", "data-analyst", "data-scientist"],
    },
    {
        "title": "Docker Curriculum: A Hands-On Guide",
        "provider": "Docker Curriculum",
        "url": "https://docker-curriculum.com/",
        "category": "DevOps",
        "course_type": "Hands-On Tutorial",
        "duration": "8 hours",
        "level": "Beginner",
        "description": "Practical introduction to containerizing applications, writing Dockerfiles, and orchestrating services with Docker Compose.",
        "skills": ["Docker", "Linux", "MLOps"],
        "target_roles": ["python-developer", "java-developer", "full-stack-developer", "machine-learning-engineer", "ai-engineer"],
    },
    {
        "title": "Redis University: Introduction to Redis Data Structures",
        "provider": "Redis University",
        "url": "https://redis.io/learn/",
        "category": "Backend",
        "course_type": "Interactive Course",
        "duration": "10 hours",
        "level": "Intermediate",
        "description": "Learn in-memory caching, pub/sub messaging, rate limiting, and high-throughput backend patterns using Redis.",
        "skills": ["Redis"],
        "target_roles": ["python-developer"],
    },
    {
        "title": "Celery Distributed Task Queue Documentation & Guide",
        "provider": "Celery Project",
        "url": "https://docs.celeryq.dev/en/stable/getting-started/first-steps-with-celery.html",
        "category": "Backend",
        "course_type": "Official Guide",
        "duration": "6 hours",
        "level": "Intermediate",
        "description": "Build asynchronous background workers, scheduled jobs, and distributed task pipelines in Python.",
        "skills": ["Celery", "Python", "Redis"],
        "target_roles": ["python-developer"],
    },
    {
        "title": "pytest Official Documentation & Testing Patterns",
        "provider": "pytest.org",
        "url": "https://docs.pytest.org/en/stable/getting-started.html",
        "category": "Backend",
        "course_type": "Official Guide",
        "duration": "6 hours",
        "level": "Beginner to Intermediate",
        "description": "Write reliable automated unit tests, fixtures, and mocks to verify backend APIs and services.",
        "skills": ["Unit Testing", "Python"],
        "target_roles": ["python-developer", "java-developer"],
    },
    {
        "title": "CS50's Introduction to Computer Science",
        "provider": "Harvard University / edX",
        "url": "https://cs50.harvard.edu/x/",
        "category": "Computer Science",
        "course_type": "University Course",
        "duration": "12 weeks",
        "level": "Beginner to Intermediate",
        "description": "Rigorous foundation in algorithms, data structures, memory, SQL, Python, and web engineering.",
        "skills": ["Python", "SQL", "Object-Oriented Programming", "HTML5", "CSS3", "JavaScript"],
        "target_roles": ["python-developer", "full-stack-developer", "data-analyst", "data-scientist"],
    },
    {
        "title": "Pro Git Book & Version Control Workflows",
        "provider": "Git Official",
        "url": "https://git-scm.com/book/en/v2",
        "category": "DevOps",
        "course_type": "Official Book",
        "duration": "8 hours",
        "level": "Beginner",
        "description": "Comprehensive guide to branching, rebasing, pull requests, and collaborative Git engineering workflows.",
        "skills": ["Git"],
        "target_roles": ["python-developer", "java-developer", "full-stack-developer", "data-scientist", "machine-learning-engineer", "ai-engineer"],
    },
    {
        "title": "Spring Boot Official Guides: Building REST Services",
        "provider": "Spring / VMware",
        "url": "https://spring.io/guides",
        "category": "Backend",
        "course_type": "Official Guides",
        "duration": "16 hours",
        "level": "Intermediate",
        "description": "Hands-on official Spring guides covering Spring Boot, JPA/Hibernate, microservices, and Apache Kafka.",
        "skills": ["Java", "Spring Boot", "Hibernate", "REST APIs", "Microservices", "Maven", "Kafka"],
        "target_roles": ["java-developer"],
    },
    {
        "title": "React Official Documentation: Learn React",
        "provider": "Meta / React.dev",
        "url": "https://react.dev/learn",
        "category": "Frontend",
        "course_type": "Official Documentation",
        "duration": "14 hours",
        "level": "Beginner to Intermediate",
        "description": "Modern React documentation covering components, hooks, state architecture, and interactive UI design.",
        "skills": ["React.js", "JavaScript", "HTML5", "CSS3"],
        "target_roles": ["full-stack-developer"],
    },
    {
        "title": "TypeScript Handbook & Node.js Fundamentals",
        "provider": "Microsoft TypeScript",
        "url": "https://www.typescriptlang.org/docs/handbook/intro.html",
        "category": "Frontend",
        "course_type": "Official Handbook",
        "duration": "10 hours",
        "level": "Intermediate",
        "description": "Add static type safety to modern JavaScript, React frontends, and Node.js backend services.",
        "skills": ["TypeScript", "JavaScript", "Node.js", "Tailwind CSS"],
        "target_roles": ["full-stack-developer"],
    },
    {
        "title": "Full Stack Open: Modern Web Development",
        "provider": "University of Helsinki",
        "url": "https://fullstackopen.com/en/",
        "category": "Frontend",
        "course_type": "University Course",
        "duration": "8 weeks",
        "level": "Intermediate",
        "description": "Deep dive into single-page applications with React, Node.js, REST APIs, TypeScript, and containerized deployment.",
        "skills": ["React.js", "Node.js", "TypeScript", "JavaScript", "REST APIs", "Docker", "Git"],
        "target_roles": ["full-stack-developer"],
    },
    {
        "title": "Kaggle Learn: Pandas, Data Cleaning & Visualization",
        "provider": "Kaggle",
        "url": "https://www.kaggle.com/learn",
        "category": "Data & Analytics",
        "course_type": "Interactive Micro-Courses",
        "duration": "14 hours",
        "level": "Beginner to Intermediate",
        "description": "Hands-on notebooks for Python, Pandas, NumPy, data cleaning, exploratory data analysis, and visualization.",
        "skills": ["Pandas", "NumPy", "Data Cleaning", "Data Visualization", "Exploratory Data Analysis", "SQL", "Python"],
        "target_roles": ["data-analyst", "data-scientist"],
    },
    {
        "title": "Microsoft Learn: Power BI Data Analyst Path",
        "provider": "Microsoft Learn",
        "url": "https://learn.microsoft.com/en-us/training/powerplatform/power-bi",
        "category": "Data & Analytics",
        "course_type": "Official Learning Path",
        "duration": "16 hours",
        "level": "Beginner to Intermediate",
        "description": "Create interactive executive dashboards, DAX models, and automated BI reports with Power BI and Excel.",
        "skills": ["PowerBI", "Data Visualization", "Excel", "Statistics"],
        "target_roles": ["data-analyst"],
    },
    {
        "title": "Tableau Free Training & Visual Analytics",
        "provider": "Salesforce / Tableau",
        "url": "https://www.tableau.com/learn/training",
        "category": "Data & Analytics",
        "course_type": "Official Training",
        "duration": "10 hours",
        "level": "Beginner",
        "description": "Design compelling interactive charts, calculated fields, and business intelligence stories in Tableau.",
        "skills": ["Tableau", "Data Visualization", "Exploratory Data Analysis"],
        "target_roles": ["data-analyst"],
    },
    {
        "title": "Scikit-Learn Official Tutorials & Machine Learning Guide",
        "provider": "Scikit-Learn",
        "url": "https://scikit-learn.org/stable/tutorial/index.html",
        "category": "Machine Learning",
        "course_type": "Official Guide",
        "duration": "14 hours",
        "level": "Intermediate",
        "description": "End-to-end supervised and unsupervised machine learning, feature pipelines, cross-validation, and model evaluation.",
        "skills": ["Scikit-Learn", "Machine Learning", "Model Evaluation", "Statistics", "Python", "NumPy", "Pandas"],
        "target_roles": ["data-scientist", "machine-learning-engineer"],
    },
    {
        "title": "Deep Learning Specialization",
        "provider": "DeepLearning.AI / Coursera",
        "url": "https://www.coursera.org/specializations/deep-learning",
        "category": "Machine Learning",
        "course_type": "Specialization",
        "duration": "3 months",
        "level": "Intermediate",
        "description": "Master neural networks, backpropagation, hyperparameter tuning, CNNs, and sequence models.",
        "skills": ["Deep Learning", "Machine Learning", "TensorFlow", "Model Evaluation"],
        "target_roles": ["data-scientist", "machine-learning-engineer"],
    },
    {
        "title": "Learn the Basics — PyTorch Official Tutorials",
        "provider": "PyTorch Foundation",
        "url": "https://pytorch.org/tutorials/beginner/basics/intro.html",
        "category": "Machine Learning",
        "course_type": "Official Tutorials",
        "duration": "12 hours",
        "level": "Intermediate",
        "description": "Build tensors, autograd training loops, neural architectures, and production inference models in PyTorch.",
        "skills": ["PyTorch", "Deep Learning", "Machine Learning", "Model Evaluation", "Data Pipelines"],
        "target_roles": ["machine-learning-engineer", "ai-engineer", "data-scientist"],
    },
    {
        "title": "Made With ML: MLOps & Production ML Systems",
        "provider": "Made With ML",
        "url": "https://madewithml.com/",
        "category": "Machine Learning",
        "course_type": "Open Course",
        "duration": "20 hours",
        "level": "Intermediate to Advanced",
        "description": "Design, test, evaluate, containerize, and serve reproducible production machine learning pipelines.",
        "skills": ["MLOps", "Model Evaluation", "Data Pipelines", "Docker", "FastAPI", "Python"],
        "target_roles": ["machine-learning-engineer"],
    },
    {
        "title": "Hugging Face LLM Course",
        "provider": "Hugging Face",
        "url": "https://huggingface.co/learn/llm-course",
        "category": "AI Engineering",
        "course_type": "Open Course",
        "duration": "18 hours",
        "level": "Intermediate",
        "description": "Learn transformer architectures, embeddings, fine-tuning, and deploying LLM applications.",
        "skills": ["LLM APIs", "Embeddings", "PyTorch", "Prompt Engineering", "Python"],
        "target_roles": ["ai-engineer", "machine-learning-engineer"],
    },
    {
        "title": "LangChain Official Tutorials: RAG, Agents & Vector DBs",
        "provider": "LangChain",
        "url": "https://python.langchain.com/docs/tutorials/",
        "category": "AI Engineering",
        "course_type": "Official Tutorials",
        "duration": "12 hours",
        "level": "Intermediate",
        "description": "Build Retrieval-Augmented Generation (RAG) pipelines, vector store indexes, and tool-using LLM agents.",
        "skills": ["LangChain", "RAG Architecture", "Vector DBs", "LLM APIs", "Embeddings", "Prompt Engineering"],
        "target_roles": ["ai-engineer"],
    },
    {
        "title": "Linux Journey: Command Line & System Administration",
        "provider": "Linux Journey",
        "url": "https://linuxjourney.com/",
        "category": "DevOps",
        "course_type": "Interactive Guide",
        "duration": "8 hours",
        "level": "Beginner",
        "description": "Essential Linux shell, process management, networking, and permissions for backend and cloud deployment.",
        "skills": ["Linux"],
        "target_roles": ["python-developer"],
    },
]


class RecommendationService:
    """
    Database-backed service for personalized career recommendations and
    verified skill-gap-driven course recommendations.
    """

    @staticmethod
    def _derive_role_tag(rank_index: int, match_pct: float, demand_level: str) -> str:
        if rank_index == 0 and match_pct > 0:
            return "Top Fit"
        if match_pct >= 80.0:
            return "Job Ready"
        if demand_level == "Explosive":
            return "Trending"
        if match_pct >= 65.0:
            return "High Growth"
        if match_pct >= 45.0:
            return "Balanced"
        return "Alternative Track"

    @staticmethod
    def _build_learning_path(
        role_title: str,
        total_student_skills: int,
        recommended_skills: List[str],
        partial_skills: List[str],
        match_pct: float,
    ) -> str:
        if total_student_skills == 0:
            focus = ", ".join(recommended_skills[:3]) if recommended_skills else "core fundamentals"
            return (
                f"Upload your PDF resume or add skills to your profile to unlock personalized scoring. "
                f"To start toward {role_title}, focus first on {focus}."
            )

        if not recommended_skills:
            return (
                f"You cover all core required skills for {role_title} ({match_pct}% match). "
                f"Focus on portfolio projects and mock interviews to solidify readiness."
            )

        top_targets = ", ".join(recommended_skills[:3])
        if partial_skills:
            bridge = ", ".join(partial_skills[:2])
            return (
                f"Leverage your related foundation in {bridge} to quickly master {top_targets} "
                f"and raise your {role_title} compatibility."
            )
        return (
            f"Prioritize hands-on mastery of {top_targets} through targeted projects "
            f"to boost your {role_title} profile match."
        )

    def get_career_recommendations(
        self,
        db: Session,
        user_id: int,
    ) -> CareerRecommendationsResponse:
        """
        Generate personalized, DB-persisted career recommendations ranked by
        the student's live skill gap alignment across all 7 career tracks.
        """
        overview = skill_gap_service.analyze_and_persist_all_gaps(db, user_id)

        has_resume = db.query(Resume).filter(Resume.user_id == user_id).first() is not None
        roles_by_slug = {r.slug: r for r in db.query(JobRole).all()}

        recommendations: List[CareerRecommendationItem] = []

        for idx, item in enumerate(overview.ranked_careers):
            role_obj = roles_by_slug.get(item.role_slug)
            required_skills = (
                [s.skill_name for s in role_obj.skills]
                if role_obj and role_obj.skills
                else (item.existing_skills + item.missing_skills)
            )

            tag = self._derive_role_tag(idx, item.match_percentage, item.demand_level)
            learning_path = self._build_learning_path(
                role_title=item.role_title,
                total_student_skills=overview.total_student_skills,
                recommended_skills=item.recommended_skills,
                partial_skills=item.partially_matched_skills,
                match_pct=item.match_percentage,
            )

            total_req = max(item.total_required_skills, len(required_skills), 1)
            gain_count = len(item.recommended_skills)
            projected_match = min(
                100.0,
                round(((item.matched_skills_count + gain_count) / total_req) * 100, 1),
            )

            recommendations.append(
                CareerRecommendationItem(
                    role_id=item.role_id,
                    role_title=item.role_title,
                    role_slug=item.role_slug,
                    description=item.description,
                    demand_level=item.demand_level,
                    match_percentage=item.match_percentage,
                    compatibility_level=item.compatibility_level,
                    tag=tag,
                    total_required_skills=item.total_required_skills,
                    matched_skills_count=item.matched_skills_count,
                    skills_required=required_skills,
                    skills_matched=item.existing_skills,
                    skills_missing=item.missing_skills,
                    partially_matched_skills=item.partially_matched_skills,
                    recommended_skills=item.recommended_skills,
                    learning_path=learning_path,
                    projected_match_percentage=max(projected_match, item.match_percentage),
                )
            )

        return CareerRecommendationsResponse(
            student_id=user_id,
            total_student_skills=overview.total_student_skills,
            has_resume=has_resume,
            top_career_match=overview.top_career_match,
            highest_match_percentage=overview.highest_match_percentage,
            recommendations=recommendations,
        )

    def get_course_recommendations(
        self,
        db: Session,
        user_id: int,
        role_slug: Optional[str] = None,
        category: Optional[str] = None,
        status_filter: Optional[str] = None,
    ) -> CourseRecommendationsResponse:
        """
        Compute personalized course recommendations from the student's skill gaps,
        sync them to the `recommendations` database table preserving user progress
        statuses, and return ranked results.
        """
        overview = skill_gap_service.analyze_and_persist_all_gaps(db, user_id)

        selected_role = None
        if role_slug:
            selected_role = next(
                (r for r in overview.ranked_careers if r.role_slug == role_slug),
                None,
            )
            if not selected_role:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Career role '{role_slug}' not found.",
                )

        # Collect missing skills weighted by career priority
        missing_skill_weights: Dict[str, float] = {}
        missing_display_names: Dict[str, str] = {}

        if selected_role:
            target_careers = [selected_role]
        else:
            # Focus primarily on top 3 ranked careers, plus any remaining roles with lower weight
            target_careers = overview.ranked_careers

        for rank_idx, career in enumerate(target_careers):
            role_weight = 3.0 if selected_role else max(0.5, 2.5 - (rank_idx * 0.4))
            for skill_idx, skill_name in enumerate(career.missing_skills):
                norm = skill_gap_service.normalize_skill(skill_name)
                if not norm:
                    continue
                priority_bonus = 1.35 if skill_idx < 4 else 1.0
                score = role_weight * priority_bonus
                if norm not in missing_skill_weights or score > missing_skill_weights[norm]:
                    missing_skill_weights[norm] = score
                    missing_display_names[norm] = skill_name

        top_role_slugs = (
            {selected_role.role_slug}
            if selected_role
            else {r.role_slug for r in overview.ranked_careers[:3]}
        )

        # Fetch existing persisted Recommendation rows for this user
        existing_records = (
            db.query(Recommendation)
            .filter(Recommendation.user_id == user_id)
            .all()
        )
        records_by_url = {rec.url: rec for rec in existing_records}

        scored_entries: List[Dict[str, Any]] = []
        for entry in VERIFIED_COURSE_CATALOG:
            entry_norm_skills = {
                skill_gap_service.normalize_skill(s): s for s in entry["skills"]
            }

            addressed_missing: List[str] = []
            relevance = 0.0
            for norm_skill in entry_norm_skills:
                if norm_skill in missing_skill_weights:
                    addressed_missing.append(missing_display_names[norm_skill])
                    relevance += missing_skill_weights[norm_skill] * 10.0

            role_overlap = set(entry["target_roles"]) & top_role_slugs
            if role_overlap:
                relevance += 8.0 * len(role_overlap)

            # Filter strictly to relevant courses when role_slug is specified
            if selected_role:
                if not addressed_missing and selected_role.role_slug not in entry["target_roles"]:
                    continue

            # Ensure a baseline score for core foundation courses when user has no missing matches
            if relevance == 0.0 and not selected_role:
                relevance = 1.0

            scored_entries.append({
                "entry": entry,
                "addressed_missing": addressed_missing,
                "relevance": round(relevance, 1),
            })

        # Sort highest relevance first, preserving catalog stability on ties
        scored_entries.sort(key=lambda x: x["relevance"], reverse=True)

        # Sync recommended courses into the DB `recommendations` table
        created_any = False
        for item in scored_entries:
            entry = item["entry"]
            if entry["url"] not in records_by_url:
                rec = Recommendation(
                    user_id=user_id,
                    title=entry["title"],
                    provider=entry["provider"],
                    url=entry["url"],
                    category=entry["category"],
                    status="Recommended",
                )
                db.add(rec)
                records_by_url[entry["url"]] = rec
                created_any = True

        if created_any:
            db.commit()
            for rec in records_by_url.values():
                db.refresh(rec)

        all_courses: List[CourseRecommendationItem] = []
        completed_count = 0
        in_progress_count = 0

        for item in scored_entries:
            entry = item["entry"]
            rec = records_by_url[entry["url"]]
            if rec.status == "Completed":
                completed_count += 1
            elif rec.status == "In Progress":
                in_progress_count += 1

            # Apply optional category and status filters after computing counts
            if category and category.lower() != "all":
                if entry["category"].lower() != category.lower():
                    continue
            if status_filter and status_filter.lower() != "all":
                if rec.status.lower() != status_filter.lower():
                    continue

            all_courses.append(
                CourseRecommendationItem(
                    id=rec.id,
                    title=rec.title,
                    provider=rec.provider,
                    url=rec.url,
                    category=rec.category or entry["category"],
                    course_type=entry["course_type"],
                    duration=entry["duration"],
                    level=entry["level"],
                    status=rec.status,
                    description=entry["description"],
                    skills_taught=entry["skills"],
                    addresses_missing_skills=item["addressed_missing"],
                    target_roles=entry["target_roles"],
                    relevance_score=item["relevance"],
                )
            )

        return CourseRecommendationsResponse(
            student_id=user_id,
            filter_role_slug=selected_role.role_slug if selected_role else None,
            filter_role_title=selected_role.role_title if selected_role else None,
            total_courses=len(all_courses),
            completed_count=completed_count,
            in_progress_count=in_progress_count,
            courses=all_courses,
        )

    @staticmethod
    def update_course_status(
        db: Session,
        user_id: int,
        recommendation_id: int,
        new_status: str,
    ) -> CourseStatusUpdateResponse:
        """Persist student's progress status for a recommended course in the DB."""
        rec = (
            db.query(Recommendation)
            .filter(
                Recommendation.id == recommendation_id,
                Recommendation.user_id == user_id,
            )
            .first()
        )
        if not rec:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Course recommendation with ID {recommendation_id} not found.",
            )

        rec.status = new_status
        db.commit()
        db.refresh(rec)

        logger.info(
            f"Updated recommendation {rec.id} ('{rec.title}') status to '{rec.status}' for user {user_id}."
        )
        return CourseStatusUpdateResponse(
            id=rec.id,
            title=rec.title,
            status=rec.status,
            message=f"Course status updated to '{rec.status}'.",
        )


recommendation_service = RecommendationService()
