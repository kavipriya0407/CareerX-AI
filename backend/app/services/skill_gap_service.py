import re
import logging
from typing import List, Dict, Any, Tuple, Optional, Set
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.career import JobRole, JobRoleSkill, SkillGap
from app.models.skill import Skill
from app.models.resume import Resume
from app.schemas.skill_gap import CareerSkillGapItem, SkillGapOverviewResponse

logger = logging.getLogger("careerx.skill_gap")

# 7 Standard Career Profiles with comprehensive industry skill requirements
CAREER_ROLES_DATA = [
    {
        "title": "Python Developer",
        "slug": "python-developer",
        "description": "Build high-performance backend microservices, REST APIs, and automated data workflows using Python.",
        "demand_level": "Very High",
        "required_skills": [
            "Python", "FastAPI", "SQL", "PostgreSQL", "Git", "Docker",
            "REST APIs", "Redis", "Celery", "Unit Testing", "Object-Oriented Programming", "Linux"
        ]
    },
    {
        "title": "Java Developer",
        "slug": "java-developer",
        "description": "Architect enterprise-scale backend applications, cloud microservices, and distributed systems using Java.",
        "demand_level": "High",
        "required_skills": [
            "Java", "Spring Boot", "SQL", "PostgreSQL", "Hibernate", "REST APIs",
            "Microservices", "Git", "Docker", "Maven", "Unit Testing", "Kafka"
        ]
    },
    {
        "title": "Data Analyst",
        "slug": "data-analyst",
        "description": "Cleanse, transform, analyze, and visualize complex datasets to deliver actionable business intelligence.",
        "demand_level": "High",
        "required_skills": [
            "SQL", "Python", "Pandas", "NumPy", "Data Cleaning", "Data Visualization",
            "Tableau", "PowerBI", "Excel", "Statistics", "Exploratory Data Analysis"
        ]
    },
    {
        "title": "Data Scientist",
        "slug": "data-scientist",
        "description": "Build predictive models, statistical frameworks, and data pipelines to solve intricate analytical problems.",
        "demand_level": "Very High",
        "required_skills": [
            "Python", "SQL", "Pandas", "NumPy", "Scikit-Learn", "Machine Learning",
            "Statistics", "Data Visualization", "Deep Learning", "Exploratory Data Analysis", "Git"
        ]
    },
    {
        "title": "Machine Learning Engineer",
        "slug": "machine-learning-engineer",
        "description": "Train, evaluate, optimize, and deploy robust production machine learning models and MLOps architectures.",
        "demand_level": "Very High",
        "required_skills": [
            "Python", "PyTorch", "TensorFlow", "Scikit-Learn", "Machine Learning",
            "MLOps", "Docker", "FastAPI", "Model Evaluation", "SQL", "Git", "Data Pipelines"
        ]
    },
    {
        "title": "Full Stack Developer",
        "slug": "full-stack-developer",
        "description": "Design and engineer scalable full-stack web applications spanning interactive UIs and backend APIs.",
        "demand_level": "Very High",
        "required_skills": [
            "JavaScript", "TypeScript", "React.js", "Node.js", "HTML5", "CSS3",
            "Tailwind CSS", "FastAPI", "PostgreSQL", "REST APIs", "Git", "Docker"
        ]
    },
    {
        "title": "AI Engineer",
        "slug": "ai-engineer",
        "description": "Develop and deploy generative AI applications, LLM orchestration pipelines, RAG systems, and AI agents.",
        "demand_level": "Explosive",
        "required_skills": [
            "Python", "LLM APIs", "Prompt Engineering", "RAG Architecture", "Vector DBs",
            "LangChain", "FastAPI", "Docker", "PyTorch", "Embeddings", "Git"
        ]
    }
]

# Canonical skill normalizations and synonyms
SKILL_ALIASES: Dict[str, str] = {
    "react": "react.js",
    "reactjs": "react.js",
    "node": "node.js",
    "nodejs": "node.js",
    "tailwind": "tailwind css",
    "tailwindcss": "tailwind css",
    "postgres": "postgresql",
    "psql": "postgresql",
    "fast api": "fastapi",
    "spring": "spring boot",
    "springboot": "spring boot",
    "scikit learn": "scikit-learn",
    "sklearn": "scikit-learn",
    "pytorch": "pytorch",
    "tensorflow": "tensorflow",
    "llm": "llm apis",
    "llms": "llm apis",
    "large language models": "llm apis",
    "rag": "rag architecture",
    "retrieval augmented generation": "rag architecture",
    "vector db": "vector dbs",
    "vector database": "vector dbs",
    "vector databases": "vector dbs",
    "rest": "rest apis",
    "rest api": "rest apis",
    "restful apis": "rest apis",
    "eda": "exploratory data analysis",
    "ml": "machine learning",
    "oop": "object-oriented programming",
    "html": "html5",
    "css": "css3",
    "js": "javascript",
    "ts": "typescript",
    "power bi": "powerbi",
    "ms excel": "excel"
}

