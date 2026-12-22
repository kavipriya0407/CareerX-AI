import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Info,
  RefreshCw,
  Loader2,
  AlertCircle,
  Sparkles,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import api from '../services/api';
import { formatDateIST, formatDateTimeIST } from '../utils/dateTime';

const TARGET_ROLE_OPTIONS = [
  { slug: '', label: 'Auto (Best Resume Match)' },
  { slug: 'python-developer', label: 'Python Developer' },
  { slug: 'java-developer', label: 'Java Developer' },
  { slug: 'data-analyst', label: 'Data Analyst' },
  { slug: 'data-scientist', label: 'Data Scientist' },
  { slug: 'machine-learning-engineer', label: 'Machine Learning Engineer' },
  { slug: 'full-stack-developer', label: 'Full Stack Developer' },
  { slug: 'ai-engineer', label: 'AI Engineer' },
];

const CRITERION_LINKS = {
  'Technical Skills Alignment': { to: '/skill-gaps', label: 'Manage Skills' },
  'Project Experience & Scope': { to: '/resume-analyzer', label: 'Upload Resume' },
  'Education & Coursework': { to: '/profile', label: 'Update Profile' },
  'Verified Certifications & Proof': { to: '/course-recommendations', label: 'Learning Roadmap' },
  'Interview Readiness & Practice': { to: '/interview-prep', label: 'Practice Interview' },
};

