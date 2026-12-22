import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

// Pages
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ResumeAnalyzerPage from './pages/ResumeAnalyzerPage';
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import SkillGapPage from './pages/SkillGapPage';
import CareerRecommendationsPage from './pages/CareerRecommendationsPage';
import CourseRecommendationsPage from './pages/CourseRecommendationsPage';
import InterviewPrepPage from './pages/InterviewPrepPage';
import CareerAssistantPage from './pages/CareerAssistantPage';
import ReadinessScorePage from './pages/ReadinessScorePage';
import ProgressTrackerPage from './pages/ProgressTrackerPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Marketing & Auth Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Admin-Only Protected Portal */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Route>

          {/* Protected Student Dashboard Routes */}
          <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
              <Route path="/resume-builder" element={<ResumeBuilderPage />} />
              <Route path="/skill-gaps" element={<SkillGapPage />} />
              <Route path="/career-recommendations" element={<CareerRecommendationsPage />} />
              <Route path="/course-recommendations" element={<CourseRecommendationsPage />} />
              <Route path="/interview-prep" element={<InterviewPrepPage />} />
              <Route path="/assistant" element={<CareerAssistantPage />} />
              <Route path="/readiness-score" element={<ReadinessScorePage />} />
              <Route path="/progress-tracker" element={<ProgressTrackerPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />

              {/* Useful Route Aliases */}
              <Route path="/readiness" element={<Navigate to="/readiness-score" replace />} />
              <Route path="/courses" element={<Navigate to="/course-recommendations" replace />} />
              <Route path="/careers" element={<Navigate to="/career-recommendations" replace />} />
              <Route path="/interview" element={<Navigate to="/interview-prep" replace />} />
              <Route path="/career-assistant" element={<Navigate to="/assistant" replace />} />
              <Route path="/resume" element={<Navigate to="/resume-analyzer" replace />} />
              <Route path="/skills" element={<Navigate to="/skill-gaps" replace />} />
              <Route path="/progress" element={<Navigate to="/progress-tracker" replace />} />
            </Route>
          </Route>

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
