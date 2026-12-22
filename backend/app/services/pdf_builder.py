import textwrap
from typing import List, Tuple

from app.schemas.resume_builder import ResumeBuilderExportRequest


def _escape_pdf_text(text: str) -> str:
    safe = (
        text.replace("\u2013", "-")
        .replace("\u2014", "-")
        .replace("\u2022", "*")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
    )
    ascii_safe = safe.encode("latin-1", errors="replace").decode("latin-1")
    return ascii_safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_ats_resume_pdf(data: ResumeBuilderExportRequest) -> bytes:
    """
    Generate a clean, single-column, text-selectable ATS-friendly PDF resume
    in pure Python (no native DLL dependency).
    """
    page_width = 612
    page_height = 792
    margin_x = 48
    top_y = 744
    bottom_y = 52
    max_chars_body = 92
    max_chars_heading = 75

    # List of (font_key, font_size, line_text, extra_gap_before, draw_rule_after)
    entries: List[Tuple[str, int, str, int, bool]] = []

    def add_heading(title: str):
        entries.append(("F2", 11, title.upper(), 10, True))

    def add_wrapped(text: str, font: str = "F1", size: int = 10, indent: str = "", width: int = max_chars_body):
        for raw_line in (text or "").splitlines():
            stripped = raw_line.strip()
            if not stripped:
                continue
            wrapped = textwrap.wrap(stripped, width=max(30, width - len(indent))) or [stripped]
            for idx, wline in enumerate(wrapped):
                prefix = indent if idx == 0 else (" " * len(indent))
                entries.append((font, size, f"{prefix}{wline}", 0, False))

    # 1. Header
    entries.append(("F2", 18, (data.full_name or "Candidate Name").strip(), 0, False))
    if data.target_role and data.target_role.strip():
        entries.append(("F1", 11, data.target_role.strip(), 2, False))

    contact_parts = [
        p.strip()
        for p in [data.email, data.phone, data.location, data.github_url, data.linkedin_url]
        if p and p.strip()
    ]
    if contact_parts:
        add_wrapped(" | ".join(contact_parts), font="F1", size=9, width=98)

    # 2. Summary
    if data.summary and data.summary.strip():
        add_heading("Professional Summary")
        add_wrapped(data.summary.strip(), font="F1", size=10)

    # 3. Education
    edu_rows = [e for e in data.education if (e.degree or "").strip() or (e.institution or "").strip()]
    if edu_rows:
        add_heading("Education")
        for edu in edu_rows:
            title_line = " - ".join(p for p in [edu.degree.strip(), edu.institution.strip()] if p)
            meta_line = " | ".join(
                p for p in [edu.graduation_year.strip(), f"GPA: {edu.gpa.strip()}" if edu.gpa.strip() else ""] if p
            )
            add_wrapped(title_line, font="F2", size=10, width=max_chars_heading)
            if meta_line:
                add_wrapped(meta_line, font="F1", size=9)

    # 4. Skills
    tech = [s.strip() for s in data.technical_skills if s and s.strip()]
    soft = [s.strip() for s in data.soft_skills if s and s.strip()]
    if tech or soft:
        add_heading("Skills")
        if tech:
            add_wrapped(f"Technical Skills: {', '.join(tech)}", font="F1", size=10)
        if soft:
            add_wrapped(f"Soft Skills: {', '.join(soft)}", font="F1", size=10)

    # 5. Projects
    proj_rows = [p for p in data.projects if (p.title or "").strip() or (p.description or "").strip()]
    if proj_rows:
        add_heading("Projects")
        for proj in proj_rows:
            header = proj.title.strip() or "Project"
            if proj.technologies and proj.technologies.strip():
                header = f"{header} ({proj.technologies.strip()})"
            add_wrapped(header, font="F2", size=10, width=max_chars_heading)
            if proj.description and proj.description.strip():
                add_wrapped(proj.description.strip(), font="F1", size=10, indent="* ")

    # 6. Experience
    exp_rows = [e for e in data.experience if (e.role or "").strip() or (e.company or "").strip()]
    if exp_rows:
        add_heading("Experience")
        for exp in exp_rows:
            role_company = " - ".join(p for p in [exp.role.strip(), exp.company.strip()] if p)
            if exp.duration and exp.duration.strip():
                role_company = f"{role_company} ({exp.duration.strip()})"
            add_wrapped(role_company, font="F2", size=10, width=max_chars_heading)
            if exp.summary and exp.summary.strip():
                add_wrapped(exp.summary.strip(), font="F1", size=10, indent="* ")

    # 7. Certifications
    certs = [c.strip() for c in data.certifications if c and c.strip()]
    if certs:
        add_heading("Certifications")
        for cert in certs:
            add_wrapped(cert, font="F1", size=10, indent="* ")

    # Paginate entries into PDF content streams
    pages_ops: List[List[str]] = [[]]
    y = top_y

    for font, size, text, gap_before, rule_after in entries:
        line_height = size + 4
        needed = gap_before + line_height + (6 if rule_after else 0)
        if y - needed < bottom_y:
            pages_ops.append([])
            y = top_y

        y -= gap_before
        escaped = _escape_pdf_text(text)
        pages_ops[-1].append(f"BT /{font} {size} Tf {margin_x} {y} Td ({escaped}) Tj ET")
        if rule_after:
            rule_y = y - 3
            pages_ops[-1].append(
                f"0.6 w 0.78 0.80 0.84 RG {margin_x} {rule_y} m {page_width - margin_x} {rule_y} l S"
            )
            y -= 6
        y -= line_height

    # Assemble valid multi-page PDF
    # Object 1: Catalog, Object 2: Pages, Object 3: F1 Helvetica, Object 4: F2 Helvetica-Bold
    objects: List[bytes] = [
        b"",  # placeholder for Catalog
        b"",  # placeholder for Pages
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    ]
    page_obj_ids: List[int] = []

    for ops in pages_ops:
        stream_bytes = "\n".join(ops).encode("latin-1", errors="replace")
        content_id = len(objects) + 1
        objects.append(
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        )
        page_id = len(objects) + 1
        page_obj_ids.append(page_id)
        objects.append(
            (
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_width} {page_height}] "
                f"/Contents {content_id} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>"
            ).encode("ascii")
        )

    kids_str = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects[0] = b"<< /Type /Catalog /Pages 2 0 R >>"
    objects[1] = f"<< /Type /Pages /Kids [{kids_str}] /Count {len(page_obj_ids)} >>".encode("ascii")

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for idx, body in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf.extend(f"{idx} 0 obj\n".encode("ascii"))
        pdf.extend(body)
        pdf.extend(b"\nendobj\n")

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)
