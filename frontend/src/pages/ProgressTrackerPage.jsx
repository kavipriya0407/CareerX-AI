import React, { useState, useEffect } from 'react';
import {
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  Target,
  Award,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import api from '../services/api';

const NEXT_STATUS = {
  Planned: 'In Progress',
  'In Progress': 'Completed',
  Completed: 'Planned',
};

const ProgressTrackerPage = () => {
  const [data, setData] = useState(null);
  const [skills, setSkills] = useState([]);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Backend');
  const [newSkillStatus, setNewSkillStatus] = useState('In Progress');
  const [newSkillHours, setNewSkillHours] = useState('1.5');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProgress();
  }, []);

  const fetchProgress = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/progress');
      setData(res.data);
      setSkills(res.data?.items || []);
    } catch (err) {
      console.error('Failed to load progress tracking:', err);
      setError(
        err.response?.data?.detail ||
          'Failed to load learning progress. Please ensure your backend is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      await api.post('/progress', {
        skill_name: newSkillName.trim(),
        category: newSkillCategory,
        status: newSkillStatus,
        hours_spent: parseFloat(newSkillHours) || 0,
      });
      setNewSkillName('');
      setNewSkillHours('1.5');
      await fetchProgress();
    } catch (err) {
      console.error('Failed to add tracked skill:', err);
      setError(err.response?.data?.detail || 'Failed to save tracked skill.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSkillStatus = async (item) => {
    const nextStatus = NEXT_STATUS[item.status] || 'Completed';
    setBusyId(item.id);
    try {
      await api.patch(`/progress/${item.id}`, { status: nextStatus });
      await fetchProgress();
    } catch (err) {
      console.error('Failed to update progress status:', err);
      alert(err.response?.data?.detail || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLogExtraHour = async (item) => {
    setBusyId(item.id);
    try {
      await api.patch(`/progress/${item.id}`, {
        hours_spent: Number((Number(item.hours_spent || 0) + 1.0).toFixed(1)),
      });
      await fetchProgress();
    } catch (err) {
      console.error('Failed to log study hour:', err);
    } finally {
      setBusyId(null);
    }
  };

  const deleteSkill = async (id) => {
    setBusyId(id);
    try {
      await api.delete(`/progress/${id}`);
      await fetchProgress();
    } catch (err) {
      console.error('Failed to delete tracked skill:', err);
      alert('Failed to delete tracked skill.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] space-y-4">
        <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800">Loading Learning Velocity</h3>
          <p className="text-xs text-slate-500 mt-1">
            Fetching your persisted study hours and skill milestones...
          </p>
        </div>
      </div>
    );
  }

  const weeklyVelocity = data?.velocity || [];
  const completedCount = data?.completed_skills || 0;
  const totalCount = data?.total_skills || 0;
  const weeklyHours = data?.weekly_hours ?? 0;
  const totalHours = data?.total_hours ?? 0;
  const milestonePct = Math.round(data?.monthly_milestone_pct || 0);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Skill Development & Learning Velocity Tracker
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Monitor daily skill completions, study hours, and continuous progress saved to your account.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top Velocity & Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Skills Mastered
            </span>
            <Target className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{completedCount}</p>
          <p className="text-xs text-slate-500 mt-1">out of {totalCount} tracked skills</p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Study Hours (Last 7 Days)
            </span>
            <Clock className="w-5 h-5 text-violet-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{weeklyHours} hrs</p>
          <p className="text-xs text-slate-500 mt-1">{totalHours} total hrs logged overall</p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Milestone Completion
            </span>
            <Award className="w-5 h-5 text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{milestonePct}%</p>
          <p className="text-xs text-slate-500 mt-1">Weighted completion across tracked items</p>
        </Card>
      </div>

      {/* Weekly Velocity Chart */}
      <Card className="p-6">
        <h3 className="text-base font-bold text-slate-900 mb-4">
          7-Day Study Hours & Daily Distribution
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyVelocity} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderRadius: '12px',
                  color: '#ffffff',
                  border: 'none',
                }}
              />
              <Bar dataKey="hours" name="Hours Dedicated" fill="#7c3aed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Add New Skill Form */}
      <Card className="p-6">
        <h3 className="text-base font-bold text-slate-900 mb-4">Log Skill or Study Session</h3>
        <form onSubmit={handleAddSkill} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            required
            placeholder="e.g. Pytest Integration Tests"
            value={newSkillName}
            onChange={(e) => setNewSkillName(e.target.value)}
            className="sm:col-span-5 px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
          />
          <select
            value={newSkillCategory}
            onChange={(e) => setNewSkillCategory(e.target.value)}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm bg-white"
          >
            <option value="Backend">Backend</option>
            <option value="Frontend">Frontend</option>
            <option value="AI/ML">AI / ML</option>
            <option value="Database">Database</option>
            <option value="DevOps">DevOps</option>
          </select>
          <select
            value={newSkillStatus}
            onChange={(e) => setNewSkillStatus(e.target.value)}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm bg-white"
          >
            <option value="Planned">Planned</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
          <input
            type="number"
            min="0"
            max="24"
            step="0.5"
            value={newSkillHours}
            onChange={(e) => setNewSkillHours(e.target.value)}
            placeholder="Hours"
            className="sm:col-span-1 px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
            title="Study hours"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={submitting}
            icon={Plus}
            className="sm:col-span-2"
          >
            Log Skill
          </Button>
        </form>
      </Card>

      {/* Skills Table / List */}
      <Card className="p-6">
        <h3 className="text-base font-bold text-slate-900 mb-4">
          Tracked Skills Inventory ({skills.length})
        </h3>
        {skills.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            No learning items logged yet. Add a skill above to start tracking your velocity!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {skills.map((s) => (
              <div key={s.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => toggleSkillStatus(s)}
                    disabled={busyId === s.id}
                    className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                      s.status === 'Completed'
                        ? 'bg-emerald-600 text-white'
                        : s.status === 'In Progress'
                        ? 'bg-violet-100 border border-violet-400 text-violet-700'
                        : 'border border-slate-300 hover:border-violet-500'
                    }`}
                    title="Click to cycle status: Planned → In Progress → Completed"
                  >
                    {s.status === 'Completed' && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        s.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {s.skill_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {s.category} • {s.hours_spent || 0} hrs logged • {s.logged_date || ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center">
                  <button
                    onClick={() => handleLogExtraHour(s)}
                    disabled={busyId === s.id}
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-slate-100 hover:bg-violet-50 text-slate-600 hover:text-violet-700 transition-colors"
                    title="Log +1.0 study hour"
                  >
                    +1h
                  </button>
                  <button
                    onClick={() => toggleSkillStatus(s)}
                    disabled={busyId === s.id}
                    className="cursor-pointer"
                  >
                    <Badge
                      variant={
                        s.status === 'Completed'
                          ? 'success'
                          : s.status === 'In Progress'
                          ? 'violet'
                          : 'default'
                      }
                      size="sm"
                    >
                      {s.status}
                    </Badge>
                  </button>
                  <button
                    onClick={() => deleteSkill(s.id)}
                    disabled={busyId === s.id}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export default ProgressTrackerPage;
