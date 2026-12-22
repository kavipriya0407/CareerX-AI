import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Loader2,
  Sparkles,
  TrendingUp,
  Target,
  FileText,
} from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import api from '../services/api';

const CareerRecommendationsPage = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const fetchRecommendations = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const res = await api.get('/career/recommendations');
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch career recommendations:', err);
      let msg = 'Failed to load career recommendations. Please ensure your backend is running.';
      if (err.response?.data?.detail) {
        msg = typeof err.response.data.detail === 'string'
          ? err.response.data.detail
          : err.response.data.detail[0]?.msg || msg;
      }
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] space-y-4">
        <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800">Computing Career Recommendations</h3>
          <p className="text-xs text-slate-500 mt-1">
            Matching your verified skills and resume profile against 7 tech career tracks...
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
          <Button variant="outline" size="sm" onClick={() => fetchRecommendations(false)}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const recommendations = data?.recommendations || [];
  const totalSkills = data?.total_student_skills || 0;

  return (
    <div className="space-y-7">
      {/* Purple Hero Banner */}
      <div className="bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-[#5420D6]/20 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <Compass className="w-7 h-7 text-violet-100" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Career Explorer &amp; Role Pathways
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Personalized career tracks ranked dynamically from your verified skills and latest resume diagnostics.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="glass"
              size="sm"
              onClick={() => fetchRecommendations(true)}
              loading={refreshing}
              icon={RefreshCw}
            >
              Refresh Matches
            </Button>
            <Link to="/skill-gaps">
              <Button variant="glass" size="sm" icon={Target} className="bg-white text-[#5420D6] hover:bg-violet-50 border-white">
                Manage Skills
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Personalized Summary Banner */}
      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 bg-gradient-to-br from-[#5420D6] to-[#4361EE] text-white border-0 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-violet-100 uppercase tracking-wider">
                Best Career Fit
              </span>
              <Compass className="w-4 h-4 text-violet-200" />
            </div>
            <p className="text-lg font-extrabold mt-2">
              {totalSkills > 0 && data.top_career_match
                ? data.top_career_match
                : 'Upload Resume to Suggest Roles'}
            </p>
            <p className="text-xs text-violet-100 mt-1">
              {totalSkills > 0
                ? `${Math.round(data.highest_match_percentage || 0)}% alignment with industry requirements`
                : 'Add skills or upload your PDF for AI role matching'}
            </p>
          </Card>

          <Card className="p-5 bg-white border border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Active Profile Skills
              </span>
              <Sparkles className="w-4 h-4 text-violet-600" />
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">{totalSkills}</p>
            <p className="text-xs text-slate-500 mt-1">
              Synced from your resume and skill profile
            </p>
          </Card>

          <Card className="p-5 bg-white border border-violet-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Tracks Evaluated
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2">{recommendations.length}</p>
            <p className="text-xs text-slate-500 mt-1">
              Career roles evaluated against your skills
            </p>
          </Card>
        </div>
      )}

      {/* Empty Skills Guidance */}
      {totalSkills === 0 && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-900">
                No verified skills found on your profile yet
              </h4>
              <p className="text-xs text-amber-800 mt-0.5">
                Upload your PDF resume or add skills manually to unlock accurate match scores and personalized career rankings.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/resume-analyzer">
              <Button variant="primary" size="sm">Upload Resume</Button>
            </Link>
            <Link to="/skill-gaps">
              <Button variant="outline" size="sm">Add Skills</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Ranked Career Cards */}
      <div className="grid grid-cols-1 gap-6">
        {recommendations.map((role) => (
          <Card key={role.role_id || role.role_slug} hover className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              {/* Role Title & Description */}
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="text-xl font-bold text-slate-900">{role.role_title}</h3>
                  <Badge
                    variant={
                      role.match_percentage >= 80
                        ? 'success'
                        : role.match_percentage >= 65
                        ? 'violet'
                        : 'default'
                    }
                  >
                    {role.tag}
                  </Badge>
                  <Badge variant="navy" size="sm">
                    {role.compatibility_level}
                  </Badge>
                  <span className="text-xs text-slate-500 font-medium">
                    Market Demand: {role.demand_level}
                  </span>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                  {role.description}
                </p>

                {/* Skills Matched vs Missing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block mb-1.5">
                      ✓ Skills You Already Have ({role.skills_matched.length})
                    </span>
                    {role.skills_matched.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No direct matches recorded yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {role.skills_matched.map((s, i) => (
                          <span
                            key={i}
                            className="text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider block mb-1.5">
                      ✕ Skills to Acquire ({role.skills_missing.length})
                    </span>
                    {role.skills_missing.length === 0 ? (
                      <p className="text-xs text-emerald-700 font-medium">
                        All core required skills covered!
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {role.skills_missing.map((s, i) => {
                          const isPartial = role.partially_matched_skills?.includes(s);
                          return (
                            <span
                              key={i}
                              className={`text-xs px-2 py-0.5 rounded border ${
                                isPartial
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                              title={isPartial ? 'Partial foundation detected from related skills' : ''}
                            >
                              {s}
                              {isPartial ? ' (Related)' : ''}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Recommended Learning Path */}
                <div className="p-3.5 rounded-xl bg-violet-50/60 border border-violet-100 text-xs text-violet-900 mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <strong>Recommended Roadmap:</strong> {role.learning_path}
                  </div>
                  {role.projected_match_percentage > role.match_percentage && (
                    <span className="text-[11px] font-bold text-violet-700 bg-white px-2.5 py-1 rounded-lg border border-violet-200 shrink-0">
                      Target: {Math.round(role.projected_match_percentage)}%
                    </span>
                  )}
                </div>
              </div>

              {/* Match Score & Action CTA */}
              <div className="lg:w-48 flex lg:flex-col items-center lg:items-end justify-between border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6 shrink-0 gap-3">
                <div className="lg:text-right">
                  <span className="text-3xl font-black text-violet-700">
                    {Math.round(role.match_percentage)}%
                  </span>
                  <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                    Profile Match
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {role.matched_skills_count}/{role.total_required_skills} skills
                  </p>
                </div>

                <div className="flex flex-col gap-2 w-full sm:w-auto lg:w-full">
                  <Link to={`/course-recommendations?role=${role.role_slug}`} className="w-full">
                    <Button variant="outline" size="sm" className="w-full text-xs" icon={ArrowRight}>
                      View Courses
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default CareerRecommendationsPage;
