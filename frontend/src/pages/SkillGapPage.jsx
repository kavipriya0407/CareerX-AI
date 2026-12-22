import React, { useState, useEffect } from 'react';
import {
  Target,
  CheckCircle2,
  XCircle,
  ArrowRight,
  BookOpen,
  Sparkles,
  Plus,
  Trash2,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  HelpCircle,
  Award,
  Layers,
  Code2,
  Zap,
  Loader2
} from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Link } from 'react-router-dom';
import api, { notifyNotificationsUpdated } from '../services/api';

const SkillGapPage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overviewData, setOverviewData] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [mySkills, setMySkills] = useState([]);
  const [isAddingSkill, setIsAddingSkill] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Technical');
  const [newSkillProficiency, setNewSkillProficiency] = useState('Intermediate');
  const [skillActionLoading, setSkillActionLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  useEffect(() => {
    fetchSkillGapData();
  }, []);

  const fetchSkillGapData = async () => {
    setLoading(true);
    setError('');
    try {
      const [gapsRes, mySkillsRes] = await Promise.all([
        api.get('/skills/gaps'),
        api.get('/skills/my-skills')
      ]);

      const gaps = gapsRes.data;
      setOverviewData(gaps);
      setMySkills(mySkillsRes.data || []);

      if (gaps && gaps.ranked_careers && gaps.ranked_careers.length > 0) {
        // Maintain selection or default to top ranked career
        setSelectedRole((prev) => {
          if (!prev) return gaps.ranked_careers[0];
          const matched = gaps.ranked_careers.find((r) => r.role_slug === prev.role_slug);
          return matched || gaps.ranked_careers[0];
        });
      }
    } catch (err) {
      console.error('Failed to load skill gap analysis:', err);
      let msg = 'Failed to load skill gap diagnostics. Please ensure your backend is active.';
      if (err.response?.data?.detail) {
        msg = typeof err.response.data.detail === 'string'
          ? err.response.data.detail
          : err.response.data.detail[0]?.msg || msg;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;

    setSkillActionLoading(true);
    try {
      await api.post('/skills/my-skills', {
        name: newSkillName.trim(),
        category: newSkillCategory,
        proficiency: newSkillProficiency
      });
      setNewSkillName('');
      setIsAddingSkill(false);
      // Refresh gap calculations, skills, and notification bell
      await fetchSkillGapData();
      notifyNotificationsUpdated();
    } catch (err) {
      console.error('Failed to add skill:', err);
      alert(err.response?.data?.detail || 'Failed to add skill. Please try again.');
    } finally {
      setSkillActionLoading(false);
    }
  };

  const handleDeleteSkill = async (skillId) => {
    if (!window.confirm('Are you sure you want to remove this skill from your profile?')) return;
    try {
      await api.delete(`/skills/my-skills/${skillId}`);
      await fetchSkillGapData();
    } catch (err) {
      console.error('Failed to delete skill:', err);
      alert('Failed to remove skill.');
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await api.post('/skills/recalculate');
      setOverviewData(res.data);
      if (res.data?.ranked_careers?.length > 0) {
        setSelectedRole(res.data.ranked_careers[0]);
      }
    } catch (err) {
      console.error('Recalculation failed:', err);
    } finally {
      setRecalculating(false);
    }
  };

  const getBadgeVariant = (compatibility) => {
    switch (compatibility) {
      case 'Job Ready':
        return 'success';
      case 'Competitive':
        return 'violet';
      case 'Developing':
        return 'warning';
      default:
        return 'default';
    }
  };

  return (
    <div className="space-y-7">
      {/* Purple Hero Banner */}
      <div className="bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-[#5420D6]/20 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-13 h-13 p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <Target className="w-7 h-7 text-violet-100" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                AI-Powered Skill Gap Analysis
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Compare your verified resume and profile skills against industry benchmarks across 7 premier tech career roles.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="glass"
              size="sm"
              loading={recalculating}
              onClick={handleRecalculate}
              icon={RefreshCw}
            >
              Recalculate Gaps
            </Button>
            <Button
              variant="glass"
              size="sm"
              onClick={() => setIsAddingSkill(!isAddingSkill)}
              icon={Plus}
              className="bg-white text-[#5420D6] hover:bg-violet-50 border-white"
            >
              Add Skill
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Manual Skill Addition Form Modal/Card */}
      {isAddingSkill && (
        <Card className="p-6 border-2 border-violet-200 bg-violet-50/30">
          <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-violet-600" />
            Add a Verified Skill to Your Profile
          </h4>
          <form onSubmit={handleAddSkill} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Skill Name</label>
              <input
                type="text"
                placeholder="e.g. Docker, PyTorch, PostgreSQL, AWS"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
              >
                <option value="Technical">Technical</option>
                <option value="Framework">Framework</option>
                <option value="Tool">Tool / DevOps</option>
                <option value="Database">Database</option>
                <option value="Soft Skill">Soft Skill</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={skillActionLoading}
                className="w-full"
              >
                Save & Recalculate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddingSkill(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Summary KPI Cards */}
      {overviewData && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5 flex items-center gap-4 bg-white">
            <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Total Profile Skills</p>
              <h3 className="text-2xl font-black text-slate-900 mt-0.5">
                {overviewData.total_student_skills}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Resume & Manual Skills</p>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4 bg-white">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Top Career Compatibility</p>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5 truncate max-w-[180px]">
                {overviewData.top_career_match || 'No Match Yet'}
              </h3>
              <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                Highest Match Role
              </p>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4 bg-white">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Peak Readiness Score</p>
              <h3 className="text-2xl font-black text-indigo-600 mt-0.5">
                {Math.round(overviewData.highest_match_percentage)}%
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Industry Benchmark Match</p>
            </div>
          </Card>
        </div>
      )}

      {/* Role Selector Tabs (All 7 Careers Ranked) */}
      {overviewData?.ranked_careers && (
        <div className="space-y-3">
          {overviewData.total_student_skills === 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
              <span>
                <strong>No skills extracted yet.</strong> Upload your resume or add skills manually so role matches and missing-skill counts reflect your real background.
              </span>
              <Link to="/resume-analyzer" className="shrink-0">
                <Button variant="primary" size="sm">Upload Resume</Button>
              </Link>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <div className="text-xs font-semibold text-slate-500">
              Target Role Selector &amp; AI-Ranked Compatibility
            </div>
            <select
              aria-label="Choose target role"
              value={selectedRole?.role_slug || ''}
              onChange={(e) => {
                const match = overviewData.ranked_careers.find((r) => r.role_slug === e.target.value);
                if (match) setSelectedRole(match);
              }}
              className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              {overviewData.ranked_careers.map((r) => (
                <option key={r.role_slug} value={r.role_slug}>
                  {r.role_title} ({Math.round(r.match_percentage)}% match)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {overviewData.ranked_careers.map((role) => {
              const isSelected = selectedRole?.role_slug === role.role_slug;
              return (
                <button
                  key={role.role_id}
                  onClick={() => setSelectedRole(role)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 ${
                    isSelected
                      ? 'bg-violet-600 text-white shadow-md shadow-violet-200'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{role.role_title}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-violet-700'
                    }`}
                  >
                    {Math.round(role.match_percentage)}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <Card className="p-12 text-center text-slate-400 bg-white">
          <Loader2 className="w-8 h-8 mx-auto text-violet-600 animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-700">Evaluating Skill Gaps...</p>
          <p className="text-xs text-slate-400 mt-1">
            Analyzing student skills against industry requirements across 7 technology domains.
          </p>
        </Card>
      )}

      {/* Selected Career Detail View */}
      {!loading && selectedRole && (
        <div className="space-y-6">
          <Card className="p-6 bg-white shadow-sm border border-slate-200">
            {/* Header with Title and Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-3">
                  <h3 className="text-xl font-bold text-slate-900">{selectedRole.role_title}</h3>
                  <Badge variant={getBadgeVariant(selectedRole.compatibility_level)} size="md">
                    {selectedRole.compatibility_level} ({Math.round(selectedRole.match_percentage)}%)
                  </Badge>
                  <span className="text-xs text-slate-400 font-medium hidden md:inline">
                    Demand: <strong className="text-slate-700">{selectedRole.demand_level}</strong>
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 max-w-2xl">{selectedRole.description}</p>
              </div>

              <Link to="/course-recommendations">
                <Button variant="primary" size="sm" icon={BookOpen}>
                  Close Gap via Courses
                </Button>
              </Link>
            </div>

            {/* Match Percentage Progress Bar */}
            <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-violet-600" />
                  Skill Alignment Benchmark
                </span>
                <span>
                  {selectedRole.matched_skills_count} of {selectedRole.total_required_skills} Core Skills Matched ({Math.round(selectedRole.match_percentage)}%)
                </span>
              </div>
              <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-violet-600 to-indigo-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${selectedRole.match_percentage}%` }}
                />
              </div>
            </div>

            {/* 3 Columns: Existing, Missing, and Recommended Skills */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
              {/* Existing Skills */}
              <div className="p-5 rounded-xl bg-emerald-50/50 border border-emerald-100 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-emerald-800">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <h4 className="font-bold text-sm">Skills You Have ({selectedRole.existing_skills.length})</h4>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                      Verified
                    </span>
                  </div>

                  {selectedRole.existing_skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRole.existing_skills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-medium shadow-2xs"
                        >
                          ✓ {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No matching skills detected yet for this career.</p>
                  )}
                </div>
              </div>

              {/* Missing Skills */}
              <div className="p-5 rounded-xl bg-rose-50/50 border border-rose-100 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-rose-800">
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                      <h4 className="font-bold text-sm">Missing Skills ({selectedRole.missing_skills.length})</h4>
                    </div>
                    <span className="text-[10px] font-semibold text-rose-700 bg-rose-100/70 px-2 py-0.5 rounded-full">
                      Action Required
                    </span>
                  </div>

                  {selectedRole.missing_skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedRole.missing_skills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-800 font-medium shadow-2xs"
                        >
                          ✕ {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-600 font-medium">All core skills mastered!</p>
                  )}
                </div>
              </div>

              {/* Partially Matched / Top Recommendations */}
              <div className="p-5 rounded-xl bg-violet-50/50 border border-violet-100 flex flex-col justify-between md:col-span-2 lg:col-span-1">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-violet-800">
                      <Sparkles className="w-5 h-5 text-violet-600 shrink-0" />
                      <h4 className="font-bold text-sm">Recommended Next</h4>
                    </div>
                    <span className="text-[10px] font-semibold text-violet-700 bg-violet-100/70 px-2 py-0.5 rounded-full">
                      High Impact
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mb-3">
                    Mastering these top skills will yield the fastest percentage boost for this role:
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {selectedRole.recommended_skills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2.5 py-1 rounded-lg bg-violet-600 text-white font-medium shadow-2xs flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3 text-violet-200" />
                        {skill}
                      </span>
                    ))}
                  </div>

                  {selectedRole.partially_matched_skills && selectedRole.partially_matched_skills.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-violet-100 text-[11px] text-slate-500">
                      <strong>Foundational Context:</strong> You have related skills for{' '}
                      {selectedRole.partially_matched_skills.slice(0, 2).join(', ')}.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Strategic Advice */}
            <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                <strong>AI Gap Closure Roadmap:</strong> To transition into a{' '}
                <strong>{selectedRole.role_title}</strong> role, prioritize mastering{' '}
                <strong>{selectedRole.recommended_skills.slice(0, 2).join(' and ')}</strong>. This will advance your match rate from{' '}
                <strong>{Math.round(selectedRole.match_percentage)}%</strong> to approximately{' '}
                <strong>{Math.min(100, Math.round(selectedRole.match_percentage + 20))}%</strong>, qualifying you for recruiter screening thresholds.
              </div>
            </div>
          </Card>

          {/* Student Skills Profile Management Section */}
          <Card className="p-6 bg-white border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-violet-600" />
                  Your Active Skill Profile ({mySkills.length} Skills)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Extracted from your uploaded resume or manually added. Deleting or adding skills automatically recomputes career gaps.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsAddingSkill(true)}
                icon={Plus}
              >
                Add Skill
              </Button>
            </div>

            {mySkills.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                <Layers className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <span>No skills added yet. Upload a resume or add skills manually above.</span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {mySkills.map((s) => (
                  <div
                    key={s.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-medium hover:border-violet-300 transition-colors group"
                  >
                    <span>{s.name}</span>
                    <span className="text-[10px] text-slate-400">({s.category || 'Skill'})</span>
                    <button
                      onClick={() => handleDeleteSkill(s.id)}
                      className="text-slate-300 hover:text-rose-600 p-0.5 rounded transition-colors ml-1"
                      title="Remove skill"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default SkillGapPage;
