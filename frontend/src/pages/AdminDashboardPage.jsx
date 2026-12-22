import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  FileText,
  Compass,
  Sparkles,
  School,
  MessageSquare,
  Activity,
  Download,
  LogOut,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  Plus,
  Loader2,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { formatDateTimeIST } from '../utils/dateTime';

const TABS = [
  { id: 'overview', label: 'Overview', icon: ShieldCheck },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'resumes', label: 'Resume Analytics', icon: FileText },
  { id: 'careers', label: 'Career Analytics', icon: Compass },
  { id: 'gemini', label: 'Gemini Monitoring', icon: Sparkles },
  { id: 'colleges', label: 'College Directory', icon: School },
  { id: 'feedback', label: 'Feedback & Reports', icon: MessageSquare },
  { id: 'logs', label: 'Activity Logs', icon: Activity },
];

const AdminDashboardPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [resumesData, setResumesData] = useState({ resumes: [], ai_analyzed_count: 0 });
  const [careersData, setCareersData] = useState({ roles: [], top_student_skills: [] });
  const [geminiData, setGeminiData] = useState(null);
  const [colleges, setColleges] = useState([]);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [newCollege, setNewCollege] = useState({ name: '', short_name: '', city: '', state: '', country: 'India' });
  const [feedbackList, setFeedbackList] = useState([]);
  const [logs, setLogs] = useState([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    loadTabData(activeTab);
  }, [activeTab]);

  const loadTabData = async (tab) => {
    setLoading(true);
    try {
      if (tab === 'overview') {
        const res = await api.get('/admin/overview');
        setOverview(res.data);
      } else if (tab === 'users') {
        const res = await api.get('/admin/users', { params: { q: userSearch } });
        setUsers(res.data?.users || []);
      } else if (tab === 'resumes') {
        const res = await api.get('/admin/resumes');
        setResumesData(res.data || { resumes: [] });
      } else if (tab === 'careers') {
        const res = await api.get('/admin/careers');
        setCareersData(res.data || { roles: [], top_student_skills: [] });
      } else if (tab === 'gemini') {
        const res = await api.get('/admin/gemini-monitor');
        setGeminiData(res.data);
      } else if (tab === 'colleges') {
        const res = await api.get('/admin/colleges', { params: { q: collegeSearch } });
        setColleges(res.data?.colleges || []);
      } else if (tab === 'feedback') {
        const res = await api.get('/admin/feedback');
        setFeedbackList(res.data?.feedback || []);
      } else if (tab === 'logs') {
        const res = await api.get('/admin/activity-logs');
        setLogs(res.data?.logs || []);
      }
    } catch (err) {
      console.error('Admin fetch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleUserActive = async (u) => {
    try {
      await api.patch(`/admin/users/${u.id}`, { is_active: !u.is_active });
      setNotice(`Updated status for ${u.email}`);
      loadTabData('users');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update user.');
    }
  };

  const handleToggleUserRole = async (u) => {
    const nextRole = u.role === 'ADMIN' ? 'STUDENT' : 'ADMIN';
    try {
      await api.patch(`/admin/users/${u.id}`, { role: nextRole });
      setNotice(`Updated role for ${u.email} to ${nextRole}`);
      loadTabData('users');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update role.');
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete account ${u.email}? This action cannot be undone.`)) return;
    try {
      await api.delete(`/admin/users/${u.id}`);
      setNotice(`Deleted account ${u.email}`);
      loadTabData('users');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete user.');
    }
  };

  const handleVerifyCollege = async (col) => {
    try {
      await api.patch(`/admin/colleges/${col.id}`, { is_verified: !col.verified });
      setNotice(`${col.name} marked ${!col.verified ? 'Verified' : 'Unverified'}`);
      loadTabData('colleges');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update college.');
    }
  };

  const handleAddCollege = async (e) => {
    e.preventDefault();
    if (!newCollege.name.trim()) return;
    try {
      await api.post('/admin/colleges', { ...newCollege, is_verified: true });
      setNewCollege({ name: '', short_name: '', city: '', state: '', country: 'India' });
      setNotice('Added institution to directory.');
      loadTabData('colleges');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to add college.');
    }
  };

  const handleDeleteCollege = async (col) => {
    try {
      await api.delete(`/admin/colleges/${col.id}`);
      loadTabData('colleges');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to remove college.');
    }
  };

  const handleResolveFeedback = async (fb, nextStatus) => {
    try {
      await api.patch(`/admin/feedback/${fb.id}`, { status: nextStatus });
      loadTabData('feedback');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update feedback.');
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/admin/reports/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'careerx_admin_report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Failed to export CSV report.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F4FF] flex flex-col lg:flex-row">
      {/* Dark Navy Admin Sidebar — Permanently Sticky with Fixed Bottom Controls */}
      <aside className="w-full lg:w-72 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden bg-gradient-to-b from-[#14133B] via-[#111033] to-[#0B0A24] text-white flex flex-col shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 z-30">
        <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#792EFF] to-[#4361EE] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight">CareerX Admin</p>
              <p className="text-[11px] text-violet-200/70">Role: ADMIN Console</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-x-auto lg:overflow-y-auto flex lg:flex-col gap-1.5 lg:gap-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`cursor-pointer flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all duration-150 shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-[#5420D6] to-[#792EFF] text-white shadow-md'
                    : 'text-slate-300 hover:bg-[#792EFF]/20 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 bg-[#0B0A24]/95 space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="cursor-pointer w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-violet-100 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Student View
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/admin/login');
            }}
            className="cursor-pointer w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-rose-200 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
        <div className="bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {TABS.find((t) => t.id === activeTab)?.label}
            </h1>
            <p className="text-xs text-violet-100 mt-1">
              Signed in as {user?.email} • Full Platform Management &amp; Security Controls
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="glass" size="sm" icon={Download} onClick={handleExportCsv}>
              Export CSV Report
            </Button>
            <Button
              variant="glass"
              size="sm"
              icon={RefreshCw}
              onClick={() => loadTabData(activeTab)}
              className="bg-white text-[#5420D6] hover:bg-violet-50 border-white"
            >
              Refresh
            </Button>
          </div>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="underline">Dismiss</button>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-[#792EFF] animate-spin" />
            <p className="text-xs text-slate-500">Loading live database analytics...</p>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && overview && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Users', val: overview.total_users, sub: `${overview.active_students} active students`, tab: 'users', hint: 'Manage Users' },
                    { label: 'Resumes Analyzed', val: overview.total_resumes, sub: `Avg Score: ${overview.avg_resume_score}%`, tab: 'resumes', hint: 'View Resumes' },
                    { label: 'Avg Readiness', val: `${overview.avg_readiness_score}/100`, sub: `${overview.total_interviews} mock interviews`, tab: 'careers', hint: 'Career Analytics' },
                    { label: 'Directory & Feedback', val: `${overview.total_colleges} Colleges`, sub: `${overview.open_feedback} open feedback`, tab: overview.open_feedback > 0 ? 'feedback' : 'colleges', hint: 'Open Directory' },
                  ].map((k) => (
                    <Card
                      key={k.label}
                      hover
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveTab(k.tab)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveTab(k.tab);
                        }
                      }}
                      className="p-5 cursor-pointer hover:ring-2 hover:ring-[#792EFF]/35 transition-all"
                    >
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{k.label}</p>
                      <p className="text-2xl font-black text-[#14133B] mt-2">{k.val}</p>
                      <p className="text-xs text-slate-500 mt-1">{k.sub}</p>
                      <p className="text-[11px] font-semibold text-[#5420D6] mt-2.5">{k.hint} &rarr;</p>
                    </Card>
                  ))}
                </div>

                <Card className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-slate-900">Recent Administrative &amp; Platform Audit Logs</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('logs')}
                      className="text-xs font-semibold text-[#5420D6] hover:underline"
                    >
                      View All Logs &rarr;
                    </button>
                  </div>
                  {overview.recent_logs?.length === 0 ? (
                    <p className="text-xs text-slate-400">No platform activity logged yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {overview.recent_logs.map((log) => (
                        <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="violet" size="sm">{log.action}</Badge>
                              <span className="font-bold text-slate-900">{log.actor_name || 'User'}</span>
                              {log.actor_email && (
                                <span className="text-slate-500">({log.actor_email})</span>
                              )}
                            </div>
                            <p className="text-slate-700 mt-1">{log.details}</p>
                          </div>
                          <span className="text-slate-400 shrink-0">{formatDateTimeIST(log.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            )}

            {activeTab === 'users' && (
              <Card className="p-6 space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadTabData('users');
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by name, email, or college..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#792EFF]"
                    />
                  </div>
                  <Button type="submit" size="sm">Search</Button>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase">
                        <th className="py-2.5 pr-3">User</th>
                        <th className="py-2.5 pr-3">Role</th>
                        <th className="py-2.5 pr-3">College</th>
                        <th className="py-2.5 pr-3">Resumes / Skills</th>
                        <th className="py-2.5 pr-3">Readiness</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 pr-3">
                            <p className="font-bold text-slate-900">{u.full_name}</p>
                            <p className="text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3 pr-3">
                            <Badge variant={u.role === 'ADMIN' ? 'violet' : 'default'} size="sm">{u.role}</Badge>
                          </td>
                          <td className="py-3 pr-3 text-slate-600">{u.university || '—'}</td>
                          <td className="py-3 pr-3 text-slate-700">{u.resumes_count} / {u.skills_count}</td>
                          <td className="py-3 pr-3 font-semibold">{u.readiness_score != null ? `${u.readiness_score}/100` : 'Not Calculated'}</td>
                          <td className="py-3 pr-3">
                            <Badge variant={u.is_active ? 'success' : 'danger'} size="sm">
                              {u.is_active ? 'Active' : 'Disabled'}
                            </Badge>
                          </td>
                          <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleUserActive(u)}
                              className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold"
                            >
                              {u.is_active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleUserRole(u)}
                              className="px-2 py-1 rounded-lg border border-violet-200 text-[#5420D6] hover:bg-violet-50 font-semibold"
                            >
                              Make {u.role === 'ADMIN' ? 'STUDENT' : 'ADMIN'}
                            </button>
                            {u.id !== user?.id && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                title="Delete user"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {activeTab === 'resumes' && (
              <Card className="p-6">
                <h3 className="text-base font-bold text-slate-900 mb-4">
                  Uploaded Resumes ({resumesData.total_resumes} total · {resumesData.ai_analyzed_count} AI-diagnosed)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase">
                        <th className="py-2 pr-3">Filename</th>
                        <th className="py-2 pr-3">Student</th>
                        <th className="py-2 pr-3">Mode</th>
                        <th className="py-2 pr-3">Skills</th>
                        <th className="py-2 pr-3">Score</th>
                        <th className="py-2">Uploaded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {resumesData.resumes.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">{r.filename}</td>
                          <td className="py-2.5 pr-3 text-slate-600">{r.student_name} ({r.student_email})</td>
                          <td className="py-2.5 pr-3"><Badge variant="violet" size="sm">{r.analysis_mode}</Badge></td>
                          <td className="py-2.5 pr-3">{r.skills_count}</td>
                          <td className="py-2.5 pr-3 font-bold text-[#5420D6]">{r.readiness_score ?? '—'}%</td>
                          <td className="py-2.5 text-slate-400">{formatDateTimeIST(r.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {activeTab === 'careers' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 space-y-3">
                  <h3 className="text-base font-bold text-slate-900">Career Track Demand &amp; Avg Match</h3>
                  {careersData.roles.map((r) => (
                    <div key={r.role_slug} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{r.role_title}</p>
                        <p className="text-slate-500">Demand: {r.demand_level} · {r.evaluated_students} student evaluations</p>
                      </div>
                      <span className="text-sm font-black text-[#5420D6]">{r.avg_match_percentage}%</span>
                    </div>
                  ))}
                </Card>

                <Card className="p-6">
                  <h3 className="text-base font-bold text-slate-900 mb-3">Top Skills Across Students</h3>
                  <div className="flex flex-wrap gap-2">
                    {careersData.top_student_skills.map((sk) => (
                      <span key={sk.name} className="px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200 text-xs font-semibold text-[#5420D6]">
                        {sk.name} ({sk.count})
                      </span>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {activeTab === 'gemini' && geminiData && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Provider &amp; Model</p>
                  <p className="text-lg font-black text-slate-900 mt-1">{geminiData.provider.toUpperCase()} · {geminiData.model_name}</p>
                  <Badge variant={geminiData.api_key_configured ? 'success' : 'danger'} size="sm" className="mt-2">
                    {geminiData.api_key_configured ? 'API Key Configured' : 'API Key Missing'}
                  </Badge>
                </Card>
                <Card className="p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase">AI Resume Diagnostics</p>
                  <p className="text-2xl font-black text-[#5420D6] mt-1">{geminiData.ai_resume_diagnostics}</p>
                  <p className="text-xs text-slate-500 mt-1">Timeout: {geminiData.timeout_seconds}s</p>
                </Card>
                <Card className="p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Interview &amp; Course Sync</p>
                  <p className="text-2xl font-black text-slate-900 mt-1">{geminiData.interview_evaluations} Interviews</p>
                  <p className="text-xs text-slate-500 mt-1">{geminiData.course_recommendations_synced} roadmap items tracked</p>
                </Card>
              </div>
            )}

            {activeTab === 'colleges' && (
              <div className="space-y-5">
                <Card className="p-6">
                  <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#792EFF]" /> Add Institution to Directory
                  </h3>
                  <form onSubmit={handleAddCollege} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Full Institution Name"
                      value={newCollege.name}
                      onChange={(e) => setNewCollege({ ...newCollege, name: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Short Name (e.g. IITM)"
                      value={newCollege.short_name}
                      onChange={(e) => setNewCollege({ ...newCollege, short_name: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="City"
                      value={newCollege.city}
                      onChange={(e) => setNewCollege({ ...newCollege, city: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <Button type="submit" size="sm">Add Verified</Button>
                  </form>
                </Card>

                <Card className="p-6 space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={collegeSearch}
                      onChange={(e) => setCollegeSearch(e.target.value)}
                      placeholder="Filter colleges by name, city, or country..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <Button type="button" size="sm" onClick={() => loadTabData('colleges')}>Filter</Button>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {colleges.map((c) => (
                      <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{c.name} {c.short ? `(${c.short})` : ''}</p>
                          <p className="text-slate-500">{[c.city, c.state, c.country].filter(Boolean).join(', ')}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant={c.verified ? 'success' : 'warning'} size="sm">
                            {c.verified ? 'Verified' : 'Pending'}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleVerifyCollege(c)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-violet-50 font-semibold"
                          >
                            {c.verified ? 'Unverify' : 'Verify'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCollege(c)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {activeTab === 'feedback' && (
              <Card className="p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Student Feedback &amp; Reports</h3>
                {feedbackList.length === 0 ? (
                  <p className="text-xs text-slate-400">No feedback submissions yet.</p>
                ) : (
                  <div className="space-y-3">
                    {feedbackList.map((fb) => (
                      <div key={fb.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{fb.subject}</span>
                          <Badge variant={fb.status === 'Resolved' ? 'success' : 'warning'} size="sm">{fb.status}</Badge>
                        </div>
                        <p className="text-slate-600">{fb.message}</p>
                        <div className="flex items-center justify-between text-slate-400 pt-1">
                          <span>From: {fb.user_email || 'Student'} · {fb.category}</span>
                          {fb.status !== 'Resolved' && (
                            <button
                              type="button"
                              onClick={() => handleResolveFeedback(fb, 'Resolved')}
                              className="text-emerald-700 font-semibold hover:underline flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'logs' && (
              <Card className="p-6 space-y-3">
                <h3 className="text-base font-bold text-slate-900">System &amp; Admin Activity Logs</h3>
                {logs.length === 0 ? (
                  <p className="text-xs text-slate-400">No activity logs recorded yet.</p>
                ) : (
                  logs.map((l) => (
                    <div key={l.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <Badge variant="violet" size="sm">{l.action}</Badge>
                        <span className="ml-2 text-slate-800 font-medium">{l.details}</span>
                        <span className="ml-2 text-slate-400">by {l.actor_email}</span>
                      </div>
                      <span className="text-slate-400">{formatDateTimeIST(l.created_at)}</span>
                    </div>
                  ))
                )}
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default AdminDashboardPage;
