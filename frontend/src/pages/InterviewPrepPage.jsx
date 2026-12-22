import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Award,
  AlertCircle,
  Loader2,
  ListChecks,
} from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import api, { notifyNotificationsUpdated } from '../services/api';

const ROLE_OPTIONS = [
  'Auto (Top Match)',
  'Python Developer',
  'Java Developer',
  'Data Analyst',
  'Data Scientist',
  'Machine Learning Engineer',
  'Full Stack Developer',
  'AI Engineer',
];

const InterviewPrepPage = () => {
  const [questions, setQuestions] = useState([]);
  const [activeQuestionId, setActiveQuestionId] = useState(null);
  const [answersByQuestionId, setAnswersByQuestionId] = useState({});
  const [evaluationResult, setEvaluationResult] = useState(null);

  const [selectedRole, setSelectedRole] = useState('Auto (Top Match)');
  const [sessionMeta, setSessionMeta] = useState({
    role_track: '',
    generation_mode: 'llm',
    average_score: null,
    evaluated_count: 0,
  });

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');
  const [evalError, setEvalError] = useState('');

  useEffect(() => {
    fetchSession();
  }, []);

  const applySession = (sessionData, { resetDrafts = false } = {}) => {
    const qs = sessionData?.questions || [];
    setQuestions(qs);
    setSessionMeta({
      role_track: sessionData?.role_track || '',
      generation_mode: sessionData?.generation_mode || 'resume_fallback',
      average_score: sessionData?.average_score ?? null,
      evaluated_count: sessionData?.evaluated_count || 0,
    });

    // Build per-question answer map from saved DB evaluations so questions never share answers
    setAnswersByQuestionId((prev) => {
      const nextMap = resetDrafts ? {} : { ...prev };
      qs.forEach((q) => {
        if (q.latest_answer !== null && q.latest_answer !== undefined) {
          nextMap[q.id] = q.latest_answer;
        } else if (resetDrafts || !(q.id in nextMap)) {
          nextMap[q.id] = '';
        }
      });
      return nextMap;
    });

    if (qs.length > 0) {
      const first = qs[0];
      setActiveQuestionId(first.id);
      setEvaluationResult(first.feedback || null);
    } else {
      setActiveQuestionId(null);
      setEvaluationResult(null);
    }
  };

  const fetchSession = async (roleTrack = null) => {
    setLoading(true);
    setError('');
    setEvalError('');
    try {
      const params = roleTrack && roleTrack !== 'Auto (Top Match)' ? { role_track: roleTrack } : {};
      const res = await api.get('/interview/questions', { params, timeout: 45000 });
      applySession(res.data, { resetDrafts: true });
    } catch (err) {
      console.error('Failed to load interview session:', err);
      setError(
        err.response?.data?.detail ||
          'Failed to load mock interview session. Please ensure your backend is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (newRole) => {
    setSelectedRole(newRole);
    setEvaluationResult(null);
    await fetchSession(newRole);
  };

  const handleGenerateNew = async () => {
    setGenerating(true);
    setError('');
    setEvalError('');
    try {
      const payload = {
        role_track: selectedRole === 'Auto (Top Match)' ? null : selectedRole,
        count: 5,
      };
      const res = await api.post('/interview/generate', payload, { timeout: 45000 });
      applySession(res.data, { resetDrafts: true });
    } catch (err) {
      console.error('Failed to generate interview questions:', err);
      setError(err.response?.data?.detail || 'Failed to generate new questions.');
    } finally {
      setGenerating(false);
    }
  };

  const activeQuestion = questions.find((q) => q.id === activeQuestionId) || questions[0];
  const currentAnswer = activeQuestion
    ? answersByQuestionId[activeQuestion.id] ?? activeQuestion.latest_answer ?? ''
    : '';

  const handleAnswerChange = (value) => {
    if (!activeQuestion) return;
    setAnswersByQuestionId((prev) => ({
      ...prev,
      [activeQuestion.id]: value,
    }));
    setEvalError('');
  };

  const handleSelectQuestion = (q) => {
    setActiveQuestionId(q.id);
    setEvaluationResult(q.feedback || null);
    setEvalError('');
  };

  const handleEvaluate = async () => {
    if (!activeQuestion) return;
    const answerText = currentAnswer.trim();
    if (answerText.length < 10) {
      setEvalError('Please write at least 10 characters before requesting evaluation.');
      return;
    }

    const targetQuestionId = activeQuestion.id;
    setEvaluating(true);
    setEvalError('');

    try {
      const res = await api.post(
        '/interview/evaluate',
        {
          question_id: targetQuestionId,
          answer: answerText,
        },
        { timeout: 45000 }
      );

      const newFeedback = {
        score: res.data.score,
        numeric_score: res.data.numeric_score,
        rating: res.data.rating,
        strengths: res.data.strengths,
        improvements: res.data.improvements,
        sample_key_points: res.data.sample_key_points || [],
        evaluated_at: res.data.evaluated_at,
      };

      setAnswersByQuestionId((prev) => ({
        ...prev,
        [targetQuestionId]: answerText,
      }));

      setQuestions((prev) => {
        const updated = prev.map((item) =>
          item.id === targetQuestionId
            ? { ...item, latest_answer: answerText, feedback: newFeedback }
            : item
        );
        const scores = updated
          .filter((item) => item.feedback?.numeric_score !== undefined)
          .map((item) => item.feedback.numeric_score);
        setSessionMeta((m) => ({
          ...m,
          evaluated_count: scores.length,
          average_score:
            scores.length > 0
              ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
              : null,
        }));
        return updated;
      });

      setActiveQuestionId((currId) => {
        if (currId === targetQuestionId) {
          setEvaluationResult(newFeedback);
        }
        return currId;
      });
      notifyNotificationsUpdated();
    } catch (err) {
      console.error('Failed to evaluate interview answer:', err);
      let msg = 'Failed to evaluate answer. Please try again.';
      if (err.response?.data?.detail) {
        msg = typeof err.response.data.detail === 'string'
          ? err.response.data.detail
          : err.response.data.detail[0]?.msg || msg;
      }
      setEvalError(msg);
    } finally {
      setEvaluating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] space-y-4">
        <Loader2 className="w-10 h-10 text-violet-600 animate-spin" />
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800">Preparing Your Mock Interview Session</h3>
          <p className="text-xs text-slate-500 mt-1">
            Tailoring technical, project deep-dive, and behavioral questions from your profile...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Purple Hero Banner */}
      <div className="bg-gradient-to-r from-[#5420D6] via-[#792EFF] to-[#4361EE] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-[#5420D6]/20 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <Sparkles className="w-7 h-7 text-violet-100" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  AI Interview Preparation
                </h2>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-violet-100">
                  {sessionMeta.generation_mode === 'llm' ? 'Live LLM Mode' : 'Resume-Based Engine'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Practice technical, project deep-dive, and HR questions tailored to{' '}
                <strong>{sessionMeta.role_track || 'your target role'}</strong>. Evaluations persist to your readiness score.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={selectedRole}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="px-3 py-2 rounded-xl border border-white/30 text-xs font-semibold bg-white/15 text-white backdrop-blur-md focus:outline-none focus:ring-2 focus:ring-white/60 [&>option]:text-slate-900"
            >
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            <Button
              variant="glass"
              size="sm"
              onClick={handleGenerateNew}
              loading={generating}
              icon={RefreshCw}
              className="bg-white text-[#5420D6] hover:bg-violet-50 border-white"
            >
              Generate Questions
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchSession(selectedRole)}>
            Retry
          </Button>
        </div>
      )}

      {questions.length > 0 && activeQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Questions List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
                Session Questions ({questions.length})
              </h3>
              {sessionMeta.average_score !== null && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  Avg: {sessionMeta.average_score}/10
                </span>
              )}
            </div>

            {questions.map((q) => (
              <div
                key={q.id}
                onClick={() => handleSelectQuestion(q)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  activeQuestion.id === q.id
                    ? 'bg-violet-50/80 border-violet-400 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Badge
                    variant={
                      q.type === 'Technical'
                        ? 'violet'
                        : q.type === 'HR / Behavioral'
                        ? 'warning'
                        : 'navy'
                    }
                    size="sm"
                  >
                    {q.type}
                  </Badge>
                  {q.feedback && (
                    <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {q.feedback.score}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-slate-900 line-clamp-2">{q.question}</p>
                <p className="text-[11px] text-slate-400 mt-1.5">{q.context}</p>
              </div>
            ))}
          </div>

          {/* Right Column: Question detail & Answer workspace */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <Badge variant="violet">{activeQuestion.type}</Badge>
                <span className="text-xs text-slate-400">{activeQuestion.role}</span>
              </div>

              <div className="mt-4">
                <h3 className="text-lg font-bold text-slate-900 leading-snug">
                  {activeQuestion.question}
                </h3>
                <p className="text-xs text-violet-700 bg-violet-50/60 p-2.5 rounded-lg border border-violet-100 mt-3">
                  <strong>Context:</strong> {activeQuestion.context}
                </p>
              </div>

              {/* Answer Input */}
              <div className="mt-6">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">
                  Your Answer
                </label>
                <textarea
                  key={activeQuestion.id}
                  rows={5}
                  value={currentAnswer}
                  onChange={(e) => handleAnswerChange(e.target.value)}
                  placeholder="Type your structured technical answer here..."
                  className="w-full p-4 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm leading-relaxed"
                />

                {evalError && (
                  <p className="text-xs text-rose-600 font-medium mt-2">{evalError}</p>
                )}

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    {currentAnswer.length} characters • Tip: Mention trade-offs, complexity, or concrete examples.
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={evaluating}
                    onClick={handleEvaluate}
                    icon={Sparkles}
                  >
                    Evaluate Answer
                  </Button>
                </div>
              </div>
            </Card>

            {/* AI Feedback Card */}
            {evaluationResult && (
              <Card className="p-6 bg-gradient-to-br from-slate-900 to-navy-950 text-white border-0">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-violet-400" />
                    <h4 className="font-bold text-sm tracking-wide">AI Evaluator Feedback</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-black text-emerald-400">
                      {evaluationResult.score}
                    </span>
                    <Badge variant="success" size="sm">
                      {evaluationResult.rating}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider block mb-1">
                      What You Did Well
                    </span>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {evaluationResult.strengths}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                    <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider block mb-1">
                      Areas to Sharpen
                    </span>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {evaluationResult.improvements}
                    </p>
                  </div>
                </div>

                {evaluationResult.sample_key_points &&
                  evaluationResult.sample_key_points.length > 0 && (
                    <div className="mt-4 p-3.5 rounded-xl bg-white/5 border border-white/10">
                      <span className="text-xs font-semibold text-violet-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                        <ListChecks className="w-3.5 h-3.5" /> Ideal Answer Key Points
                      </span>
                      <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                        {evaluationResult.sample_key_points.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default InterviewPrepPage;