# Related skill clusters for partial match detection
RELATED_SKILLS_MAP: Dict[str, List[str]] = {
    "typescript": ["javascript"],
    "react.js": ["javascript", "html5", "css3"],
    "node.js": ["javascript"],
    "tailwind css": ["css3", "html5"],
    "fastapi": ["python", "rest apis"],
    "django": ["python", "rest apis"],
    "flask": ["python", "rest apis"],
    "spring boot": ["java", "rest apis"],
    "hibernate": ["java", "sql"],
    "scikit-learn": ["python", "machine learning"],
    "pytorch": ["python", "machine learning", "deep learning"],
    "tensorflow": ["python", "machine learning", "deep learning"],
    "rag architecture": ["llm apis", "python"],
    "langchain": ["llm apis", "python"],
    "vector dbs": ["sql", "databases"],
    "pandas": ["python", "data cleaning"],
    "numpy": ["python", "statistics"],
    "tableau": ["powerbi", "data visualization"],
    "powerbi": ["tableau", "data visualization"]
}

class SkillGapService:
    """
    Core engine for comparing student skills against 7 standard industry career profiles,
    calculating match percentages, identifying gaps, and ranking careers.
    """

    def normalize_skill(self, skill_name: str) -> str:
        """Sanitize and map skill string to canonical lowercased representation."""
        if not skill_name:
            return ""
        cleaned = re.sub(r"[^\w\s\.-]", "", skill_name).strip().lower()
        cleaned = re.sub(r"\s+", " ", cleaned)
        return SKILL_ALIASES.get(cleaned, cleaned)

    def ensure_job_roles_seeded(self, db: Session) -> List[JobRole]:
        """
        Verify that all 7 career roles and their skill requirements exist in the database.
        Seeds missing records safely.
        """
        existing_roles = {r.slug: r for r in db.query(JobRole).all()}
        seeded_roles: List[JobRole] = []

        for role_data in CAREER_ROLES_DATA:
            slug = role_data["slug"]
            if slug not in existing_roles:
                try:
                    new_role = JobRole(
                        title=role_data["title"],
                        slug=slug,
                        description=role_data["description"],
                        demand_level=role_data["demand_level"]
                    )
                    db.add(new_role)
                    db.commit()
                    db.refresh(new_role)

                    # Seed required skills
                    for skill_name in role_data["required_skills"]:
                        role_skill = JobRoleSkill(
                            job_role_id=new_role.id,
                            skill_name=skill_name,
                            is_required=True
                        )
                        db.add(role_skill)
                    db.commit()
                    seeded_roles.append(new_role)
                except IntegrityError:
                    db.rollback()
                    existing = db.query(JobRole).filter(JobRole.slug == slug).first()
                    if existing:
                        seeded_roles.append(existing)
            else:
                role = existing_roles[slug]
                # Check if skills need to be populated
                existing_skill_names = {s.skill_name.lower() for s in role.skills}
                for skill_name in role_data["required_skills"]:
                    if skill_name.lower() not in existing_skill_names:
                        db.add(JobRoleSkill(
                            job_role_id=role.id,
                            skill_name=skill_name,
                            is_required=True
                        ))
                db.commit()
                seeded_roles.append(role)

        return db.query(JobRole).all()

    def get_candidate_skills(self, db: Session, user_id: int) -> Set[str]:
        """
        Retrieve unified set of candidate skills from both the candidate's skills table
        and their latest parsed/analyzed resume.
        """
        candidate_skills: Set[str] = set()

        # 1. From skills table
        db_skills = db.query(Skill).filter(Skill.user_id == user_id).all()
        for s in db_skills:
            if s.name:
                candidate_skills.add(s.name.strip())

        # 2. From latest resume structured analysis
        latest_resume = (
            db.query(Resume)
            .filter(Resume.user_id == user_id)
            .order_by(Resume.created_at.desc())
            .first()
        )
        if latest_resume and latest_resume.structured_analysis:
            analysis = latest_resume.structured_analysis
            tech = analysis.get("technical_skills", [])
            soft = analysis.get("soft_skills", [])
            for item in tech + soft:
                if isinstance(item, str) and item.strip():
                    candidate_skills.add(item.strip())

        return candidate_skills

    def evaluate_role_gap(
        self,
        candidate_skills: Set[str],
        role_skills: List[str]
    ) -> Tuple[List[str], List[str], List[str], List[str], float, str]:
        """
        Compare candidate skills against a career role's required skills.
        Returns:
            - existing_skills: matched required skills
            - missing_skills: required skills candidate lacks
            - partially_matched_skills: skills related to candidate's background
            - recommended_skills: top prioritized skills to learn
            - match_percentage: 0.0 - 100.0%
            - compatibility_level: qualitative label
        """
        normalized_candidate = {self.normalize_skill(s): s for s in candidate_skills}

        existing_skills: List[str] = []
        missing_skills: List[str] = []
        partially_matched_skills: List[str] = []

        total_weight = float(len(role_skills))
        matched_score = 0.0

        for req in role_skills:
            req_norm = self.normalize_skill(req)

            # Check direct match
            if req_norm in normalized_candidate:
                existing_skills.append(req)
                matched_score += 1.0
            else:
                # Check related / partial match
                related_cluster = RELATED_SKILLS_MAP.get(req_norm, [])
                has_partial = any(rel in normalized_candidate for rel in related_cluster)

                if has_partial:
                    partially_matched_skills.append(req)
                    missing_skills.append(req)
                    matched_score += 0.45  # partial credit for foundation
                else:
                    missing_skills.append(req)

        if total_weight > 0:
            match_percentage = min(100.0, round((matched_score / total_weight) * 100, 1))
        else:
            match_percentage = 0.0

        # Qualitative Compatibility Level
        if match_percentage >= 80.0:
            compatibility = "Job Ready"
        elif match_percentage >= 65.0:
            compatibility = "Competitive"
        elif match_percentage >= 45.0:
            compatibility = "Developing"
        else:
            compatibility = "High Growth Potential"

        # Prioritize top 4 missing skills as recommendations
        recommended_skills = missing_skills[:4]

        return (
            existing_skills,
            missing_skills,
            partially_matched_skills,
            recommended_skills,
            match_percentage,
            compatibility
        )

    def analyze_and_persist_all_gaps(
        self,
        db: Session,
        user_id: int
    ) -> SkillGapOverviewResponse:
        """
        Execute skill gap analysis across all 7 careers for a student, persist results
        into the SkillGap table, and return a ranked overview.
        """
        job_roles = self.ensure_job_roles_seeded(db)
        candidate_skills = self.get_candidate_skills(db, user_id)

        ranked_items: List[CareerSkillGapItem] = []

        for role in job_roles:
            role_skills = [s.skill_name for s in role.skills]
            if not role_skills:
                # Fallback to predefined data if relations not loaded
                role_info = next((r for r in CAREER_ROLES_DATA if r["slug"] == role.slug), None)
                role_skills = role_info["required_skills"] if role_info else []

            (
                existing,
                missing,
                partial,
                recommended,
                match_pct,
                compat
            ) = self.evaluate_role_gap(candidate_skills, role_skills)

            # Update or create SkillGap record in database
            skill_gap_rec = (
                db.query(SkillGap)
                .filter(SkillGap.user_id == user_id, SkillGap.job_role_id == role.id)
                .first()
            )

            if skill_gap_rec:
                skill_gap_rec.match_percentage = match_pct
                skill_gap_rec.existing_skills = existing
                skill_gap_rec.missing_skills = missing
            else:
                skill_gap_rec = SkillGap(
                    user_id=user_id,
                    job_role_id=role.id,
                    match_percentage=match_pct,
                    existing_skills=existing,
                    missing_skills=missing
                )
                db.add(skill_gap_rec)

            ranked_items.append(
                CareerSkillGapItem(
                    role_id=role.id,
                    role_title=role.title,
                    role_slug=role.slug,
                    description=role.description or "",
                    demand_level=role.demand_level or "High",
                    match_percentage=match_pct,
                    compatibility_level=compat,
                    total_required_skills=len(role_skills),
                    matched_skills_count=len(existing),
                    existing_skills=existing,
                    missing_skills=missing,
                    partially_matched_skills=partial,
                    recommended_skills=recommended
                )
            )

        db.commit()

        # Sort descending by match_percentage
        ranked_items.sort(key=lambda item: item.match_percentage, reverse=True)

        top_match = ranked_items[0].role_title if ranked_items else None
        highest_pct = ranked_items[0].match_percentage if ranked_items else 0.0

        return SkillGapOverviewResponse(
            student_id=user_id,
            total_student_skills=len(candidate_skills),
            top_career_match=top_match,
            highest_match_percentage=highest_pct,
            ranked_careers=ranked_items
        )

skill_gap_service = SkillGapService()
