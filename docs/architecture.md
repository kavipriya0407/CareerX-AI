# CareerX AI – Architecture & System Design Document

## 1. System Overview

**CareerX AI** is a modern, full-stack, AI-powered career intelligence platform designed to bridge the gap between higher education and tech industry recruitment. The platform provides:
- Automated PDF resume parsing and structural evaluation using **PyMuPDF**.
- Skill-gap detection benchmarking candidates against 7 target technical career tracks.
- AI-driven, actionable career and verified course recommendations.
- Project-derived mock interviews with automated, constructive evaluation.
- An objective, multi-factor, explainable **Job Readiness Score** (35% Skills, 25% Projects, 15% Education, 15% Certifications, 10% Interviews).

---

## 2. Technology Stack & Architectural Roles

| Component | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | React.js 18 + Vite | Blazing fast build pipeline and rich component ecosystem. |
| **Styling & Design System** | Tailwind CSS v3.4 | Premium corporate design palette (Navy `#0f172a`, White `#ffffff`, Violet `#7c3aed`). |
| **Routing** | React Router DOM v6 | Seamless SPA client-side routing across 13 dedicated views. |
| **Visual Analytics** | Recharts v2 | Responsive interactive SVG charts for skill velocity and score breakdowns. |
| **Backend API** | FastAPI 0.115+ (Python 3.14) | Asynchronous, type-safe REST APIs with automatic OpenAPI/Swagger documentation. |
| **Data Layer** | PostgreSQL & SQLAlchemy ORM | Relational data integrity, migrations, and structured student records. |
| **Security & Auth** | JWT (`python-jose` / `PyJWT`) & `bcrypt` | Stateless token authentication with encrypted password hashing. |
| **Resume Engine** | PyMuPDF (`fitz`) | Fast, local PDF text stream extraction preserving structural layout. |
| **AI Integration** | Google Gemini / LLM Provider | Structured JSON outputs for resume critique and interview evaluations. |

---

## 3. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client["Client Tier (React + Vite)"]
        UI["Tailwind UI Components"]
        Router["React Router DOM (13 Pages)"]
        AxiosClient["Axios API Client + JWT Interceptors"]
    end

    subgraph Server["Backend Tier (FastAPI)"]
        CORS["CORS & Security Middleware"]
        AuthRouter["/api/auth (Register / Login / Me)"]
        ResumeRouter["/api/resume (Upload / PyMuPDF Extract)"]
        SkillsRouter["/api/skills (Gaps / Recommendations)"]
        InterviewRouter["/api/interview (Generate / Evaluate)"]
        ReadinessRouter["/api/career/readiness"]
    end

    subgraph DataAI["Storage & AI Services"]
        PG[("PostgreSQL Database")]
        PyMuPDF["PyMuPDF (fitz) Local Extraction"]
        LLM["Real LLM API (Structured JSON)"]
    end

    UI --> Router
    Router --> AxiosClient
    AxiosClient -->|HTTP / JSON + Bearer Token| CORS
    CORS --> AuthRouter
    CORS --> ResumeRouter
    CORS --> SkillsRouter
    CORS --> InterviewRouter
    CORS --> ReadinessRouter

    ResumeRouter --> PyMuPDF
    ResumeRouter --> LLM
    InterviewRouter --> LLM
    SkillsRouter --> PG
    AuthRouter --> PG
    ReadinessRouter --> PG
```

---

## 4. Phase-by-Phase Roadmap

- **Phase 1 (Completed):** Project structure, React + Vite frontend foundation, Tailwind theme (Navy/Violet), 13 responsive views, FastAPI foundation, CORS, and health endpoints.
- **Phase 2:** PostgreSQL database connection, SQLAlchemy models, and JWT Authentication (`/auth/register`, `/auth/login`, `/auth/me`).
- **Phase 3:** PDF Resume upload pipeline, validation, and PyMuPDF text stream extraction (`/resume/upload`).
- **Phase 4:** Real LLM API integration with Pydantic JSON schema validation for structured resume critique.
- **Phase 5:** Multi-role skill gap detector, role match algorithms, and verified course recommendations.
- **Phase 6:** AI mock interview engine, answer evaluation, explainable readiness scoring, and skill progress tracking.
- **Phase 7:** End-to-end integration tests, security hardening, and deployment on Vercel (frontend) + Render (backend).
