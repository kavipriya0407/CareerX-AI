import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

const routeMetadata = {
  '/dashboard': {
    title: 'Student Overview',
    subtitle: 'Monitor your career readiness and learning trajectory'
  },
  '/resume-analyzer': {
    title: 'Resume Analyzer',
    subtitle: 'AI extraction and structured diagnostic evaluation'
  },
  '/resume-builder': {
    title: 'ATS Resume Builder',
    subtitle: 'Live ATS-friendly resume editor, Gemini enhancement & PDF export'
  },
  '/skill-gaps': {
    title: 'Skill Gap Detection',
    subtitle: 'Benchmark against industry technical requirements'
  },
  '/career-recommendations': {
    title: 'Career Explorer',
    subtitle: 'Explore match percentages and role transition paths'
  },
  '/course-recommendations': {
    title: 'Learning Roadmap',
    subtitle: 'Verified courses, certifications, and learning milestones'
  },
  '/interview-prep': {
    title: 'AI Interview Prep',
    subtitle: 'Tailored technical and behavioral mock interview sessions'
  },
  '/assistant': {
    title: 'AI Career Assistant',
    subtitle: 'Gemini-powered coding, placement, resume & interview mentoring'
  },
  '/readiness-score': {
    title: 'Job Readiness Score',
    subtitle: 'Explainable multi-factor scoring audit'
  },
  '/progress-tracker': {
    title: 'Progress Tracker',
    subtitle: 'Log daily skills mastered and weekly study velocity'
  },
  '/profile': {
    title: 'Student Profile',
    subtitle: 'Manage academic details and external portfolio links'
  },
  '/settings': {
    title: 'Platform Settings',
    subtitle: 'Configure notifications, security, and preferences'
  }
};

const DashboardLayout = ({ title: propTitle, subtitle: propSubtitle }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentMeta = routeMetadata[location.pathname] || {
    title: propTitle || 'Dashboard',
    subtitle: propSubtitle || 'CareerX AI Platform'
  };

  const activeTitle = propTitle || currentMeta.title;
  const activeSubtitle = propSubtitle || currentMeta.subtitle;

  return (
    <div className="min-h-screen bg-[#F7F6FC] flex">
      {/* Sidebar Navigation */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        <Header
          title={activeTitle}
          subtitle={activeSubtitle}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
