# Phase 2 — Real Authentication & PostgreSQL Database Integration

## 1. Overview

In Phase 2, **CareerX AI** transitioned from preliminary mock states to a production-grade, cryptographic authentication system powered by **Argon2id password hashing**, **signed stateless JSON Web Tokens (JWT)**, and **SQLAlchemy ORM** mapped to a PostgreSQL relational database.

---

## 2. Authentication Flow Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student (Browser / React)
    participant Client as Axios Client (SPA)
    participant API as FastAPI Backend (/api/auth)
    participant Sec as Security Engine (pwdlib / Argon2id)
    participant DB as PostgreSQL Database

    Note over Student,DB: 1. Student Registration Flow
    Student->>Client: Enters Name, Email, Password, University, Major
    Client->>API: POST /api/auth/register
    API->>DB: Check if email already exists
    alt Email already registered
        DB-->>API: User record found
        API-->>Client: 409 Conflict ("Email already registered")
        Client-->>Student: Displays error alert
    else Email is unique
        API->>Sec: Hash password with Argon2id ($argon2id$v=19$m=65536...)
        Sec-->>API: Hashed password
        API->>DB: INSERT INTO users (full_name, email, hashed_password...)
        DB-->>API: Saved user record
        API-->>Client: 201 Created (User profile, password hash omitted)
        Client-->>Student: Success notice & redirect to /login
    end

    Note over Student,DB: 2. Student Login Flow
    Student->>Client: Enters Email and Password
    Client->>API: POST /api/auth/login
    API->>DB: Query user by email
    API->>Sec: Verify plain password with stored Argon2id hash
    alt Invalid credentials
        API-->>Client: 401 Unauthorized ("Invalid email or password")
        Client-->>Student: Displays generic error alert
    else Valid credentials
        API->>Sec: Generate signed JWT (sub=user_id, exp=30 min, alg=HS256)
        Sec-->>API: Signed JWT token
        API-->>Client: 200 OK (access_token, token_type: bearer, user)
        Client->>Client: Store token in localStorage (careerx_token)
        Client-->>Student: Redirect to /dashboard
    end

    Note over Student,DB: 3. Authenticated Requests & Protected Routes
    Student->>Client: Navigates to /dashboard or refreshes page
    Client->>API: GET /api/auth/me (Authorization: Bearer <token>)
    API->>Sec: Verify signature & expiration
    API->>DB: Query user by sub ID
    DB-->>API: Active user profile
    API-->>Client: 200 OK (user profile)
    Client-->>Student: Render protected dashboard page
```

---

## 3. Database Schema

All tables use SQLAlchemy declarative models with proper foreign keys, cascade deletes, and indexing:

| Table | Purpose | Primary Key | Key Foreign Keys |
| :--- | :--- | :--- | :--- |
| `users` | Candidate accounts & credentials | `id` (int, auto) | None (Email unique indexed) |
| `resumes` | Uploaded resumes & PyMuPDF text | `id` (int, auto) | `user_id` -> `users.id` |
| `skills` | Verified candidate skills | `id` (int, auto) | `user_id` -> `users.id` |
| `job_roles` | Target technology role tracks | `id` (int, auto) | None |
| `job_role_skills` | Requirements per role track | `id` (int, auto) | `job_role_id` -> `job_roles.id` |
| `skill_gaps` | Identified skill deficits | `id` (int, auto) | `user_id`, `job_role_id` |
| `recommendations` | Verified courses & certifications | `id` (int, auto) | `user_id` -> `users.id` |
| `career_scores` | Explainable readiness audits | `id` (int, auto) | `user_id` -> `users.id` |
| `interview_questions`| Tailored technical/HR questions | `id` (int, auto) | `user_id` -> `users.id` |
| `interview_results` | Student answers & AI feedback | `id` (int, auto) | `question_id`, `user_id` |
| `progress_tracking` | Weekly skill velocity & hours | `id` (int, auto) | `user_id` -> `users.id` |

---

## 4. Security Implementation Details

1. **Argon2id Hashing:**
   - Implemented via `pwdlib[argon2]`.
   - Protects against brute-force, GPU-accelerated, and rainbow-table attacks.
   - Plaintext passwords never touch logs or databases.
2. **Stateless JWT Tokens:**
   - Cryptographically signed with `HS256` secret key.
   - User ID stored in `sub` claim.
   - 30-minute expiration enforced by backend decode interceptors.
3. **Stateless Logout Limitation:**
   - In accordance with standard stateless JWT architecture, logging out clears the token from the client's `localStorage` and memory.
   - The token cannot be revoked server-side without a distributed Redis denylist (which can be added if required in enterprise hardening).
4. **Generic Error Responses:**
   - Login failures return `"Invalid email or password"` to prevent username enumeration.

---

## 5. API Endpoints Reference

| Method | Endpoint | Protection | Description | Status Code |
| :--- | :--- | :---: | :--- | :---: |
| `POST` | `/api/auth/register` | Public | Register new student profile | 201 Created |
| `POST` | `/api/auth/login` | Public | Authenticate student and get token | 200 OK |
| `GET` | `/api/auth/me` | Bearer JWT | Retrieve current authenticated student | 200 OK |
| `PUT` | `/api/auth/me` | Bearer JWT | Update student profile fields | 200 OK |
