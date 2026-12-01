@echo off
echo ========================================================
echo Starting CareerX AI - Full Stack Platform
echo ========================================================

echo Starting FastAPI Backend on http://localhost:8000 ...
start "CareerX AI Backend (FastAPI)" cmd /k "cd backend && python -m uvicorn app.main:app --port 8000 --host 0.0.0.0 --reload"

echo Starting Vite React Frontend on http://localhost:5173 ...
start "CareerX AI Frontend (Vite + React)" cmd /k "cd frontend && npm run dev"

echo ========================================================
echo Both servers started!
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:8000
echo Docs:     http://localhost:8000/docs
echo ========================================================
pause
