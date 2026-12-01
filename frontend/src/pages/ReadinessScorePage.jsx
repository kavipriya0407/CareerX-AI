import React, { useState, useEffect } from 'react';
import {
  Info,
  RefreshCw,
  Loader2,
  AlertCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import api from '../services/api';
import { formatDateIST, formatDateTimeIST } from '../utils/dateTime';

const ReadinessScorePage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchReadiness();
  }, []);

  const fetchReadiness = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/career/readiness');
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
      const res = await api.post('/career/readiness/recalculate');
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

  const overallScore = Math.round(data?.overall_score || 0);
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

      {/* Main Score Hero */}
      <div className="bg-gradient-to-r from-violet-900 via-navy-950 to-slate-950 rounded-2xl p-8 text-white flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
        <div className="space-y-2 text-center md:text-left">
          <Badge variant="violet" size="sm">
            Explainable Audit Model • {data?.top_target_role || 'Software Engineering'}
          </Badge>
          <h3 className="text-3xl font-extrabold tracking-tight">Overall Readiness Score</h3>
          <p className="text-sm text-slate-300 max-w-xl">
            Evaluated across 5 weighted dimensions using your persisted skills, projects, education, completed courses, and mock interview scores.
          </p>
          {data?.percentile && (
            <p className="text-xs text-violet-300 font-semibold pt-1">
              Estimated Benchmark: Top {Math.max(1, Math.round(100 - data.percentile))}% readiness bracket
            </p>
          )}
        </div>

        <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 min-w-[180px]">
          <span className="text-6xl font-black tracking-tight text-white">{overallScore}</span>
          <span className="text-xs text-violet-300 font-semibold uppercase tracking-wider mt-1">
            out of 100
          </span>
          <span className="mt-3 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            {data?.status_tier || 'Developing Tier'}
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
          {criteriaList.map((crit, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-slate-900">{crit.category}</span>
                  <span className="text-xs font-semibold text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {crit.weight}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-black text-violet-700">
                    {Math.round(crit.score)}%
                  </span>
                  <Badge
                    variant={
                      crit.score >= 80
                        ? 'success'
                        : crit.score >= 70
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
                  className="bg-violet-600 h-full rounded-full transition-all duration-500"
                  style={{ width: `${crit.score}%` }}
                />
              </div>

              <p className="text-xs text-slate-500">{crit.details}</p>
            </div>
          ))}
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