const ReadinessScorePage = () => {
  const [data, setData] = useState(null);
  const [targetRole, setTargetRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchReadiness(targetRole);
  }, [targetRole]);

  const fetchReadiness = async (roleOverride = targetRole) => {
    setLoading(true);
    setError('');
    try {
      const params = roleOverride ? { target_role: roleOverride } : {};
      const res = await api.get('/career/readiness', { params });
      setData(res.data);
    } catch (err) {
      console.error('Failed to load readiness audit:', err);
      setError(
        err.response?.data?.detail ||
          'Failed to load job readiness score. Please ensure your backend is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError('');
    try {
      const params = targetRole ? { target_role: targetRole } : {};
      const res = await api.post('/career/readiness/recalculate', null, { params });
      setData(res.data);
    } catch (err) {
      console.error('Failed to recalculate readiness score:', err);
      setError(err.response?.data?.detail || 'Recalculation failed.');
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] space-y-4">
        <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800">Auditing Job Readiness Score</h3>
          <p className="text-xs text-slate-500 mt-1">
            Aggregating skills, resume projects, education, courses, and interview practice...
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
          <Button variant="outline" size="sm" onClick={fetchReadiness}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const overallScore = Number(data?.overall_score || 0);
  const dataCoveragePct = data?.data_coverage_pct ?? 0;
  const evaluatedCount = data?.evaluated_criteria_count ?? 0;
  const totalCount = data?.total_criteria_count ?? 5;
  const hasAnyData = dataCoveragePct > 0;
  const criteriaList = data?.criteria || [];
  const historyList = data?.score_history || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Explainable Job Readiness Dashboard
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Transparent, weighted readiness metrics computed live from your database profile, resume, courses, and interview practice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select target role for readiness"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            {TARGET_ROLE_OPTIONS.map((opt) => (
              <option key={opt.slug || 'auto'} value={opt.slug}>
                {opt.label}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRecalculate}
            loading={recalculating}
            icon={RefreshCw}
          >
            Recalculate Audit
          </Button>
        </div>
      </div>

      {/* Main Score Hero */}
      <div className="bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#7C3AED] rounded-2xl p-8 text-white flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl shadow-violet-900/15">
        <div className="space-y-2 text-center md:text-left">
          <Badge variant="violet" size="sm">
            Explainable Audit Model • {data?.top_target_role || 'Target Role Pending'}
          </Badge>
          <h3 className="text-3xl font-extrabold tracking-tight">Overall Readiness Score</h3>
          <p className="text-sm text-slate-300 max-w-xl">
            Weighted across 5 dimensions (35% Skills · 25% Projects · 15% Education · 15% Certifications · 10% Interview) strictly from your real saved data.
          </p>
          <p className="text-xs text-violet-300 font-semibold pt-1">
            Data Coverage: {evaluatedCount} / {totalCount} criteria evaluated ({dataCoveragePct}% of total weight)
          </p>
        </div>

        <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 min-w-[210px]">
          {hasAnyData ? (
            <>
              <span className="text-6xl font-black tracking-tight text-white">
                {Math.round(overallScore)}
              </span>
              <span className="text-xs text-violet-300 font-semibold uppercase tracking-wider mt-1">
                out of 100 pts ({dataCoveragePct}% evaluated)
              </span>
            </>
          ) : (
            <span className="text-lg font-extrabold tracking-tight text-white text-center py-3">
              Not Enough Data
            </span>
          )}
          <span className="mt-3 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            {data?.status_tier || 'Not Enough Data'}
          </span>
        </div>
      </div>

      {/* Next Priority Callout */}
      {data?.next_priority && (
        <div className="p-4 rounded-xl bg-violet-50 border border-violet-200 flex items-start gap-3 text-violet-900 text-xs leading-relaxed">
          <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-violet-600" />
          <div>
            <strong>Highest-Impact Next Action:</strong> {data.next_priority}
          </div>
        </div>
      )}

      {/* Mandatory Transparent Disclaimer */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-800 text-xs leading-relaxed">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <div>
          <strong>Transparency Notice:</strong> {data?.disclaimer}
        </div>
      </div>

      {/* Criteria Breakdown Cards */}
      <Card className="p-6">
        <h3 className="text-lg font-bold text-slate-900 mb-6">
          Evaluation Criteria & Weight Breakdown
        </h3>

        <div className="space-y-6">
          {criteriaList.map((crit, idx) => {
            const hasCritData = crit.has_data && crit.score !== null && crit.score !== undefined;
            const contribution = Number(crit.weighted_contribution || 0).toFixed(1);
            return (
              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">{crit.category}</span>
                    <span className="text-xs font-semibold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                      Weight: {crit.weight}
                    </span>
                    <span className="text-[11px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded border border-violet-200">
                      {hasCritData
                        ? `${Math.round(crit.score)}% × ${crit.weight} = +${contribution} pts`
                        : `+0.0 / ${crit.weight_pct} pts`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-black ${hasCritData ? 'text-violet-700' : 'text-slate-400'}`}>
                      {hasCritData ? `${Math.round(crit.score)}%` : 'Not Enough Data'}
                    </span>
                    <Badge
                      variant={
                        !hasCritData
                          ? 'default'
                          : crit.score >= 80
                          ? 'success'
                          : crit.score >= 60
                          ? 'violet'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {crit.status}
                    </Badge>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mb-2">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      hasCritData ? 'bg-violet-600' : 'bg-slate-300'
                    }`}
                    style={{ width: `${hasCritData ? crit.score : 0}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">{crit.details}</p>
                  {!hasCritData && CRITERION_LINKS[crit.category] && (
                    <Link
                      to={CRITERION_LINKS[crit.category].to}
                      className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700"
                    >
                      {CRITERION_LINKS[crit.category].label} <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Persisted Audit Snapshot History */}
      {historyList.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-violet-600" />
            <h3 className="text-base font-bold text-slate-900">
              Saved Readiness Audit History ({historyList.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-3">
            {historyList.map((pt) => (
              <div
                key={pt.id}
                className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              >
                <span className="font-bold text-violet-700">{Math.round(pt.overall_score)}/100</span>
                <span
                  className="text-slate-400 ml-2"
                  title={formatDateTimeIST(pt.created_at)}
                >
                  {formatDateIST(pt.created_at)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default ReadinessScorePage;
