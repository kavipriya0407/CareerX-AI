import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Target,
  Compass,
  GraduationCap,
  Sparkles,
  MessageSquareText,
  Award,
  TrendingUp,
  User,
  Settings,
  LogOut,
  ChevronRight,
  X,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const navigationItems = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, tip: 'Overview & readiness metrics' },
  { name: 'Resume Analyzer', path: '/resume-analyzer', icon: FileText, badge: 'AI', tip: 'PDF parsing & Gemini diagnostics' },
  { name: 'Resume Builder', path: '/resume-builder', icon: FileText, badge: 'ATS', tip: 'Build & export ATS PDF resume' },
  { name: 'Skill Gap Analysis', path: '/skill-gaps', icon: Target, tip: 'Compare skills vs role benchmarks' },
  { name: 'Career Explorer', path: '/career-recommendations', icon: Compass, tip: 'Explore ranked career matches' },
  { name: 'Learning Roadmap', path: '/course-recommendations', icon: GraduationCap, tip: 'Curated courses & certifications' },
  { name: 'AI Interview', path: '/interview-prep', icon: Sparkles, badge: 'New', tip: 'Practice AI mock interviews' },
  { name: 'AI Assistant', path: '/assistant', icon: MessageSquareText, badge: 'Gemini', tip: 'Ask coding & placement doubts' },
  { name: 'Readiness Score', path: '/readiness-score', icon: Award, tip: '5-factor job readiness audit' },
  { name: 'Progress Tracker', path: '/progress-tracker', icon: TrendingUp, tip: 'Track weekly learning velocity' },
];

const secondaryItems = [
  { name: 'Student Profile', path: '/profile', icon: User, tip: 'Academic profile & college details' },
  { name: 'Settings', path: '/settings', icon: Settings, tip: 'Security & account preferences' },
];

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleNavigate = (path) => {
    navigate(path);
    if (onClose) onClose();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-gradient-to-b from-[#14133B] via-[#111033] to-[#0B0A24] text-white flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } border-r border-white/10 shadow-2xl lg:shadow-none`}
      >
        {/* Brand Header */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#4F46E5] flex items-center justify-center text-white shadow-lg shadow-violet-600/35">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1">
                Career<span className="text-violet-300">X</span>
                <span className="text-[10px] font-semibold bg-violet-500/25 text-violet-200 px-1.5 py-0.5 rounded border border-violet-400/30">
                  AI
                </span>
              </span>
              <p className="text-[11px] text-violet-200/70">Dream • Prepare • Achieve</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          <div>
            <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-2">
              Core Modules
            </p>
            <nav className="space-y-1">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    className={`group/nav relative w-full cursor-pointer flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ease-out text-left ${
                      isActive
                        ? 'bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#6D28D9] text-white shadow-md shadow-[#792EFF]/35'
                        : 'text-slate-300 hover:bg-[#792EFF]/20 hover:text-white hover:translate-x-1 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover/nav:scale-110 ${
                          isActive ? 'text-white' : 'text-slate-400 group-hover/nav:text-violet-300'
                        }`}
                      />
                      <span className="truncate">{item.name}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider shrink-0 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#5420D6]/40 text-violet-200 border border-violet-500/30 group-hover/nav:bg-[#792EFF]/50'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    {item.tip && (
                      <span
                        role="tooltip"
                        className="pointer-events-none hidden lg:block absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-lg bg-[#14133B] border border-violet-400/30 px-2.5 py-1.5 text-[11px] font-medium text-violet-100 shadow-xl opacity-0 -translate-x-1 group-hover/nav:opacity-100 group-hover/nav:translate-x-0 transition-all duration-150"
                      >
                        {item.tip}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase mb-2">
              Preferences & Account
            </p>
            <nav className="space-y-1">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleNavigate('/admin')}
                  className={`group/nav relative w-full cursor-pointer flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ease-out text-left ${
                    location.pathname === '/admin'
                      ? 'bg-gradient-to-r from-[#5420D6] to-[#792EFF] text-white shadow-md shadow-[#792EFF]/35'
                      : 'text-amber-300 hover:bg-[#792EFF]/20 hover:text-white hover:translate-x-1'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 transition-transform duration-200 group-hover/nav:scale-110" />
                    <span>Admin Console</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-bold">
                    ADMIN
                  </span>
                </button>
              )}
              {secondaryItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNavigate(item.path)}
                    className={`group/nav relative w-full cursor-pointer flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ease-out text-left ${
                      isActive
                        ? 'bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#6D28D9] text-white shadow-md shadow-[#792EFF]/35'
                        : 'text-slate-300 hover:bg-[#792EFF]/20 hover:text-white hover:translate-x-1'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover/nav:scale-110 ${
                        isActive ? 'text-white' : 'text-slate-400 group-hover/nav:text-violet-300'
                      }`}
                    />
                    <span>{item.name}</span>
                    {item.tip && (
                      <span
                        role="tooltip"
                        className="pointer-events-none hidden lg:block absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-lg bg-[#14133B] border border-violet-400/30 px-2.5 py-1.5 text-[11px] font-medium text-violet-100 shadow-xl opacity-0 -translate-x-1 group-hover/nav:opacity-100 group-hover/nav:translate-x-0 transition-all duration-150"
                      >
                        {item.tip}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* User Profile & Logout Bottom Bar */}
        <div className="p-4 border-t border-white/10 bg-black/15">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10 mb-2.5">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#8B5CF6] to-[#4F46E5] flex items-center justify-center font-bold text-white text-sm shrink-0">
                {user?.full_name ? user.full_name[0].toUpperCase() : 'S'}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-medium text-white truncate">
                  {user?.full_name || 'Student User'}
                </p>
                <p className="text-xs text-violet-200/70 truncate">
                  {user?.major || 'Candidate'}
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-violet-100 hover:text-white bg-violet-600/20 hover:bg-violet-600/40 rounded-xl transition-colors border border-violet-400/25"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
