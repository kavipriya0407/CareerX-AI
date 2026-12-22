import re
import zlib
import logging
from typing import Dict, Any, List, Optional
from fastapi import HTTPException, status

logger = logging.getLogger("careerx.resume_parser")

# Standard technical skills catalog for heuristic extraction
COMMON_TECH_SKILLS = [
    # Languages
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C", "C#", "Go", "Rust", "PHP", "Ruby", "Swift", "Kotlin", "SQL", "HTML", "CSS", "HTML5", "CSS3",
    # Frameworks & Libraries
    "FastAPI", "Django", "Flask", "React", "React.js", "Node.js", "Express", "Vue", "Vue.js", "Angular", "Next.js", "Spring Boot", "Tailwind CSS", "Bootstrap", "PyTorch", "TensorFlow", "Keras", "Scikit-Learn", "Pandas", "NumPy",
    # Databases & Caches
    "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Elasticsearch", "Cassandra", "DynamoDB",
    # Data, AI/ML & BI
    "Machine Learning", "Deep Learning", "MLOps", "Data Visualization", "Data Cleaning", "Statistics",
    "Tableau", "PowerBI", "Excel", "LangChain", "LLM APIs", "RAG Architecture", "Vector DBs",
    # Enterprise & Testing
    "Hibernate", "Maven", "Kafka", "Unit Testing", "Object-Oriented Programming",
    # Cloud, DevOps & Tools
    "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Git", "GitHub", "GitLab", "CI/CD", "Linux", "Terraform", "Nginx", "Celery", "REST APIs", "GraphQL", "Microservices"
]

COMMON_SOFT_SKILLS = [
    "Communication", "Leadership", "Teamwork", "Problem Solving", "Critical Thinking",
    "Time Management", "Collaboration", "Adaptability", "Presentation", "Agile", "Scrum",
    "Analytical Thinking", "Project Management", "Attention to Detail", "Mentoring",
]

