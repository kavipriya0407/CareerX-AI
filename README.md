<<<<<<< HEAD
# CareerX AI – Intelligent Career Development Platform

> **A professional, modern, full-stack AI-powered career intelligence SaaS engineered to help college students and fresh graduates become job-ready.**

---

## 🌟 Overview

**CareerX AI** transforms student resumes into actionable, transparent career intelligence:
- **Real JWT Authentication & Argon2id Security:** Robust authentication with stateless JWT bearer tokens and modern password hashing.
- **Relational PostgreSQL Architecture:** Comprehensive SQLAlchemy data models for users, resumes, skills, career matches, interview questions, and progress.
- **PyMuPDF Resume Parsing:** Direct local text extraction from PDF files preserving structure.
- **Skill Gap Diagnostics:** Real-time benchmarking against 7 core technology tracks (Python Dev, ML Engineer, Data Analyst, Full Stack Dev, AI Engineer, Data Scientist, Java Dev).
- **Verified Learning Roadmaps:** Genuine, active course recommendations and certifications from authentic providers.
- **AI-Powered Mock Interviews:** Role-specific and resume-project-specific questions with instant constructive critique.
- **Explainable Job Readiness Scoring:** Multi-factor transparent audit model (35% Skills, 25% Projects, 15% Education, 15% Certifications, 10% Interviews).
- **Velocity Tracker:** Interactive charts tracking weekly study hours and mastered competencies.

---

## 🛠️ Technology Stack

### Frontend
- **Framework:** React.js 18 + Vite
- **Styling:** Tailwind CSS (Custom Navy `#0f243c`, White, Violet `#7c3aed` palette)
- **Routing:** React Router DOM (v6) with `ProtectedRoute` guards
- **Icons:** Lucide React
- **Analytics & Visuals:** Recharts
- **Networking:** Axios with JWT request/response interceptors

### Backend
- **Framework:** Python 3.14 + FastAPI 0.115+
- **Database ORM:** SQLAlchemy 2.0+ & PostgreSQL (psycopg2)
- **Security:** Argon2id password hashing (`pwdlib`), JWT token generation/validation (`pyjwt`)
- **Data Validation:** Pydantic v2
- **Document Processing:** PyMuPDF (`fitz`) v1.25+
- **AI Engine:** Google Gemini / LLM API with Pydantic JSON schema validation

---

## 🐘 PostgreSQL Installation & Database Setup

### 1. PostgreSQL Service & Database Creation
If running PostgreSQL locally on your machine:
```sql
-- Open psql terminal:
psql -U postgres

-- Create CareerX AI database:
CREATE DATABASE careerx_db;

-- (Optional) Create dedicated user:
CREATE USER careerx_user WITH ENCRYPTED PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE careerx_db TO careerx_user;
```

### 2. Configure Backend `.env`
In `backend/.env`, set your connection URL:
```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/careerx_db"
SECRET_KEY="your-secret-key-at-least-32-chars-long"
ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES=30
FRONTEND_URL="http://localhost:5173"
```
*(Note: If testing without a live PostgreSQL instance, SQLite can be used as an isolated testing engine by setting `DATABASE_URL="sqlite:///./careerx_dev.db"`)*

---

## 🚀 Quickstart & Running Instructions

