\# CareerX-AI 🚀

\### AI-Powered Career Guidance and Job Recommendation Platform



\## 📌 Project Overview

CareerX-AI is an intelligent career guidance platform designed to help students and job seekers identify suitable career opportunities based on their skills, interests, qualifications, and career goals.



The platform uses Artificial Intelligence to provide personalized career recommendations and support users in their career development journey.



\## ✨ Key Features

\- User Registration and Login

\- Secure User Authentication

\- AI-Powered Career Recommendations

\- Skill-Based Job Suggestions

\- Personalized Career Guidance

\- User-Friendly Dashboard

\- Resume and Profile Management

\- Real-Time AI Integration



\## 🛠️ Technologies Used



\### Frontend

\- React.js

\- JavaScript

\- HTML5

\- CSS3



\### Backend

\- Python

\- FastAPI

\- SQLAlchemy

\- REST API



\### Database

\- SQLite / Configured Database



\### AI Integration

\- Google Gemini API



\### Development Tools

\- Visual Studio Code

\- Git

\- GitHub

\- Postman / Swagger UI



\## 📂 Project Structure



```text

CareerX-AI/

│

├── backend/

│   ├── app/

│   │   ├── routes/

│   │   ├── schemas/

│   │   ├── models/

│   │   ├── config.py

│   │   ├── database.py

│   │   └── main.py

│   └── tests/

│

├── frontend/

│   └── src/

│       ├── components/

│       ├── context/

│       └── pages/

│

└── README.md

```



\## ⚙️ Installation and Setup



\### 1. Clone the Repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd CareerX-AI

```



\### 2. Backend Setup



```bash

cd backend

python -m venv venv

```



Activate the virtual environment:



Windows:



```bash

venv\\Scripts\\activate

```



Install dependencies:



```bash

pip install -r requirements.txt

```



\### 3. Configure Environment Variables



Create a `.env` file in the backend folder and configure the required environment variables.



Add your Gemini API key and database configuration according to the project's settings.



\*\*Never upload API keys or passwords to GitHub.\*\*



\### 4. Run the Backend



```bash

python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001

```



Backend API documentation:



http://127.0.0.1:8001/docs



\### 5. Frontend Setup



Open another terminal:



```bash

cd frontend

npm install

npm run dev

```



Open the frontend URL displayed in your terminal.



\## 🔑 AI Integration



CareerX-AI integrates Google's Gemini API to provide AI-powered career assistance and personalized recommendations.



\## 🎯 Project Objective



The main objective of CareerX-AI is to simplify career planning by connecting individual skills and interests with suitable career opportunities using Artificial Intelligence.



\## 🚀 Future Enhancements

\- AI-Based Resume Analysis

\- Advanced Job Matching

\- Interview Preparation Assistance

\- Skill Gap Analysis

\- Personalized Learning Recommendations



\## 👩‍💻 Contributors



CareerX-AI Development Team



\## 📄 License



This project is developed for educational and learning purposes.s