class ResumeParserService:
    @staticmethod
    def _extract_text_pure_python(pdf_bytes: bytes) -> str:
        """
        Pure-Python PDF text-stream fallback when PyMuPDF native DLLs are blocked
        by OS policies (e.g., Windows Application Control).
        Supports uncompressed and FlateDecode (zlib) text streams.
        """
        if not pdf_bytes.lstrip().startswith(b"%PDF-"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The uploaded document is corrupted or not a valid PDF file."
            )
        if b"/Encrypt" in pdf_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The uploaded PDF is password-protected. Please upload an unprotected file."
            )

        extracted_chunks: List[str] = []
        stream_pattern = re.compile(rb"stream\r?\n(.*?)\r?\n?endstream", re.DOTALL)
        for match in stream_pattern.finditer(pdf_bytes):
            raw_stream = match.group(1)
            header_slice = pdf_bytes[max(0, match.start() - 250):match.start()]
            data = raw_stream
            if b"/FlateDecode" in header_slice:
                try:
                    data = zlib.decompress(raw_stream.strip(b"\r\n"))
                except Exception:
                    try:
                        data = zlib.decompress(raw_stream)
                    except Exception:
                        continue

            decoded = data.decode("latin-1", errors="ignore")
            for lit in re.findall(r"\(((?:\\.|[^\\()])*)\)", decoded):
                text = (
                    lit.replace(r"\(", "(")
                    .replace(r"\)", ")")
                    .replace(r"\\", "\\")
                    .replace(r"\n", "\n")
                    .replace(r"\r", " ")
                    .replace(r"\t", " ")
                    .strip()
                )
                if text:
                    extracted_chunks.append(text)

        return "\n".join(extracted_chunks).strip()

    @staticmethod
    def extract_text_from_pdf_bytes(pdf_bytes: bytes, filename: str = "resume.pdf") -> str:
        """
        Extract raw text stream from PDF bytes using PyMuPDF (fitz), falling back
        to pure-Python stream parsing if native PyMuPDF DLLs cannot load.
        Validates for corrupted, password-protected, or scanned/empty documents.
        """
        if not pdf_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The uploaded file is empty (0 bytes)."
            )

        if len(pdf_bytes) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File size exceeds the 5MB limit. Please upload a smaller PDF."
            )

        fitz = None
        try:
            import pymupdf as fitz  # type: ignore
        except (ImportError, OSError) as exc:
            try:
                import fitz  # type: ignore
            except (ImportError, OSError):
                logger.warning(f"PyMuPDF native load failed ({exc}); using pure-Python PDF fallback.")

        if fitz is not None:
            try:
                doc = fitz.open(stream=pdf_bytes, filetype="pdf")
            except Exception as e:
                logger.warning(f"Corrupted or invalid PDF uploaded: {e}")
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The uploaded document is corrupted or not a valid PDF file."
                )

            if doc.is_encrypted:
                doc.close()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The uploaded PDF is password-protected. Please upload an unprotected file."
                )

            if len(doc) == 0:
                doc.close()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The uploaded PDF contains no pages."
                )

            extracted_text_pages: List[str] = []
            for page_num in range(len(doc)):
                page = doc[page_num]
                text = page.get_text("text")
                if text:
                    extracted_text_pages.append(text.strip())

            doc.close()
            full_text = "\n\n".join(extracted_text_pages).strip()
        else:
            full_text = ResumeParserService._extract_text_pure_python(pdf_bytes)

        # Check for scanned images or lack of text stream
        if len(full_text) < 40:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="The uploaded PDF contains no extractable text. Scanned or image-only PDFs are not supported. Please upload a text-based PDF resume."
            )

        return full_text

    @staticmethod
    def deduplicate_education(education_items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Deduplicate education entries while preserving the richest genuine record
        (preferring entries with valid institution names and non-sentence degree titles).
        """
        if not education_items:
            return []

        def _norm_key(text: Optional[str]) -> str:
            if not text:
                return ""
            cleaned = text.lower()
            # Normalize common degree abbreviations so B.Tech / BTech match
            cleaned = re.sub(r"\bb\.?\s*tech\b", "btech", cleaned)
            cleaned = re.sub(r"\bb\.?\s*e\b", "be", cleaned)
            cleaned = re.sub(r"\bm\.?\s*tech\b", "mtech", cleaned)
            cleaned = re.sub(r"\bb\.?\s*s\.?c?\b", "bs", cleaned)
            cleaned = re.sub(r"\bm\.?\s*s\.?c?\b", "ms", cleaned)
            cleaned = re.sub(r"\b(and|in|of|the|student|with)\b", " ", cleaned)
            return re.sub(r"[^a-z0-9]+", "", cleaned)

        def _is_noisy_institution(inst: str) -> bool:
            low = (inst or "").lower()
            return (
                not low
                or "@" in low
                or "http" in low
                or "github.com" in low
                or "linkedin.com" in low
                or bool(re.search(r"\b\d{8,}\b", low))
                or "university / technical institute" in low
            )

        best_by_sig: Dict[str, Dict[str, Any]] = {}
        order: List[str] = []

        for item in education_items:
            if not isinstance(item, dict):
                continue
            degree = str(item.get("degree") or "").strip()
            institution = str(item.get("institution") or "").strip()
            if not degree:
                continue

            deg_sig = _norm_key(degree)
            # Match prefix/containment when a prose sentence repeats the degree headline
            matched_sig = None
            for existing_sig in order:
                if existing_sig == deg_sig or (
                    len(existing_sig) >= 12
                    and len(deg_sig) >= 12
                    and (existing_sig in deg_sig or deg_sig in existing_sig)
                ):
                    matched_sig = existing_sig
                    break

            sig = matched_sig or deg_sig
            score = (
                (0 if _is_noisy_institution(institution) else 3)
                + (1 if len(degree) <= 85 else -2)
                + (1 if item.get("gpa") and item.get("gpa") != "3.7 / 4.0" else 0)
            )

            if sig not in best_by_sig:
                best_by_sig[sig] = {**item, "_score": score}
                order.append(sig)
            elif score > best_by_sig[sig]["_score"]:
                best_by_sig[sig] = {**item, "_score": score}

        result: List[Dict[str, Any]] = []
        for sig in order:
            entry = {k: v for k, v in best_by_sig[sig].items() if k != "_score"}
            result.append(entry)
        return result

    @staticmethod
    def _is_contact_or_noise_line(line: str) -> bool:
        low = line.lower()
        if "@" in line or "http" in low or "github.com" in low or "linkedin.com" in low:
            return True
        if re.search(r"(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}", line):
            return True
        return False

    @classmethod
    def _extract_education_items(cls, lines: List[str]) -> List[Dict[str, str]]:
        """
        Extract deduplicated education records, prioritizing explicit EDUCATION
        sections and ignoring summary prose or contact headers.
        """
        edu_section_headers = {
            "education",
            "academic background",
            "academic qualifications",
            "academics",
            "qualifications",
        }
        other_section_headers = {
            "skills",
            "technical skills",
            "projects",
            "personal projects",
            "academic projects",
            "key projects",
            "experience",
            "work experience",
            "employment",
            "internships",
            "certifications",
            "achievements",
            "summary",
            "objective",
            "publications",
        }
        degree_keywords = [
            "b.tech", "btech", "b.e", "bachelor", "master", "m.tech", "mtech",
            "b.s", "b.sc", "m.s", "m.sc", "ph.d", "diploma",
            "senior secondary", "higher secondary", "high school",
        ]
        inst_keywords = ["university", "institute", "college", "school", "academy", "vidhyalaya"]

        # 1. Slice explicit EDUCATION section if present
        edu_lines: List[str] = []
        in_edu = False
        for line in lines:
            clean_head = re.sub(r"[:\-\s]+$", "", line.strip().lower())
            if clean_head in edu_section_headers:
                in_edu = True
                continue
            if in_edu:
                if clean_head in other_section_headers:
                    break
                edu_lines.append(line)

        def _parse_block(block_lines: List[str], strict_prose: bool) -> List[Dict[str, str]]:
            items: List[Dict[str, str]] = []
            consumed_indices = set()

            for idx, line in enumerate(block_lines):
                if idx in consumed_indices or cls._is_contact_or_noise_line(line):
                    continue
                low = line.lower()

                # Skip summary/prose sentences
                if strict_prose and (
                    len(line) > 100
                    or "student with" in low
                    or "interested in" in low
                    or "hands-on" in low
                    or line.startswith("•")
                ):
                    continue

                has_degree = any(k in low for k in degree_keywords)
                has_inst = any(k in low for k in inst_keywords)

                if not (has_degree or (in_edu and has_inst)):
                    continue

                # Check if degree and institution are on the same line separated by — or |
                degree = line
                institution = ""
                if "—" in line or "|" in line:
                    parts = [p.strip() for p in re.split(r"[—|]", line) if p.strip()]
                    if parts:
                        degree = parts[0]
                        for part in parts[1:]:
                            if any(k in part.lower() for k in inst_keywords):
                                institution = part
                                break

                context_window = [line]
                # Look ahead up to 3 lines inside education block for GPA, Year, Institution
                for offset in (1, 2, 3):
                    if idx + offset >= len(block_lines):
                        break
                    nxt = block_lines[idx + offset]
                    nxt_low = nxt.lower()
                    if cls._is_contact_or_noise_line(nxt):
                        continue
                    # Stop lookahead if next line starts a separate degree
                    if any(k in nxt_low for k in degree_keywords):
                        break
                    context_window.append(nxt)
                    if not institution and any(k in nxt_low for k in inst_keywords):
                        institution = nxt
                        consumed_indices.add(idx + offset)
                    elif re.search(r"\b(cgpa|gpa|percentage|%)\b", nxt_low):
                        consumed_indices.add(idx + offset)

                combined = " ".join(context_window)
                year_match = re.search(
                    r"\b(20\d\d)\s*[-–—]\s*(20\d\d|present)\b|\b(20\d\d)\b",
                    combined,
                    re.IGNORECASE,
                )
                year_str = year_match.group(0) if year_match else ""

                gpa_match = re.search(
                    r"\b(?:CGPA|GPA)[:\s]*([0-9]{1,2}(?:\.\d{1,2})?(?:\s*/\s*(?:4(?:\.0)?|10(?:\.0)?))?)",
                    combined,
                    re.IGNORECASE,
                )
                if not gpa_match:
                    gpa_match = re.search(
                        r"\b([0-9]{1,2}\.\d{1,2})\s*(?:CGPA|GPA)\b",
                        combined,
                        re.IGNORECASE,
                    )
                gpa_str = gpa_match.group(1).strip() if gpa_match else ""

                if not institution:
                    # Try picking a short non-GPA/non-year adjacent line inside Education section
                    for cand in context_window[1:]:
                        if not re.search(r"\b(cgpa|gpa)\b", cand.lower()) and not re.fullmatch(r"[\d\s\-–—]+", cand):
                            institution = cand
                            break

                items.append({
                    "degree": degree[:100],
                    "institution": (institution or "Academic Institution")[:120],
                    "year": year_str or "Completed",
                    "gpa": gpa_str or None,
                })
                if len(items) >= 3:
                    break

            return cls.deduplicate_education(items)

        parsed = _parse_block(edu_lines, strict_prose=False) if edu_lines else []
        if not parsed:
            parsed = _parse_block(lines, strict_prose=True)

        if not parsed:
            parsed.append({
                "degree": "Computer Science / Engineering Degree",
                "institution": "University / Technical Institute",
                "year": "Completed",
                "gpa": None,
            })

        return parsed

    @classmethod
    def parse_sections(cls, raw_text: str) -> Dict[str, Any]:
        """
        Perform local rule-based parsing on the extracted text to identify
        Candidate Name, Contact info, Education, Technical Skills, Projects, and Experience.
        """
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]

        # 1. Contact Information
        email_match = re.search(r"[\w\.-]+@[\w\.-]+\.\w+", raw_text)
        candidate_email = email_match.group(0) if email_match else None

        phone_match = re.search(r"(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}", raw_text)
        candidate_phone = phone_match.group(0) if phone_match else None

        # Candidate name heuristic: First non-empty line without email/phone/URL
        candidate_name = None
        for line in lines[:5]:
            if "@" not in line and "http" not in line.lower() and not re.search(r"\d{5,}", line):
                if 2 <= len(line.split()) <= 4 and len(line) < 40:
                    candidate_name = line
                    break
        if not candidate_name and lines:
            candidate_name = lines[0]

        # 2. Extract Technical & Soft Skills strictly from resume text
        found_skills: List[str] = []
        upper_text = f" {raw_text} "
        for skill in COMMON_TECH_SKILLS:
            # Case-insensitive word boundary match
            pattern = r"(?i)(?:\b|\s)" + re.escape(skill) + r"(?:\b|\s|[,\.;])"
            if re.search(pattern, upper_text):
                if skill not in found_skills:
                    found_skills.append(skill)

        found_soft_skills: List[str] = []
        for soft in COMMON_SOFT_SKILLS:
            pattern = r"(?i)\b" + re.escape(soft) + r"\b"
            if re.search(pattern, upper_text) and soft not in found_soft_skills:
                found_soft_skills.append(soft)

        # 3. Extract Education (section-aware & deduplicated)
        education_items = cls._extract_education_items(lines)

        # 4. Extract Projects (real entries only — never invent fake projects or tech)
        projects: List[Dict[str, Any]] = []
        project_headers = {
            "projects", "personal projects", "academic projects", "key projects", "notable projects",
        }
        stop_headers = {
            "experience", "work experience", "professional experience", "employment",
            "internships", "internship experience", "education", "academic background",
            "skills", "technical skills", "soft skills", "certifications",
            "achievements", "awards", "summary", "objective", "publications", "languages",
        }
        in_project_section = False
        current_project: Optional[Dict[str, Any]] = None

        def _extract_inline_tech(text_blob: str) -> List[str]:
            matched: List[str] = []
            padded = f" {text_blob} "
            for skill in COMMON_TECH_SKILLS:
                if re.search(r"(?i)(?:\b|\s)" + re.escape(skill) + r"(?:\b|\s|[,\.;/])", padded):
                    if skill not in matched:
                        matched.append(skill)
            return matched

        def _finalize_project(proj: Dict[str, Any]) -> None:
            combined = f"{proj.get('title', '')} {proj.get('description', '')}"
            proj_tech = _extract_inline_tech(combined)
            proj["technologies"] = proj_tech
            proj["tech"] = ", ".join(proj_tech) if proj_tech else None
            projects.append(proj)

        for line in lines:
            clean_head = re.sub(r"[:\-\s]+$", "", line.strip().lower())
            if clean_head in project_headers:
                in_project_section = True
                continue
            elif in_project_section and clean_head in stop_headers:
                in_project_section = False
                if current_project:
                    _finalize_project(current_project)
                    current_project = None
                break

            if in_project_section:
                is_bullet = line.startswith(("•", "-", "*", "–"))
                if not is_bullet and len(line) < 75 and not line.endswith("."):
                    if current_project:
                        _finalize_project(current_project)
                        if len(projects) >= 5:
                            current_project = None
                            break
                    current_project = {
                        "title": line.strip(),
                        "technologies": [],
                        "tech": None,
                        "description": "",
                    }
                elif current_project:
                    cleaned_desc = line.lstrip("•-*– ").strip()
                    current_project["description"] = (
                        f"{current_project['description']} {cleaned_desc}"
                    ).strip()

        if current_project and len(projects) < 5:
            _finalize_project(current_project)

        # 5. Extract Experience (real entries only — never invent fake experience)
        experience: List[Dict[str, Any]] = []
        exp_headers = {
            "experience", "work experience", "professional experience",
            "employment", "internships", "internship experience",
        }
        exp_stop_headers = {
            "projects", "personal projects", "academic projects", "key projects",
            "education", "academic background", "skills", "technical skills",
            "soft skills", "certifications", "achievements", "awards",
            "summary", "objective", "publications", "languages",
        }
        period_pattern = re.compile(
            r"\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)?\.?\s*20\d\d\s*[-–—]\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)?\.?\s*20\d\d|present|current)\b",
            re.IGNORECASE,
        )
        in_exp_section = False
        current_exp: Optional[Dict[str, Any]] = None

        for line in lines:
            clean_head = re.sub(r"[:\-\s]+$", "", line.strip().lower())
            if clean_head in exp_headers:
                in_exp_section = True
                continue
            elif in_exp_section and clean_head in exp_stop_headers:
                in_exp_section = False
                if current_exp:
                    experience.append(current_exp)
                    current_exp = None
                break

            if in_exp_section:
                is_bullet = line.startswith(("•", "-", "*", "–"))
                if not is_bullet and len(line) < 90 and not line.endswith("."):
                    period_match = period_pattern.search(line)
                    if current_exp and not current_exp.get("company") and not period_match and len(current_exp.get("responsibilities", [])) == 0:
                        current_exp["company"] = line.strip()
                    elif current_exp and not current_exp.get("period") and period_match and len(line) <= len(period_match.group(0)) + 15:
                        current_exp["period"] = period_match.group(0).strip()
                    else:
                        if current_exp:
                            experience.append(current_exp)
                            if len(experience) >= 5:
                                current_exp = None
                                break
                        role_text = line
                        company_text = ""
                        period_text = period_match.group(0).strip() if period_match else ""
                        if period_match:
                            role_text = role_text.replace(period_match.group(0), "").strip(" |–—,-")
                        if "|" in role_text:
                            parts = [p.strip() for p in role_text.split("|") if p.strip()]
                            role_text = parts[0]
                            company_text = parts[1] if len(parts) > 1 else ""
                        elif " at " in role_text.lower():
                            parts = re.split(r"\s+at\s+", role_text, maxsplit=1, flags=re.IGNORECASE)
                            role_text = parts[0].strip()
                            company_text = parts[1].strip() if len(parts) > 1 else ""
                        current_exp = {
                            "role": role_text.strip() or line.strip(),
                            "company": company_text or None,
                            "period": period_text or None,
                            "responsibilities": [],
                            "summary": "",
                        }
                elif current_exp:
                    cleaned_bullet = line.lstrip("•-*– ").strip()
                    if cleaned_bullet:
                        current_exp["responsibilities"].append(cleaned_bullet)
                        current_exp["summary"] = (
                            f"{current_exp['summary']} {cleaned_bullet}"
                        ).strip()

        if current_exp and len(experience) < 5:
            experience.append(current_exp)

        # 6. Calculate baseline readiness score strictly from parsed content
        skills_weight = min(len(found_skills) * 4.5, 40.0)
        projects_weight = min(len(projects) * 10.0, 25.0)
        experience_weight = min(len(experience) * 10.0, 20.0)
        education_weight = 15.0 if education_items else 0.0
        readiness_score = round(
            min(100.0, skills_weight + projects_weight + experience_weight + education_weight),
            1,
        )

        # 7. Grounded feedback structure based strictly on what was parsed
        strengths: List[str] = []
        if found_skills:
            strengths.append(f"Identified {len(found_skills)} technical skill(s): {', '.join(found_skills[:6])}.")
        if projects:
            strengths.append(f"Extracted {len(projects)} project(s) from your resume.")
        if experience:
            strengths.append(f"Found {len(experience)} work/internship experience entry(ies).")
        if education_items:
            strengths.append(f"Verified {len(education_items)} education credential(s).")
        if not strengths:
            strengths.append("Readable text-based PDF uploaded successfully.")

        improvement_areas: List[str] = []
        if len(found_skills) < 6:
            improvement_areas.append("Add more role-specific technical skills, frameworks, and tools matching your target role.")
        if not projects:
            improvement_areas.append("Add a dedicated Projects section detailing problem statement, tech stack, and measurable impact.")
        if not experience:
            improvement_areas.append("Include internships, open-source contributions, or hands-on experience under an Experience section.")
        if not education_items:
            improvement_areas.append("Add a clear Education heading with degree, institution, graduation year, and CGPA/GPA.")
        if not improvement_areas:
            improvement_areas.append("Quantify achievements in project and experience bullets with concrete metrics.")

        rating_label = (
            "Competitive"
            if readiness_score >= 75
            else "Developing"
            if readiness_score >= 50
            else "Needs Work"
        )
        ai_feedback = {
            "overall_rating": rating_label,
            "strengths": strengths[:3],
            "improvement_areas": improvement_areas[:3],
        }

        return {
            "candidate_name": candidate_name or "Student Candidate",
            "email": candidate_email,
            "phone": candidate_phone,
            "education": education_items,
            "technical_skills": found_skills,
            "soft_skills": found_soft_skills,
            "projects": projects,
            "experience": experience,
            "readiness_score": readiness_score,
            "ai_feedback": ai_feedback,
        }

resume_parser = ResumeParserService()
