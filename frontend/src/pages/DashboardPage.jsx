import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Target,
  GraduationCap,
  Sparkles,
  Award,
  ArrowRight,
  Clock,
  AlertTriangle,
  UploadCloud,
  ChevronRight,
  Loader2,
  AlertCircle,
  TrendingUp,
  MessageSquareText,
  PenSquare,
  Play,
  Trophy,
  Rocket,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import Card from '../components/Card';
import StatCard from '../components/StatCard';
import Badge from '../components/Badge';
import Button from '../components/Button';
import api from '../services/api';
import { formatRelativeTime, formatDateTimeIST } from '../utils/dateTime';

const ACTIVITY_STYLE = {
  resume: { icon: FileText, iconBg: 'bg-blue-50 text-blue-600' },
  course: { icon: GraduationCap, iconBg: 'bg-emerald-50 text-emerald-600' },
  interview: { icon: Sparkles, iconBg: 'bg-violet-50 text-violet-600' },
  skill: { icon: Target, iconBg: 'bg-amber-50 text-amber-600' },
  progress: { icon: TrendingUp, iconBg: 'bg-sky-50 text-sky-600' },
};

const DashboardPage = () => {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeModal, setActiveModal] = useState(null); // 'resume' | 'readiness' | 'skills' | 'gaps'
  const [modalLoading, setModalLoading] = useState(false);
  const [modalDetail, setModalDetail] = useState(null);

  const openStatModal = async (type) => {
    setActiveModal(type);
    setModalDetail(null);
    setModalLoading(true);
    try {
      if (type === 'resume' && overview?.resume_status?.latest_resume_id) {
        const res = await api.get(`/resume/${overview.resume_status.latest_resume_id}`);
        setModalDetail(res.data);
      } else if (type === 'skills') {
        const res = await api.get('/skills/my-skills');
        setModalDetail(res.data || []);
      } else if (type === 'gaps') {
        const res = await api.get('/skills/gaps');
        setModalDetail(res.data);
      } else if (type === 'readiness') {
        setModalDetail(overview);
      }
    } catch (err) {
      console.error('Failed to load card detail:', err);
    } finally {
      setModalLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/overview');
      setOverview(res.data);
    } catch (err) {
      console.error('Failed to load dashboard overview:', err);
      setError(
        err.response?.data?.detail ||
          'Failed to load dashboard analytics. Please ensure your backend is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[440px] space-y-4">
        <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800">Loading Career Intelligence</h3>
          <p className="text-xs text-slate-500 mt-1">
            Aggregating your readiness score, skill matches, resume status, and learning velocity...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="space-y-2">
          <p className="text-sm font-semibold">{error}</p>
          <Button variant="outline" size="sm" onClick={fetchDashboard}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const readinessScore = Math.round(overview?.readiness_score || 0);
  const dataCoveragePct = overview?.data_coverage_pct ?? 0;
  const resumeStatus = overview?.resume_status || {};
  const resumeScore = resumeStatus?.latest_resume_score != null ? Math.round(resumeStatus.latest_resume_score) : null;
  const totalSkills = overview?.total_skills_identified || 0;
  const missingCount = overview?.missing_skills_count || 0;
  const velocityChart = overview?.velocity_chart || [];
  const criteria = overview?.criteria || [];
  const recommendedRoles = overview?.recommended_roles || [];
  const recentActivities = overview?.recent_activities || [];
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : 'Student';
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const hasCalculatedReadiness = Boolean(resumeStatus.has_resume) && dataCoveragePct > 0;
  const ringProgress = hasCalculatedReadiness ? Math.min(100, Math.max(0, readinessScore)) : 0;
  const ringDashOffset = ringCircumference * (1 - ringProgress / 100);

  return (
    <div className="space-y-6">
      {/* 1. Purple Welcome Banner */}
      <div className="bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-[#5420D6]/20 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-gradient-to-l from-white/10 to-transparent pointer-events-none" />
        <div className="absolute -right-8 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center font-bold text-xl text-white shadow-lg shrink-0">
              {user?.full_name ? user.full_name[0].toUpperCase() : 'S'}
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Welcome back, {firstName}
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                {[
                  user?.major,
                  user?.university,
                  user?.graduation_year ? `Class of ${user.graduation_year}` : null,
                ]
                  .filter(Boolean)
                  .join(' • ') || "Let's build your dream career together!"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/career-recommendations">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-sm text-xs font-semibold text-white transition-colors">
                <Rocket className="w-3.5 h-3.5 text-violet-200" />
                Career Growth Journey
              </span>
            </Link>
            <Link to="/resume-analyzer">
              <Button variant="glass" size="sm" icon={UploadCloud}>
                {resumeStatus.has_resume ? 'Upload Resume' : 'Analyze Resume'}
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Career Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Resume Score"
          value={resumeScore != null ? `${resumeScore}%` : 'No Resume'}
          subtitle={resumeStatus.has_resume ? resumeStatus.latest_filename : 'Upload PDF to evaluate'}
          badgeText={resumeStatus.has_resume ? resumeStatus.analysis_mode : 'Pending'}
          isPositive={(resumeScore || 0) >= 60}
          icon={FileText}
          iconColor="text-violet-600"
          iconBg="bg-violet-50"
          onClick={() => openStatModal('resume')}
          actionHint="View breakdown"
        />

        <StatCard
          title="Readiness Score"
          value={hasCalculatedReadiness ? `${readinessScore} / 100` : 'Not Calculated'}
          subtitle={hasCalculatedReadiness ? (overview?.status_tier || 'Audit Score') : 'Upload a resume to calculate'}
          badgeText={hasCalculatedReadiness ? `${dataCoveragePct}% Coverage` : 'Resume Required'}
          isPositive={readinessScore >= 60}
          icon={Trophy}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
          onClick={() => openStatModal('readiness')}
          actionHint="View 5-factor audit"
        />

        <StatCard
          title="Skills Identified"
          value={`${totalSkills}`}
          subtitle="Synced from resume & profile"
          badgeText={totalSkills > 0 ? 'Verified' : 'Add Skills'}
          isPositive={totalSkills > 0}
          icon={Target}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          onClick={() => openStatModal('skills')}
          actionHint="Inspect verified skills"
        />

        <StatCard
          title="Skill Gaps"
          value={overview?.top_target_role ? `${missingCount}` : totalSkills === 0 ? 'No Data' : `${missingCount}`}
          subtitle={overview?.top_target_role ? `For ${overview.top_target_role}` : 'Upload resume to detect'}
          badgeText={overview?.top_target_role ? 'Actionable' : 'Pending'}
          isPositive={Boolean(overview?.top_target_role) && missingCount <= 3}
          icon={AlertTriangle}
          iconColor="text-indigo-600"
          iconBg="bg-indigo-50"
          onClick={() => openStatModal('gaps')}
          actionHint="View missing skills"
        />
      </div>

      {/* 3. Circular Progress Indicator & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6 flex flex-col items-center justify-center text-center">
          <div className="w-full flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Your Progress</h3>
            <Link to="/readiness-score" className="text-xs font-semibold text-violet-600 hover:underline">
              Full Audit
            </Link>
          </div>

          <div className="relative w-36 h-36 flex items-center justify-center my-1">
            <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
              <defs>
                <linearGradient id="dashProgressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="100%" stopColor="#2DD4BF" />
                </linearGradient>
              </defs>
              <circle
                cx="70"
                cy="70"
                r={ringRadius}
                fill="none"
                stroke="#EDE9FE"
                strokeWidth="12"
              />
              <circle
                cx="70"
                cy="70"
                r={ringRadius}
                fill="none"
                stroke="url(#dashProgressGrad)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-[#14133B]">
                {hasCalculatedReadiness ? `${readinessScore}%` : '—'}
              </span>
            </div>
          </div>

          <p className="text-sm font-bold text-slate-900 mt-2">
            {hasCalculatedReadiness ? overview?.status_tier || 'On Track!' : 'Not Calculated'}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-xs">
            {hasCalculatedReadiness
              ? 'Keep going to reach your dream job!'
              : 'Upload your resume to unlock your live career readiness score.'}
          </p>
        </Card>

        <Card className="lg:col-span-7 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {[
                { label: 'Analyze Resume', to: '/resume-analyzer', icon: FileText, bg: 'bg-violet-50 text-violet-700 border-violet-200/80' },
                { label: 'Get AI Guidance', to: '/assistant', icon: MessageSquareText, bg: 'bg-indigo-50 text-indigo-700 border-indigo-200/80' },
                { label: 'Build Resume', to: '/resume-builder', icon: PenSquare, bg: 'bg-purple-50 text-purple-700 border-purple-200/80' },
                { label: 'Practice Interview', to: '/interview-prep', icon: Play, bg: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80' },
              ].map((action) => {
                const ActionIcon = action.icon;
                return (
                  <Link
                    key={action.to}
                    to={action.to}
                    className={`group rounded-2xl border p-4 flex flex-col items-center justify-center text-center gap-2.5 transition-all hover:-translate-y-0.5 hover:shadow-md ${action.bg}`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
                      <ActionIcon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold leading-tight text-slate-800">{action.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Motivation Banner */}
          <div className="mt-5 p-4 rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#6D28D9] to-[#7C3AED] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <p className="text-sm font-bold">
                  {readinessScore >= 65 ? "You're doing great!" : 'Build your momentum!'}
                </p>
                <p className="text-xs text-violet-100">
                  {overview?.next_priority
                    ? overview.next_priority.slice(0, 95) + (overview.next_priority.length > 95 ? '...' : '')
                    : 'Keep up the good work and achieve your goals.'}
                </p>
              </div>
            </div>
            <Link to="/readiness-score" className="shrink-0">
              <Button variant="glass" size="sm" icon={ArrowRight} className="bg-white text-violet-700 hover:bg-violet-50 border-white">
                View Details
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* 3. Skill Development Chart & Readiness Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                  Skill Development Velocity
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Completed vs in-progress tracked skills over the last 6 weeks ({overview?.weekly_hours || 0} hrs this week)
                </p>
              </div>
              <Link to="/progress-tracker">
                <Button variant="ghost" size="sm" icon={ChevronRight}>
                  View Analytics
                </Button>
              </Link>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={velocityChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorInProgress" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderRadius: '12px',
                      color: '#ffffff',
                      border: 'none',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Skills Mastered"
                    stroke="#7c3aed"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorCompleted)"
                  />
                  <Area
                    type="monotone"
                    dataKey="in_progress"
                    name="In Progress"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorInProgress)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-violet-600"></span>
                  Skills Mastered
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400"></span>
                  Currently Learning
                </span>
              </div>
              <span className="font-medium text-slate-600">
                {overview?.completed_progress_skills || 0} Tracked Mastered
              </span>
            </div>
          </Card>
        </div>

        {/* Explainable Readiness Breakdown */}
        <div>
          <Card className="p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-900">Score Breakdown</h3>
                <Link to="/readiness-score" className="text-xs text-violet-600 font-semibold hover:underline">
                  Full Audit
                </Link>
              </div>

              <div className="space-y-4">
                {criteria.map((item, idx) => {
                  const hasItemData = item.has_data !== false && item.score !== null && item.score !== undefined;
                  return (
                    <div key={idx}>
                      <div className="flex items-center justify-between text-xs font-medium mb-1">
                        <span className="text-slate-700">
                          {item.category} <span className="text-slate-400">({item.weight})</span>
                        </span>
                        <span className={hasItemData ? 'text-slate-900 font-bold' : 'text-slate-400 font-medium'}>
                          {hasItemData ? `${Math.round(item.score)}%` : 'Not Enough Data'}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${hasItemData ? 'bg-violet-600' : 'bg-slate-200'}`}
                          style={{ width: `${hasItemData ? item.score : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 pt-4 bg-violet-50/50 p-3.5 rounded-xl border border-violet-100">
              <p className="text-xs text-violet-900 leading-relaxed">
                <strong>Next Priority:</strong> {overview?.next_priority}
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* 4. Recommended Job Roles & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                  Target Role Compatibility
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Top career tracks ranked live from your skill profile
                </p>
              </div>
              <Link to="/career-recommendations">
                <Button variant="ghost" size="sm" icon={ChevronRight}>
                  Explore All Roles
                </Button>
              </Link>
            </div>

            <div className="space-y-3.5">
              {recommendedRoles.map((role) => (
                <div
                  key={role.role_slug}
                  className="p-4 rounded-xl border border-slate-100 hover:border-violet-200 hover:bg-violet-50/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-slate-900 text-sm">{role.role_title}</h4>
                      <Badge variant={role.match_percentage >= 80 ? 'success' : 'violet'} size="sm">
                        {role.compatibility_level}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {role.skills_needed.length > 0 ? (
                        <>
                          Priority gaps:{' '}
                          <span className="text-slate-700 font-medium">
                            {role.skills_needed.join(', ')}
                          </span>
                        </>
                      ) : (
                        'All core required skills matched!'
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <div className="text-right">
                      <span className="text-base font-extrabold text-violet-700">
                        {Math.round(role.match_percentage)}%
                      </span>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                        Match
                      </p>
                    </div>
                    <Link to="/skill-gaps">
                      <button className="p-2 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-white border border-slate-200">
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Recent Activity Stream */}
        <div>
          <Card className="p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-slate-900">Recent Milestones</h3>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>

              {recentActivities.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                  <p>No activity recorded yet.</p>
                  <p>Upload a resume, practice an interview, or log a skill to start building your timeline.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recentActivities.map((act) => {
                    const style = ACTIVITY_STYLE[act.activity_type] || ACTIVITY_STYLE.skill;
                    const Icon = style.icon;
                    return (
                      <div key={act.id} className="flex items-start gap-3">
                        <div className={`p-2 rounded-xl shrink-0 ${style.iconBg}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-xs font-medium text-slate-800 leading-snug">
                            {act.title}
                          </p>
                          <span
                            className="text-[11px] text-slate-400 mt-0.5 block"
                            title={formatDateTimeIST(act.timestamp)}
                          >
                            {formatRelativeTime(act.timestamp)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <Link to="/progress-tracker" className="w-full">
                <Button variant="outline" size="sm" className="w-full text-xs" icon={ArrowRight}>
                  View Complete Activity Log
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Interactive Stat Card Detail Modal */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-violet-100 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-[#14133B]">
                {activeModal === 'resume' && 'Resume Score Breakdown'}
                {activeModal === 'readiness' && 'Career Readiness Audit'}
                {activeModal === 'skills' && `Verified Skills (${totalSkills})`}
                {activeModal === 'gaps' && 'Skill Gap & Improvement Plan'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-7 h-7 text-[#792EFF] animate-spin" />
                <p className="text-xs text-slate-500">Fetching live user data...</p>
              </div>
            ) : (
              <>
                {activeModal === 'resume' && (
                  modalDetail ? (
                    <div className="space-y-4 text-xs">
                      <div className="p-4 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900">{modalDetail.filename}</p>
                          <p className="text-slate-600 mt-0.5">
                            {modalDetail.structured_analysis?.explainable_score?.rationale || 'Parsed and scored from your latest resume.'}
                          </p>
                        </div>
                        <span className="text-2xl font-black text-[#5420D6] shrink-0 ml-4">
                          {Math.round(modalDetail.readiness_score || 0)}%
                        </span>
                      </div>
                      {modalDetail.structured_analysis?.explainable_score?.breakdown && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {Object.entries(modalDetail.structured_analysis.explainable_score.breakdown).map(([k, v]) => (
                            <div key={k} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                              <p className="text-[11px] text-slate-500 capitalize">{k.replace('_', ' ')}</p>
                              <p className="text-base font-black text-slate-900 mt-0.5">{Math.round(Number(v || 0))}%</p>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-end">
                        <Link to="/resume-analyzer" onClick={() => setActiveModal(null)}>
                          <Button size="sm" icon={ArrowRight}>Open Resume Analyzer</Button>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-sm text-slate-600">No resume uploaded yet.</p>
                      <Link to="/resume-analyzer" onClick={() => setActiveModal(null)}>
                        <Button size="sm">Upload PDF Resume</Button>
                      </Link>
                    </div>
                  )
                )}

                {activeModal === 'readiness' && (
                  <div className="space-y-3 text-xs">
                    {criteria.map((c, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>{c.category} ({c.weight})</span>
                          <span className="text-[#5420D6]">
                            {c.has_data && c.score != null ? `${Math.round(c.score)}% (+${Number(c.weighted_contribution || 0).toFixed(1)} pts)` : 'Not Enough Data'}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-1">{c.details}</p>
                      </div>
                    ))}
                    <div className="flex justify-end pt-2">
                      <Link to="/readiness-score" onClick={() => setActiveModal(null)}>
                        <Button size="sm" icon={ArrowRight}>Open Full Readiness Audit</Button>
                      </Link>
                    </div>
                  </div>
                )}

                {activeModal === 'skills' && (
                  <div className="space-y-4 text-xs">
                    {Array.isArray(modalDetail) && modalDetail.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {modalDetail.map((sk) => (
                          <span key={sk.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200 text-[#5420D6] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            {sk.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500">No skills recorded yet. Upload a resume or add skills manually.</p>
                    )}
                    <div className="flex justify-end">
                      <Link to="/skill-gaps" onClick={() => setActiveModal(null)}>
                        <Button size="sm" icon={ArrowRight}>Manage Skills</Button>
                      </Link>
                    </div>
                  </div>
                )}

                {activeModal === 'gaps' && (
                  <div className="space-y-4 text-xs">
                    {modalDetail?.ranked_careers?.length > 0 ? (
                      (() => {
                        const topRole = modalDetail.ranked_careers[0];
                        return (
                          <>
                            <div className="p-4 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-between">
                              <div>
                                <p className="font-bold text-slate-900">Top Match: {topRole.role_title}</p>
                                <p className="text-slate-600 mt-0.5">
                                  Matched {topRole.matched_skills_count} of {topRole.total_required_skills} required skills
                                </p>
                              </div>
                              <span className="text-xl font-black text-[#5420D6]">{Math.round(topRole.match_percentage)}%</span>
                            </div>
                            <div>
                              <p className="font-bold text-slate-800 mb-2">Missing Skills to Prioritize:</p>
                              <div className="flex flex-wrap gap-2">
                                {(topRole.missing_skills || []).map((ms) => (
                                  <span key={ms} className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                                    {ms}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <p className="text-slate-500">Upload a resume to detect role-specific skill gaps.</p>
                    )}
                    <div className="flex justify-end">
                      <Link to="/course-recommendations" onClick={() => setActiveModal(null)}>
                        <Button size="sm" icon={ArrowRight}>View Recommended Courses</Button>
                      </Link>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
