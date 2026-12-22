import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  GraduationCap,
  ExternalLink,
  CheckCircle2,
  Clock,
  Sparkles,
  Loader2,
  AlertCircle,
  X,
  RefreshCw,
} from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import api from '../services/api';

const NEXT_STATUS_MAP = {
  Recommended: 'In Progress',
  'In Progress': 'Completed',
  Completed: 'Recommended',
};

const CourseRecommendationsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const roleSlug = searchParams.get('role') || '';

  const [filter, setFilter] = useState('All');
  const [data, setData] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    fetchCourses(roleSlug);
  }, [roleSlug]);

  const fetchCourses = async (targetRole = roleSlug) => {
    setLoading(true);
    setError('');
    try {
      const params = targetRole ? { role_slug: targetRole } : {};
      const res = await api.get('/courses/recommendations', { params });
      setData(res.data);
      setCourses(res.data?.courses || []);
      setFilter('All');
    } catch (err) {
      console.error('Failed to load course recommendations:', err);
      let msg = 'Failed to load personalized courses. Please ensure your backend is active.';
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

  const handleCycleStatus = async (course) => {
    const nextStatus = NEXT_STATUS_MAP[course.status] || 'Completed';
    setUpdatingId(course.id);

    try {
      const res = await api.patch(`/courses/recommendations/${course.id}/status`, {
        status: nextStatus,
      });
      const updatedStatus = res.data.status;

      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, status: updatedStatus } : c))
      );
    } catch (err) {
      console.error('Failed to update course status:', err);
      alert(err.response?.data?.detail || 'Failed to update course progress.');
    } finally {
      setUpdatingId(null);
    }
  };

  const clearRoleFilter = () => {
    setSearchParams({});
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] space-y-4">
        <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800">Curating Personalized Learning Roadmap</h3>
          <p className="text-xs text-slate-500 mt-1">
            Matching verified courses and official documentation to your skill gaps...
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
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => fetchCourses(roleSlug)}>
              Retry
            </Button>
            {roleSlug && (
              <Button variant="ghost" size="sm" onClick={clearRoleFilter}>
                Show All Courses
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Derive dynamic filter tabs from loaded courses
  const categories = Array.from(new Set(courses.map((c) => c.category))).filter(Boolean);
  const filterTabs = ['All', ...categories, 'In Progress', 'Completed'];

  const filteredCourses =
    filter === 'All'
      ? courses
      : courses.filter((c) => c.category === filter || c.status === filter);

  const completedCount = courses.filter((c) => c.status === 'Completed').length;
  const inProgressCount = courses.filter((c) => c.status === 'In Progress').length;

  return (
    <div className="space-y-7">
      {/* Purple Hero Banner */}
      <div className="bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-[#5420D6]/20 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-7 h-7 text-violet-100" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Learning Roadmap &amp; Certifications
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Verified learning materials prioritized to close your exact skill gaps. Progress is saved to your account.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="glass"
              size="sm"
              onClick={() => fetchCourses(roleSlug)}
              icon={RefreshCw}
            >
              Refresh
            </Button>
            <Link to="/career-recommendations">
              <Button variant="glass" size="sm" className="bg-white text-[#5420D6] hover:bg-violet-50 border-white">
                Career Matches
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Role Filter Banner & Progress Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200">
        <div className="flex items-center gap-3 flex-wrap">
          <GraduationCap className="w-5 h-5 text-violet-600 shrink-0" />
          {data?.filter_role_title ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-600">
                Tailored for role:
              </span>
              <Badge variant="violet" size="sm">
                {data.filter_role_title}
              </Badge>
              <button
                onClick={clearRoleFilter}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                <X className="w-3 h-3" /> Show All Tracks
              </button>
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-600">
              Ranked across your highest-priority career skill gaps ({courses.length} verified resources)
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-violet-700">
            <Clock className="w-3.5 h-3.5" /> {inProgressCount} In Progress
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> {completedCount} Completed
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {filterTabs.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === cat
                ? 'bg-violet-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Courses Grid */}
      {filteredCourses.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          No courses match the selected filter "{filter}".
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Card key={course.id} hover className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 bg-violet-50 px-2 py-0.5 rounded-md border border-violet-100">
                    {course.category}
                  </span>
                  <Badge
                    variant={
                      course.status === 'Completed'
                        ? 'success'
                        : course.status === 'In Progress'
                        ? 'violet'
                        : 'default'
                    }
                    size="sm"
                  >
                    {course.status}
                  </Badge>
                </div>

                <h3 className="text-base font-bold text-slate-900 leading-snug">{course.title}</h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  {course.provider} • {course.course_type}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {course.duration} • {course.level}
                </p>
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">{course.description}</p>

                {/* Skill Gaps Addressed */}
                {course.addresses_missing_skills && course.addresses_missing_skills.length > 0 && (
                  <div className="mt-3 p-2.5 rounded-xl bg-violet-50/70 border border-violet-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 flex items-center gap-1 mb-1">
                      <Sparkles className="w-3 h-3" /> Closes Your Skill Gaps
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {course.addresses_missing_skills.map((gap, i) => (
                        <span
                          key={i}
                          className="text-[11px] px-2 py-0.5 rounded bg-violet-600 text-white font-medium"
                        >
                          {gap}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Skills Taught */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {course.skills_taught.map((skill, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Footer actions */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <a
                  href={course.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 hover:text-violet-700"
                >
                  Access Course <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  onClick={() => handleCycleStatus(course)}
                  disabled={updatingId === course.id}
                  className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors inline-flex items-center gap-1 disabled:opacity-60 ${
                    course.status === 'Completed'
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : course.status === 'In Progress'
                      ? 'bg-violet-50 text-violet-700 hover:bg-violet-100'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                  title="Click to cycle status: Recommended → In Progress → Completed"
                >
                  {updatingId === course.id && <Loader2 className="w-3 h-3 animate-spin" />}
                  {course.status === 'Completed'
                    ? '✓ Mastered'
                    : course.status === 'In Progress'
                    ? 'Mark Done'
                    : 'Start Course'}
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default CourseRecommendationsPage;
