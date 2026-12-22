import json
import os
import re
import logging
from pathlib import Path
from typing import Dict, Any, Optional, List
import httpx
from dotenv import dotenv_values
from fastapi import HTTPException, status
from pydantic import ValidationError

from app.config import settings
from app.schemas.ai import ResumeAIAnalysisResponse, EducationItem
from app.schemas.interview import (
    InterviewGenerationAIResponse,
    InterviewEvaluationAIResponse,
)

logger = logging.getLogger("careerx.ai")

PLACEHOLDER_KEYS = {
    "",
    "YOUR_GEMINI_API_KEY",
    "YOUR_API_KEY",
    "YOUR_OPENAI_API_KEY",
    "your-llm-api-key-here",
}


class AIService:
    """
    Reusable AI service integrating real Large Language Model (LLM) APIs.
    Supports Google Gemini (default) and OpenAI-compatible endpoints with structured
    Pydantic schema validation, resilient JSON extraction, timeout protection,
    and rigorous error handling.
    """

    def __init__(self):
        self.provider = settings.LLM_PROVIDER.lower().strip()
        self.api_key = settings.AI_API_KEY.strip()
        self.model_name = settings.AI_MODEL_NAME.strip()
        self.base_url = settings.AI_API_BASE_URL.strip()
        self.timeout = settings.AI_REQUEST_TIMEOUT_SECONDS

    @staticmethod
    def _read_runtime_env() -> Dict[str, str]:
        """Read backend/.env dynamically so adding AI_API_KEY takes effect immediately."""
        env_path = Path(__file__).resolve().parents[2] / ".env"
        if env_path.exists():
            try:
                raw = dotenv_values(env_path)
                return {k: (v or "").strip() for k, v in raw.items() if k}
            except Exception:
                return {}
        return {}

    def resolve_api_key(self) -> str:
        """
        Resolve active API key from settings, OS environment, or backend/.env
        without logging or exposing the secret value.
        """
        # Respect explicit empty override in OS environment (e.g., isolated tests disabling LLM)
        if "AI_API_KEY" in os.environ and os.environ.get("AI_API_KEY", "").strip() == "":
            settings_key = (settings.AI_API_KEY or "").strip()
            return settings_key if settings_key and settings_key not in PLACEHOLDER_KEYS else ""

        candidates = [
            (settings.AI_API_KEY or "").strip(),
            os.environ.get("AI_API_KEY", "").strip(),
            os.environ.get("GEMINI_API_KEY", "").strip(),
            os.environ.get("GOOGLE_API_KEY", "").strip(),
            os.environ.get("OPENAI_API_KEY", "").strip(),
        ]
        # Read backend/.env dynamically if settings.AI_API_KEY is unset
        if not (settings.AI_API_KEY or "").strip():
            env_vals = self._read_runtime_env()
            candidates.extend([
                env_vals.get("AI_API_KEY", ""),
                env_vals.get("GEMINI_API_KEY", ""),
                env_vals.get("GOOGLE_API_KEY", ""),
                env_vals.get("OPENAI_API_KEY", ""),
            ])

        for candidate in candidates:
            if candidate and candidate not in PLACEHOLDER_KEYS:
                return candidate
        return ""

    def is_configured(self) -> bool:
        """Return True if a non-placeholder AI API key is configured."""
        return bool(self.resolve_api_key())

    def _get_api_key(self) -> str:
        """Fetch active API key and raise HTTP 400 with actionable instructions if missing."""
        key = self.resolve_api_key()
        if not key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="AI API key is missing. Please configure AI_API_KEY in backend/.env to enable real AI features."
            )
        return key

    def _clean_json_response(self, raw_text: str) -> Dict[str, Any]:
        """
        Extract clean JSON dictionary from model output, stripping markdown codeblocks
        and extraneous whitespace.
        """
        if not raw_text or not raw_text.strip():
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="AI model returned an empty response."
            )

        cleaned = raw_text.strip()

        # Remove markdown codeblock syntax ```json ... ``` or ``` ... ```
        if "```" in cleaned:
            match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned, re.IGNORECASE)
            if match:
                cleaned = match.group(1).strip()

        # Match outer JSON object if prose precedes or follows
        if not cleaned.startswith("{"):
            brace_start = cleaned.find("{")
            brace_end = cleaned.rfind("}")
            if brace_start != -1 and brace_end != -1 and brace_end > brace_start:
                cleaned = cleaned[brace_start : brace_end + 1]

        try:
            return json.loads(cleaned)
        except json.JSONDecodeError as exc:
            logger.error(f"Failed to parse AI response as JSON: {exc}. Raw snippet: {raw_text[:300]}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI model output could not be parsed as valid JSON: {str(exc)}"
            )

    def _call_gemini(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        """Call Google Gemini generateContent REST API with JSON response enforcement."""
        api_key = self._get_api_key()
        env_vals = self._read_runtime_env()
        model = (env_vals.get("AI_MODEL_NAME") or settings.AI_MODEL_NAME or "gemini-3.8-flash").strip()

        payload: Dict[str, Any] = {
            "contents": [
                {
                    "parts": [{"text": prompt}]
                }
            ],
            "generationConfig": {
                "temperature": 0.2,
                "responseMimeType": "application/json"
            }
        }

        if system_instruction:
            payload["systemInstruction"] = {
                "parts": [{"text": system_instruction}]
            }

        try:
            per_attempt_timeout = min(25.0, float(settings.AI_REQUEST_TIMEOUT_SECONDS or self.timeout or 25.0))
            with httpx.Client(timeout=per_attempt_timeout) as client:
                candidate_models = []
                preferred_first = "gemini-3-flash-preview" if model == "gemini-3.8-flash" else model
                for m in [
                    preferred_first,
                    "gemini-3-flash-preview",
                    "gemini-flash-latest",
                    "gemini-3.5-flash",
                    model,
                ]:
                    if m and m not in candidate_models:
                        candidate_models.append(m)

                response = None
                last_timeout = False
                for idx, candidate_model in enumerate(candidate_models):
                    url = (
                        f"https://generativelanguage.googleapis.com/v1beta/models/"
                        f"{candidate_model}:generateContent?key={api_key}"
                    )
                    try:
                        response = client.post(url, json=payload, headers={"Content-Type": "application/json"})
                        last_timeout = False
                    except httpx.TimeoutException:
                        last_timeout = True
                        if idx < len(candidate_models) - 1:
                            logger.warning(
                                f"Gemini model '{candidate_model}' timed out; retrying with '{candidate_models[idx + 1]}'."
                            )
                            continue
                        raise

                    if response.status_code in (404, 503) and idx < len(candidate_models) - 1:
                        logger.warning(
                            f"Gemini model '{candidate_model}' returned {response.status_code}; retrying with '{candidate_models[idx + 1]}'."
                        )
                        continue
                    break

                if response is None and last_timeout:
                    raise httpx.TimeoutException("All candidate Gemini models timed out.")

                if response.status_code == 429:
                    logger.warning("Gemini API rate limit reached.")
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="AI service rate limit reached. Please wait a moment and try again."
                    )
                elif response.status_code in [400, 401, 403]:
                    logger.error(f"Gemini request/auth failed ({response.status_code}).")
                    if response.status_code == 400 and "API_KEY_INVALID" not in response.text:
                        raise HTTPException(
                            status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="AI provider rejected the request payload. Please try again."
                        )
                    # Return 502 (not 401) so frontend JWT auth interceptor does not log out the student
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="AI provider authentication failed. Please verify your AI_API_KEY in backend/.env."
                    )
                elif response.status_code != 200:
                    logger.error(f"Gemini API returned status {response.status_code}.")
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail=f"AI provider returned error {response.status_code}."
                    )

                data = response.json()
                candidates = data.get("candidates", [])
                if not candidates or "content" not in candidates[0]:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="AI provider generated no candidates or blocked the response."
                    )

                parts = candidates[0]["content"].get("parts", [])
                if not parts or "text" not in parts[0]:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="AI provider returned empty response content."
                    )

                return parts[0]["text"]

        except httpx.TimeoutException:
            logger.error("Gemini API request timed out.")
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="AI request timed out. Please try again."
            )
        except httpx.RequestError as exc:
            logger.error(f"Network error connecting to Gemini API: {exc}")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to reach AI provider network endpoint."
            )

    def _call_openai(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        """Call OpenAI-compatible chat completions REST API with JSON object format."""
        api_key = self._get_api_key()
        model = settings.AI_MODEL_NAME or "gpt-4o-mini"
        base = settings.AI_API_BASE_URL.strip() or "https://api.openai.com/v1"
        url = f"{base.rstrip('/')}/chat/completions"

        messages = []
        if system_instruction:
            messages.append({"role": "system", "content": system_instruction})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": model,
            "messages": messages,
            "response_format": {"type": "json_object"},
            "temperature": 0.2
        }

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }

        try:
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(url, json=payload, headers=headers)

                if response.status_code == 429:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="AI provider rate limit reached. Please wait a moment and try again."
                    )
                elif response.status_code in [401, 403]:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="Authentication failed for OpenAI provider. Please verify your AI_API_KEY in backend/.env."
                    )
                elif response.status_code != 200:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail=f"AI provider returned error {response.status_code}: {response.text[:200]}"
                    )

                data = response.json()
                choices = data.get("choices", [])
                if not choices or "message" not in choices[0]:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="AI provider generated no completions."
                    )

                return choices[0]["message"].get("content", "")

        except httpx.TimeoutException:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="AI request timed out. Please try again."
            )
        except httpx.RequestError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to reach AI provider endpoint."
            )

    def generate_json_completion(self, prompt: str, system_instruction: Optional[str] = None) -> Dict[str, Any]:
        """Route to configured LLM provider and parse strictly into a JSON dictionary."""
        provider = settings.LLM_PROVIDER.lower().strip()
        if provider == "openai":
            raw_content = self._call_openai(prompt, system_instruction)
        else:
            raw_content = self._call_gemini(prompt, system_instruction)

        return self._clean_json_response(raw_content)

    def analyze_resume_text(self, extracted_text: str, filename: str = "Resume.pdf") -> ResumeAIAnalysisResponse:
        """
        Analyze extracted resume text using genuine LLM intelligence.
        Extracts:
        - Technical and soft skills
        - Detailed education history
        - Projects and practical technologies
        - Professional experience
        - Strengths and actionable improvement areas
        - Explainable readiness score with full metric breakdown
        """
        if not extracted_text or len(extracted_text.strip()) < 40:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="The provided resume text is too sparse for AI evaluation. Please upload a detailed resume."
            )

        system_instruction = (
            "You are an expert Senior Technical Recruiter, Career Coach, and Hiring Architect for top technology firms. "
            "Analyze candidate resumes with high rigor, precision, and objectivity. "
            "You must return ONLY a structured JSON object strictly matching the requested schema."
        )

        prompt = f"""
Analyze the following resume extracted from '{filename}'.

Extract all profile details, technical and soft skills, education history, projects, and work experience.
Evaluate the resume thoroughly and provide:
1. Candidate Name, Email, and Phone (if present in text).
2. Professional Summary or headline.
3. Complete list of Technical Skills (programming languages, frameworks, cloud, databases, tools).
4. List of Soft Skills demonstrated or relevant to engineering roles.
5. Education items (degree, institution, graduation_year, gpa).
6. Projects (title, technologies list, description, and impact/metrics).
7. Experience (role, company, duration, and bulleted responsibilities).
8. Explainable Score:
   - overall_score (float 0 to 100)
   - rating_category (one of: 'Needs Work', 'Developing', 'Competitive', 'Exceptional')
   - breakdown:
       * skills_score (float 0 to 100)
       * projects_score (float 0 to 100)
       * experience_score (float 0 to 100)
       * presentation_score (float 0 to 100)
   - rationale: Detailed text explaining why this specific score was calculated.
9. Feedback:
   - strengths: 3 to 5 specific, high-value highlights of the candidate's resume.
   - weaknesses: 2 to 4 notable gaps, missing technologies, or formatting issues.
   - actionable_suggestions: 3 to 5 prioritized, high-impact improvements to boost interview selection rate.

RESUME CONTENT:
\"\"\"
{extracted_text[:12000]}
\"\"\"

Format your output EXACTLY as this JSON object:
{{
  "candidate_name": "String or null",
  "contact_email": "String or null",
  "phone": "String or null",
  "summary": "String summary",
  "technical_skills": ["Skill 1", "Skill 2"],
  "soft_skills": ["Soft Skill 1", "Soft Skill 2"],
  "education": [
    {{
      "degree": "Degree and major",
      "institution": "University name",
      "graduation_year": "Year or null",
      "gpa": "GPA or null"
    }}
  ],
  "projects": [
    {{
      "title": "Project Name",
      "technologies": ["Tech 1", "Tech 2"],
      "description": "Project overview",
      "impact": "Measurable results or null"
    }}
  ],
  "experience": [
    {{
      "role": "Job Title",
      "company": "Company Name",
      "duration": "Time Period or null",
      "responsibilities": ["Responsibility 1", "Responsibility 2"]
    }}
  ],
  "explainable_score": {{
    "overall_score": 78.5,
    "rating_category": "Competitive",
    "breakdown": {{
      "skills_score": 80.0,
      "projects_score": 75.0,
      "experience_score": 70.0,
      "presentation_score": 85.0
    }},
    "rationale": "Clear rationale text here"
  }},
  "feedback": {{
    "strengths": ["Strength 1", "Strength 2"],
    "weaknesses": ["Weakness 1", "Weakness 2"],
    "actionable_suggestions": ["Suggestion 1", "Suggestion 2"]
  }}
}}
"""

        raw_json = self.generate_json_completion(prompt, system_instruction=system_instruction)

        try:
            validated = ResumeAIAnalysisResponse.model_validate(raw_json)
            if validated.education:
                from app.services.resume_parser import resume_parser
                deduped = resume_parser.deduplicate_education(
                    [e.model_dump() for e in validated.education]
                )
                validated.education = [EducationItem.model_validate(d) for d in deduped]
            return validated
        except ValidationError as val_err:
            logger.error(f"Pydantic validation failed on AI output: {val_err}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI output failed schema validation: {str(val_err)}"
            )

    def generate_interview_questions(
        self,
        role_track: str,
        skills: List[str],
        projects: List[Dict[str, Any]],
        resume_excerpt: str = "",
        count: int = 5,
    ) -> InterviewGenerationAIResponse:
        """
        Generate tailored Technical, Project Deep Dive, and HR/Behavioral interview
        questions using the configured LLM provider with strict Pydantic validation.
        """
        system_instruction = (
            "You are a Senior Engineering Interviewer at a leading technology company. "
            "Generate realistic, incisive interview questions tailored to the candidate's target role, "
            "verified skills, and actual resume projects. Return ONLY a JSON object matching the exact schema."
        )

        skills_str = ", ".join(skills[:20]) if skills else "General Software Engineering"
        projects_str = json.dumps(projects[:4], ensure_ascii=False) if projects else "None provided"
        excerpt = (resume_excerpt or "")[:4000]

        prompt = f"""
Generate exactly {count} mock interview questions for a candidate targeting the '{role_track}' role.

Candidate Technical Skills: {skills_str}
Candidate Projects: {projects_str}
Resume Context Excerpt:
\"\"\"
{excerpt}
\"\"\"

Requirements:
- Include a balanced mix of types:
  - "Technical" (role-specific architecture, language/framework internals, databases, debugging)
  - "Project Deep Dive" (probing trade-offs, design decisions, and scaling based on their projects/skills)
  - "HR / Behavioral" (teamwork, conflict resolution, ownership, learning agility)
- Each item must have:
  - "type": strictly one of "Technical", "Project Deep Dive", or "HR / Behavioral"
  - "role": target role or focus area (e.g. "{role_track}")
  - "question": detailed interview question
  - "context": short explanation of why this question was chosen (e.g. referencing a project or skill)

Format your output EXACTLY as:
{{
  "questions": [
    {{
      "type": "Technical",
      "role": "{role_track}",
      "question": "Question text here...",
      "context": "Based on your Python and FastAPI experience"
    }}
  ]
}}
"""
        raw_json = self.generate_json_completion(prompt, system_instruction=system_instruction)
        try:
            return InterviewGenerationAIResponse.model_validate(raw_json)
        except ValidationError as val_err:
            logger.error(f"Interview generation schema validation failed: {val_err}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI interview generation failed schema validation: {str(val_err)}",
            )

    def evaluate_interview_answer(
        self,
        question_text: str,
        question_type: str,
        role_track: str,
        student_answer: str,
        context: str = "",
    ) -> InterviewEvaluationAIResponse:
        """
        Evaluate a student's mock interview answer using the configured LLM provider
        and return structured scoring, strengths, improvements, and key points.
        """
        if not student_answer or len(student_answer.strip()) < 10:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please provide a more detailed answer (at least 10 characters) for evaluation.",
            )

        system_instruction = (
            "You are an objective Technical Hiring Panelist and Career Coach. "
            "Evaluate candidate interview responses constructively, accurately grading technical depth, "
            "clarity, trade-off awareness, and relevance. Return ONLY valid JSON matching the requested schema."
        )

        prompt = f"""
Evaluate the following candidate mock interview response.

Role Track: {role_track}
Question Type: {question_type}
Question Context: {context}
Interview Question:
\"\"\"{question_text}\"\"\"

Candidate Answer:
\"\"\"{student_answer[:4000]}\"\"\"

Provide:
- "numeric_score": float between 0.0 and 10.0 (be fair and realistic; short or superficial answers score lower)
- "rating": concise label (e.g., "Exceptional Answer", "Strong Technical Demonstration", "Solid Foundation", "Needs Deeper Detail")
- "strengths": specific constructive praise referencing what the candidate got right
- "improvements": concrete, actionable advice on missing concepts, trade-offs, or examples
- "sample_key_points": 2 to 4 concise bullet points a top answer should cover

Format your output EXACTLY as:
{{
  "numeric_score": 8.0,
  "rating": "Strong Technical Demonstration",
  "strengths": "Clear explanation...",
  "improvements": "Consider discussing...",
  "sample_key_points": ["Point 1", "Point 2"]
}}
"""
        raw_json = self.generate_json_completion(prompt, system_instruction=system_instruction)
        try:
            return InterviewEvaluationAIResponse.model_validate(raw_json)
        except ValidationError as val_err:
            logger.error(f"Interview evaluation schema validation failed: {val_err}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI interview evaluation failed schema validation: {str(val_err)}",
            )

    def chat_career_assistant(
        self,
        message: str,
        topic: str = "general",
        history: Optional[List[Dict[str, str]]] = None,
        student_context: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Gemini-powered beginner-friendly AI Career Assistant supporting Python, Java,
        SQL, coding doubts, placement prep, resume guidance, and interview practice.
        Never falls back to fabricated answers when the AI provider fails.
        """
        cleaned_message = (message or "").strip()
        if not cleaned_message:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter a question for the AI Career Assistant.",
            )

        topic_guides = {
            "python": "Focus on beginner-friendly Python explanations, syntax clarity, and practical snippets.",
            "java": "Focus on beginner-friendly Java, OOP, collections, exceptions, and clean code examples.",
            "sql": "Focus on SQL queries, joins, indexing, normalization, and clear sample query outputs.",
            "coding": "Debug or explain algorithms, data structures, and logic step-by-step for beginners.",
            "placement": "Give realistic campus placement preparation advice, study plans, and aptitude/DSA tips.",
            "resume": "Provide concrete, ATS-friendly resume improvement advice and strong action-verb bullets.",
            "interview": "Help practice technical and HR interview questions with clear STAR or structured answers.",
            "general": "Help with coding doubts (Python, Java, SQL), placements, resumes, and interviews.",
        }
        topic_focus = topic_guides.get(topic, topic_guides["general"])

        system_instruction = (
            "You are the CareerX AI Career Assistant — a patient, beginner-friendly mentor for college students "
            "and freshers. You specialize in Python, Java, SQL, coding doubts, placement preparation, resume "
            "guidance, and interview practice. Explain concepts simply in plain English, step-by-step, avoiding "
            "unnecessary jargon. When code or SQL helps, include a short runnable example. "
            "Return ONLY valid JSON matching the exact schema requested."
        )

        history_block = ""
        if history:
            recent_lines = []
            for turn in history[-8:]:
                role_label = "Student" if turn.get("role") == "user" else "Assistant"
                text = (turn.get("content") or "").strip()[:1000]
                if text:
                    recent_lines.append(f"{role_label}: {text}")
            if recent_lines:
                history_block = "Recent conversation:\n" + "\n".join(recent_lines) + "\n\n"

        context_block = f"Student context (use only if relevant):\n{student_context}\n\n" if student_context else ""

        prompt = f"""
Topic Mode: {topic} ({topic_focus})
{context_block}{history_block}Student Question:
\"\"\"{cleaned_message}\"\"\"

Respond with a clear, beginner-friendly answer formatted EXACTLY as this JSON object:
{{
  "reply": "Clear step-by-step explanation written directly to the student (2-6 concise sentences or short paragraphs).",
  "key_points": ["Short takeaway 1", "Short takeaway 2", "Short takeaway 3"],
  "code_example": "Optional short Python/Java/SQL code example as a single string with newlines, or null if not needed",
  "follow_up_prompts": ["Helpful follow-up question 1", "Helpful follow-up question 2"]
}}
"""
        raw_json = self.generate_json_completion(prompt, system_instruction=system_instruction)

        reply = str(raw_json.get("reply") or "").strip()
        if not reply:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="AI Career Assistant returned an empty reply. Please try again.",
            )

        key_points = [str(p).strip() for p in (raw_json.get("key_points") or []) if str(p).strip()][:5]
        raw_code = raw_json.get("code_example")
        code_example = str(raw_code).strip() if raw_code and str(raw_code).strip().lower() not in ("null", "none") else None
        follow_ups = [str(f).strip() for f in (raw_json.get("follow_up_prompts") or []) if str(f).strip()][:3]

        return {
            "reply": reply,
            "topic": topic,
            "key_points": key_points,
            "code_example": code_example,
            "follow_up_prompts": follow_ups,
            "model_provider": settings.LLM_PROVIDER.lower().strip() or "gemini",
            "ai_powered": True,
        }

    def enhance_resume_builder_section(
        self,
        section: str,
        content: str,
        role_target: Optional[str] = None,
        title_or_context: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Use Gemini to polish a student's real resume summary, project description,
        or experience entry into ATS-friendly language without inventing fake facts.
        """
        cleaned = (content or "").strip()
        if len(cleaned) < 5:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter at least 5 characters before enhancing with AI.",
            )

        system_instruction = (
            "You are an ATS Resume Specialist. Rewrite the student's draft into crisp, "
            "ATS-friendly wording using strong action verbs and clear technical phrasing. "
            "STRICT RULE: Only refine what the student wrote; never invent fake companies, "
            "fake metrics, or unmentioned technologies. Return ONLY valid JSON."
        )

        prompt = f"""
Section: {section}
Target Role: {role_target or 'General Software/Tech'}
Context/Title: {title_or_context or 'N/A'}

Student Draft:
\"\"\"{cleaned[:2500]}\"\"\"

Return ONLY a JSON object formatted EXACTLY as:
{{
  "enhanced_text": "Clean ATS-friendly paragraph or summary based strictly on the student's draft",
  "bullet_points": ["Action-verb bullet 1", "Action-verb bullet 2"],
  "ats_keywords": ["Keyword 1", "Keyword 2"]
}}
"""
        raw_json = self.generate_json_completion(prompt, system_instruction=system_instruction)
        enhanced = str(raw_json.get("enhanced_text") or "").strip()
        if not enhanced:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="AI enhancer returned an empty response. Please try again.",
            )
        bullets = [str(b).strip() for b in (raw_json.get("bullet_points") or []) if str(b).strip()][:5]
        keywords = [str(k).strip() for k in (raw_json.get("ats_keywords") or []) if str(k).strip()][:8]
        return {
            "enhanced_text": enhanced,
            "bullet_points": bullets,
            "ats_keywords": keywords,
        }

ai_service = AIService()