### 1. Backend Setup & Startup
```bash
cd backend

# 1. Install dependencies
pip install -r requirements.txt

# 2. Start the FastAPI development server
python -m uvicorn app.main:app --port 8000 --host 0.0.0.0 --reload
```
- **Root API:** [http://localhost:8000](http://localhost:8000)
- **Swagger Documentation:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check:** [http://localhost:8000/api/health](http://localhost:8000/api/health)

### 2. Frontend Setup & Startup
```bash
cd frontend

# 1. Install dependencies
npm install

# 2. Start the Vite development server
npm run dev
```
- **Web App:** [http://localhost:5173](http://localhost:5173)
- **Student Dashboard:** [http://localhost:5173/dashboard](http://localhost:5173/dashboard)

---

## 🧪 Automated Testing

Run the isolated Phase 2 authentication and database test suite:
```bash
cd backend
python -u tests/test_auth.py
```
**Test Coverage (13 Tests):**
1. Health check endpoint status
2. Successful student registration (201 Created)
3. Duplicate registration prevention (409 Conflict)
4. Password length & strength validation (422 Unprocessable Entity)
5. Successful student login & token generation (200 OK)
6. Incorrect password rejection (401 Unauthorized)
7. Non-existent email rejection (401 Unauthorized)
8. Current user retrieval via Bearer JWT (`GET /api/auth/me`)
9. Missing token rejection (401 Unauthorized)
10. Tampered/invalid token rejection (401 Unauthorized)
11. Expired token rejection (401 Unauthorized)
12. Student profile update (`PUT /api/auth/me`)
13. Database persistence & Argon2id hash verification

---

## 📋 Phase Progress Tracker

- [x] **Phase 1: Project Foundation & Architecture**
  - Monorepo folder layout (`frontend/`, `backend/`, `docs/`)
  - React + Vite + Tailwind CSS design system
  - 13 responsive views with dashboard navigation
  - FastAPI foundation and health endpoints
- [x] **Phase 2: Real Authentication & PostgreSQL Database Integration**
  - PostgreSQL SQLAlchemy models (`User`, `Resume`, `Skill`, `JobRole`, `SkillGap`, `Recommendation`, `Interview`, `Progress`)
  - Argon2id password hashing via `pwdlib[argon2]`
  - JWT generation and decoding (`pyjwt`) with 30-minute expiration
  - `/api/auth/register` with duplicate email rejection (409)
  - `/api/auth/login` with JWT token issuance
  - `/api/auth/me` (GET and PUT profile update)
  - Frontend `AuthContext` with real persistence and session restoration
  - `ProtectedRoute` layout guarding all 10 dashboard routes
  - `ProfilePage` connected to real profile update APIs
  - Automated 13-test suite with 100% pass rate
- [x] **Phase 3: PDF Resume Upload & PyMuPDF Text Extraction**
  - PDF validation (5MB max, encrypted & scanned PDF rejection)
  - Local PyMuPDF (`fitz`) text stream extraction & heuristic section parsing
  - `/api/resume/upload`, `/api/resume/history`, `/api/resume/{resume_id}`
  - Automatic skill syncing to candidate `skills` table and `ResumeAnalyzerPage` integration
- [x] **Phase 4: Real LLM API Integration & Structured Diagnostics**
  - `AIService` supporting Gemini & OpenAI REST APIs with Pydantic JSON schema validation
  - `/api/resume/{resume_id}/analyze` deep diagnostic scoring & feedback
  - Automated AI error handling & mocked LLM integration test suite
- [x] **Phase 5: Skill Gap Detection & Career Recommendations**
  - 7-track `SkillGapService` (`JobRole`, `JobRoleSkill`, `SkillGap`) & `/api/skills/*` endpoints
  - Database-backed `/api/career/recommendations` & `/api/courses/recommendations` with progress status persistence
  - `SkillGapPage`, `CareerRecommendationsPage`, and `CourseRecommendationsPage` wired to live APIs
- [x] **Phase 6: AI Interview Preparation & Readiness Score Audit**
  - AI mock interview generation & evaluation (`/api/interview/questions`, `/generate`, `/evaluate`)
  - 5-factor database-backed readiness scoring (`/api/career/readiness`, `/recalculate`)
  - Learning velocity tracking (`/api/progress`) & aggregated analytics (`/api/dashboard/overview`)
  - `InterviewPrepPage`, `ReadinessScorePage`, `ProgressTrackerPage`, and `DashboardPage` wired to live APIs
- [x] **Phase 7: Full Testing, Hardening & Deployment**
  - Password change endpoint (`/api/auth/change-password`), live `/api/health` DB check, and `SettingsPage` integration
  - Production PostgreSQL URL normalization (`postgres://` → `postgresql://`)
  - Render blueprint ([render.yaml](file:///c:/Users/ELCOT/Downloads/CareerX-AI/render.yaml)) & Vercel SPA config ([vercel.json](file:///c:/Users/ELCOT/Downloads/CareerX-AI/frontend/vercel.json))
  - End-to-end live HTTP + frontend production build verification

---

## 🌐 Production Deployment (Render + Vercel + PostgreSQL)

1. **Backend & PostgreSQL on Render:**
   - Connect this repository on Render as a **Blueprint** using `render.yaml`.
   - Set `AI_API_KEY`, `FRONTEND_URL` (your Vercel domain), and `CORS_ORIGINS` in the Render dashboard.
   - Render automatically provisions `careerx-db` (PostgreSQL) and injects `DATABASE_URL` and `SECRET_KEY`.
2. **Frontend on Vercel:**
   - Import the repository on Vercel with **Root Directory** set to `frontend`.
   - Set Environment Variable `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
   - `frontend/vercel.json` handles Vite build output and SPA route rewrites.
=======
# CareerX-AI
>>>>>>> 59ea283708c55c6658599337c264afa1b7753472
