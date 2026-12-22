import React, { useState, useEffect } from 'react';
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  BookOpen,
  Briefcase,
  Code2,
  FileCheck,
  RefreshCw,
  Clock,
  History,
  ChevronRight,
  Loader2,
  Target,
  Award,
  Zap,
  TrendingUp,
  BrainCircuit,
  HelpCircle,
  ArrowRight,
  Search
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import api, { notifyNotificationsUpdated } from '../services/api';
import { formatDateIST, formatDateTimeIST } from '../utils/dateTime';

const ResumeAnalyzerPage = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiAnalysisError, setAiAnalysisError] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [activeResumeId, setActiveResumeId] = useState(null);
  const [activeResumeMeta, setActiveResumeMeta] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [aiStatus, setAiStatus] = useState({ configured: true, provider: 'gemini' });
  const [targetRole, setTargetRole] = useState('Software Developer');

  // Fetch resume upload history and AI provider status on component mount
  useEffect(() => {
    fetchResumeHistory();
    api.get('/health')
      .then((res) => {
        if (res.data) {
          setAiStatus({
            configured: Boolean(res.data.ai_configured),
            provider: res.data.ai_provider || 'gemini',
          });
        }
      })
      .catch(() => {});
  }, []);

  const fetchResumeHistory = async (preserveActive = false) => {
    setLoadingHistory(true);
    try {
      const response = await api.get('/resume/history');
      setHistoryList(response.data || []);
      // If we don't have an active analysis on initial load and history exists, load the latest resume
      if (response.data && response.data.length > 0 && !preserveActive && !activeResumeId) {
        loadSpecificResume(response.data[0].id);
      }
    } catch (err) {
      console.error('Error fetching resume history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadSpecificResume = async (resumeId) => {
    setAiAnalysisError('');
    try {
      const response = await api.get(`/resume/${resumeId}`);
      if (response.data) {
        setActiveResumeId(response.data.id);
        setAnalysisResult(response.data.structured_analysis);
        setActiveResumeMeta({
          id: response.data.id,
          filename: response.data.filename,
          file_size: response.data.file_size,
          created_at: response.data.created_at,
          readiness_score: response.data.readiness_score
        });
      }
    } catch (err) {
      console.error('Failed to load resume details:', err);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    validateAndSetFile(file);
  };

  const validateAndSetFile = (file) => {
    setUploadError('');
    setAiAnalysisError('');
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Only PDF files are supported. Please upload a .pdf document.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File size exceeds the 5MB limit. Please upload a smaller PDF file.');
      return;
    }

    setSelectedFile(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setUploadError('Please select a PDF resume file to analyze.');
      return;
    }

    setIsAnalyzing(true);
    setUploadError('');
    setAiAnalysisError('');

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await api.post('/resume/upload', formData, {
        params: { trigger_ai: true },
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000,
      });

      if (response.data) {
        setActiveResumeId(response.data.id);
        setAnalysisResult(response.data.structured_analysis);
        setActiveResumeMeta({
          id: response.data.id,
          filename: response.data.filename,
          file_size: response.data.file_size,
          created_at: response.data.created_at,
          readiness_score: response.data.readiness_score
        });
        setSelectedFile(null);
        // Refresh history list and notification bell
        fetchResumeHistory(true);
        notifyNotificationsUpdated();
      }
    } catch (err) {
      let message = 'Failed to upload and parse resume. Please try again.';
      if (err.code === 'ECONNABORTED') {
        message = 'Upload and analysis timed out. Please try again.';
      } else if (err.response?.data?.detail) {
        message = typeof err.response.data.detail === 'string'
          ? err.response.data.detail
          : err.response.data.detail[0]?.msg || message;
      } else if (!err.response) {
        message = 'Cannot reach backend server. Ensure FastAPI is running on port 8000.';
      }
      setUploadError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTriggerAiDiagnostic = async (resumeIdToAnalyze) => {
    const targetId = resumeIdToAnalyze || activeResumeId;
    if (!targetId) {
      setAiAnalysisError('No active resume selected to analyze.');
      return;
    }

    setIsAiAnalyzing(true);
    setAiAnalysisError('');

    try {
      const response = await api.post(`/resume/${targetId}/analyze`, null, {
        timeout: 60000,
      });
      if (response.data) {
        setActiveResumeId(response.data.id);
        setAnalysisResult(response.data.structured_analysis);
        setActiveResumeMeta({
          id: response.data.id,
          filename: response.data.filename,
          file_size: response.data.file_size,
          created_at: response.data.created_at,
          readiness_score: response.data.readiness_score
        });
        setAiStatus((prev) => ({ ...prev, configured: true }));
        fetchResumeHistory(true);
        notifyNotificationsUpdated();
      }
    } catch (err) {
      let message = 'AI Analysis failed. Please check backend AI configuration.';
      if (err.code === 'ECONNABORTED') {
        message = 'AI evaluation timed out waiting for the LLM provider. Please retry.';
      } else if (err.response?.data?.detail) {
        message = typeof err.response.data.detail === 'string'
          ? err.response.data.detail
          : err.response.data.detail[0]?.msg || message;
      } else if (!err.response) {
        message = 'Cannot reach backend server. Ensure FastAPI is running on port 8000.';
      }
      setAiAnalysisError(message);
    } finally {
      setIsAiAnalyzing(false);
    }
  };

  // Helper getters for normalized AI vs heuristic response data
  const explainableScore = analysisResult?.explainable_score || null;
  const feedback = analysisResult?.feedback || null;
  const heuristicFeedback = analysisResult?.ai_feedback || null;

  const strengths = feedback?.strengths || heuristicFeedback?.strengths || [];
  const weaknesses = feedback?.weaknesses || heuristicFeedback?.improvement_areas || [];
  const suggestions = feedback?.actionable_suggestions || [];
  const softSkills = analysisResult?.soft_skills || [];
  const techSkills = analysisResult?.technical_skills || [];

  // Deduplicate education entries cleanly as defense-in-depth on display
  const deduplicatedEducation = React.useMemo(() => {
    const raw = analysisResult?.education;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    const seen = [];
    const out = [];
    const norm = (s) =>
      String(s || '')
        .toLowerCase()
        .replace(/\bb\.?\s*tech\b/g, 'btech')
        .replace(/\bb\.?\s*e\b/g, 'be')
        .replace(/\b(and|in|of|the|student|with)\b/g, ' ')
        .replace(/[^a-z0-9]+/g, '');
    for (const item of raw) {
      const sig = norm(item?.degree);
      if (!sig) continue;
      const isDup = seen.some(
        (prev) =>
          prev === sig ||
          (prev.length >= 12 && sig.length >= 12 && (prev.includes(sig) || sig.includes(prev)))
      );
      if (!isDup) {
        seen.push(sig);
        out.push(item);
      }
    }
    return out;
  }, [analysisResult?.education]);

  return (
    <div className="space-y-7">
      {/* Purple Hero Banner */}
      <div className="bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#7C3AED] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-violet-900/15 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <FileText className="w-7 h-7 text-violet-100" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Analyze Your Resume
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Get instant insights, skill gaps, and personalized Gemini AI recommendations for your dream role.
              </p>
            </div>
          </div>

          {activeResumeId && (
            <Button
              variant="glass"
              size="md"
              loading={isAiAnalyzing}
              onClick={() => handleTriggerAiDiagnostic(activeResumeId)}
              icon={Sparkles}
              className="bg-white text-violet-700 hover:bg-violet-50 border-white shrink-0"
            >
              {isAiAnalyzing ? 'Analyzing with AI...' : 'Run AI Deep Diagnostic'}
            </Button>
          )}
        </div>
      </div>

      {!aiStatus.configured && !aiAnalysisError && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>AI Provider ({aiStatus.provider.toUpperCase()}) Key Not Configured:</strong>{' '}
            PDF upload, PyMuPDF text extraction, skill detection, and resume history work locally. To enable live LLM deep diagnostics, add your API key to{' '}
            <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">backend/.env</code> (<code className="px-1 py-0.5 rounded bg-amber-100 font-mono">AI_API_KEY</code>).
          </div>
        </div>
      )}

      {aiAnalysisError && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-semibold text-amber-900">AI Diagnostic Notice</h4>
            <p className="text-xs text-amber-700 mt-0.5">{aiAnalysisError}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleTriggerAiDiagnostic(activeResumeId)}
          >
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Dropzone (5 cols) */}
        <div className="lg:col-span-5">
          <Card className="p-7 h-full border-2 border-dashed border-violet-200 hover:border-violet-400 transition-colors bg-white flex flex-col justify-center">
            <div className="flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mb-4">
                <UploadCloud className="w-7 h-7" />
              </div>

              <h3 className="text-sm font-bold text-slate-900">
                {selectedFile ? selectedFile.name : 'Drag & drop your resume here or'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                (PDF up to 5MB • PyMuPDF + Gemini AI)
              </p>

              <input
                type="file"
                id="resume-file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              <label
                htmlFor="resume-file"
                className="px-5 py-2.5 text-xs font-bold rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] hover:from-[#6D28D9] hover:to-[#4C1D95] text-white cursor-pointer shadow-md shadow-violet-500/20 transition-all"
              >
                Choose File
              </label>

              {selectedFile && (
                <p className="text-xs text-emerald-600 font-medium mt-3 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Ready ({Math.round(selectedFile.size / 1024)} KB)
                </p>
              )}

              {uploadError && (
                <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Target Role & Analyze CTA (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          <Card className="p-6 flex-1 flex flex-col justify-between">
            <div>
              <label htmlFor="target-role-select" className="block text-sm font-bold text-slate-900 mb-2">
                Select Target Role
              </label>
              <select
                id="target-role-select"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-violet-200 bg-slate-50 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:bg-white"
              >
                <option value="Software Developer">Software Developer</option>
                <option value="Python Developer">Python Developer</option>
                <option value="Java Developer">Java Developer</option>
                <option value="Data Analyst">Data Analyst</option>
                <option value="Data Scientist">Data Scientist</option>
                <option value="Machine Learning Engineer">Machine Learning Engineer</option>
                <option value="Full Stack Developer">Full Stack Developer</option>
                <option value="AI Engineer">AI Engineer</option>
              </select>

              <Button
                variant="primary"
                size="lg"
                loading={isAnalyzing}
                onClick={handleAnalyze}
                icon={ArrowRight}
                className="w-full mt-4 rounded-xl"
              >
                Analyze Resume
              </Button>
            </div>

            <div className="mt-5 pt-4 border-t border-violet-100">
              <p className="text-xs font-bold text-slate-900 mb-2">What You&apos;ll Get:</p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Skill Gap Analysis ({targetRole})</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Role-Specific Recommendations</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Career Growth Tips</span>
                </li>
              </ul>
            </div>
          </Card>
        </div>

        {/* Upload History Sidebar (3 cols on desktop) */}
        <div className="lg:col-span-3">
          <Card className="p-6 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <History className="w-4 h-4 text-violet-600" />
                  <span>Resume History</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchResumeHistory(false)}
                  disabled={loadingHistory}
                  className="text-slate-400 hover:text-violet-600 transition-colors p-1"
                  title="Refresh history"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {historyList.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  <span>No resumes uploaded yet. Upload your PDF to view history.</span>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {historyList.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => loadSpecificResume(item.id)}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                        activeResumeId === item.id
                          ? 'bg-violet-50/80 border-violet-300'
                          : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100'
                      }`}
                    >
                      <div className="overflow-hidden pr-2">
                        <p className="font-semibold text-slate-900 truncate">{item.filename}</p>
                        <p
                          className="text-[11px] text-slate-400 mt-0.5"
                          title={formatDateTimeIST(item.created_at)}
                        >
                          {formatDateIST(item.created_at)} • {item.skills_count} skills • {item.readiness_score ? `${Math.round(item.readiness_score)}%` : 'Pending'}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {activeResumeMeta && (
              <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>Active: <strong>{activeResumeMeta.filename}</strong></span>
                <span className="font-semibold text-violet-600">Score: {Math.round(activeResumeMeta.readiness_score || 0)}%</span>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Structured Analysis Results */}
      {analysisResult ? (
        <div className="space-y-6">
          {/* Header Profile Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-violet-600" />
                Candidate: {analysisResult.candidate_name || 'Evaluated Candidate'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {analysisResult.contact_email && `Email: ${analysisResult.contact_email} • `}
                {analysisResult.phone && `Phone: ${analysisResult.phone} • `}
                Validated via PyMuPDF Text Stream
              </p>
            </div>
            <div className="flex items-center gap-2">
              {explainableScore ? (
                <Badge variant="violet" size="md">
                  AI Evaluated ({explainableScore.rating_category || 'Rated'})
                </Badge>
              ) : (
                <Badge variant="default" size="md">
                  Local Heuristic Parser
                </Badge>
              )}
            </div>
          </div>

          {/* Explainable Score & Rating Card (If AI evaluated) */}
          {explainableScore && (
            <Card className="p-6 bg-gradient-to-br from-slate-900 via-navy-900 to-violet-950 text-white shadow-lg border-violet-900/40">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-6 border-b border-white/10">
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 rounded-2xl bg-violet-600/30 border border-violet-400/40 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-black text-white">
                      {Math.round(explainableScore.overall_score)}
                    </span>
                    <span className="text-[10px] font-medium text-violet-200 uppercase tracking-wider">
                      out of 100
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h4 className="text-lg font-bold text-white">Overall Readiness Score</h4>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {explainableScore.rating_category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
                      {explainableScore.rationale}
                    </p>
                  </div>
                </div>

                <Button
                  variant="glass"
                  size="sm"
                  loading={isAiAnalyzing}
                  onClick={() => handleTriggerAiDiagnostic(activeResumeId)}
                  className="self-start lg:self-center"
                  icon={Sparkles}
                >
                  Re-evaluate with AI
                </Button>
              </div>

              {/* Score Metric Breakdown */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Skills Depth</span>
                    <Code2 className="w-3.5 h-3.5 text-violet-400" />
                  </div>
                  <div className="text-lg font-bold text-white">
                    {Math.round(explainableScore.breakdown?.skills_score || 0)}%
                  </div>
                  <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-violet-400 h-full rounded-full"
                      style={{ width: `${explainableScore.breakdown?.skills_score || 0}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Projects Stack</span>
                    <FolderGit2Icon />
                  </div>
                  <div className="text-lg font-bold text-white">
                    {Math.round(explainableScore.breakdown?.projects_score || 0)}%
                  </div>
                  <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-emerald-400 h-full rounded-full"
                      style={{ width: `${explainableScore.breakdown?.projects_score || 0}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Experience Depth</span>
                    <Briefcase className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <div className="text-lg font-bold text-white">
                    {Math.round(explainableScore.breakdown?.experience_score || 0)}%
                  </div>
                  <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-blue-400 h-full rounded-full"
                      style={{ width: `${explainableScore.breakdown?.experience_score || 0}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Presentation</span>
                    <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="text-lg font-bold text-white">
                    {Math.round(explainableScore.breakdown?.presentation_score || 0)}%
                  </div>
                  <div className="w-full bg-white/10 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-amber-400 h-full rounded-full"
                      style={{ width: `${explainableScore.breakdown?.presentation_score || 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Prompt banner if AI not run yet on this resume */}
          {!explainableScore && (
            <div className="p-5 rounded-2xl bg-gradient-to-r from-violet-50 via-indigo-50 to-purple-50 border border-violet-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <Sparkles className="w-6 h-6 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Want Deep AI Analysis & Scoring?</h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Trigger genuine LLM evaluation to generate explainable scores, extract soft skills, detect weaknesses, and receive actionable career recommendations.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                loading={isAiAnalyzing}
                onClick={() => handleTriggerAiDiagnostic(activeResumeId)}
                icon={Sparkles}
              >
                Run AI Diagnostic
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Technical Skills Extracted */}
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5 text-violet-700">
                  <Code2 className="w-5 h-5" />
                  <h4 className="font-bold text-slate-900 text-sm">Extracted Technical Skills</h4>
                </div>
                <Badge variant="violet" size="sm">
                  {techSkills.length} Identified
                </Badge>
              </div>

              {techSkills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {techSkills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No technical skills detected in text.</p>
              )}
            </Card>

            {/* Soft Skills Extracted */}
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5 text-emerald-700">
                  <Zap className="w-5 h-5" />
                  <h4 className="font-bold text-slate-900 text-sm">Demonstrated Soft Skills</h4>
                </div>
                <Badge variant="success" size="sm">
                  {softSkills.length} Identified
                </Badge>
              </div>

              {softSkills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {softSkills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Run AI Diagnostic to extract soft skills and professional competencies.
                </p>
              )}
            </Card>

            {/* Education Extracted */}
            <Card className="p-6">
              <div className="flex items-center gap-2.5 mb-4 text-violet-700">
                <BookOpen className="w-5 h-5" />
                <h4 className="font-bold text-slate-900 text-sm">Education Credentials</h4>
              </div>
              {deduplicatedEducation.length > 0 ? (
                deduplicatedEducation.map((edu, idx) => (
                  <div key={idx} className="space-y-1 mb-3 last:mb-0">
                    <h5 className="font-semibold text-sm text-slate-900">{edu.degree}</h5>
                    <p className="text-xs text-slate-600">
                      {edu.institution}
                      {(edu.graduation_year || edu.year) ? ` • ${edu.graduation_year || edu.year}` : ''}
                    </p>
                    {edu.gpa && <p className="text-xs font-semibold text-violet-600">GPA: {edu.gpa}</p>}
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">Education section not parsed.</p>
              )}
            </Card>

            {/* Projects Extracted */}
            <Card className="p-6">
              <div className="flex items-center gap-2.5 mb-4 text-violet-700">
                <FileText className="w-5 h-5" />
                <h4 className="font-bold text-slate-900 text-sm">Demonstrated Projects</h4>
              </div>
              <div className="space-y-4">
                {analysisResult.projects && analysisResult.projects.length > 0 ? (
                  analysisResult.projects.map((proj, idx) => (
                    <div key={idx} className="border-l-2 border-violet-500 pl-3">
                      <h5 className="font-semibold text-xs text-slate-900">{proj.title}</h5>
                      {proj.technologies && Array.isArray(proj.technologies) && proj.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {proj.technologies.map((t, ti) => (
                            <span key={ti} className="text-[10px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 font-medium border border-violet-100">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                      {proj.tech && !proj.technologies && (
                        <p className="text-[11px] text-violet-700 font-medium mt-0.5">{proj.tech}</p>
                      )}
                      <p className="text-xs text-slate-500 mt-1">{proj.description}</p>
                      {proj.impact && (
                        <p className="text-[11px] text-emerald-600 font-medium mt-1">Impact: {proj.impact}</p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No specific project blocks detected.</p>
                )}
              </div>
            </Card>

            {/* Experience Extracted (Full width) */}
            <div className="md:col-span-2">
              <Card className="p-6">
                <div className="flex items-center gap-2.5 mb-4 text-violet-700">
                  <Briefcase className="w-5 h-5" />
                  <h4 className="font-bold text-slate-900 text-sm">Professional Experience & Internships</h4>
                </div>
                <div className="space-y-4">
                  {analysisResult.experience && analysisResult.experience.length > 0 ? (
                    analysisResult.experience.map((exp, idx) => (
                      <div key={idx} className="border-l-2 border-slate-300 pl-3">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                          <h5 className="font-semibold text-xs text-slate-900">{exp.role}</h5>
                          <span className="text-[11px] text-slate-500">{exp.company} • {exp.duration || exp.period || 'Duration not stated'}</span>
                        </div>
                        {exp.summary && <p className="text-xs text-slate-600 mt-1">{exp.summary}</p>}
                        {exp.responsibilities && Array.isArray(exp.responsibilities) && exp.responsibilities.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {exp.responsibilities.map((resp, ri) => (
                              <li key={ri} className="text-xs text-slate-600 flex items-start gap-1.5">
                                <span className="text-violet-600 font-bold">•</span>
                                <span>{resp}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">No previous work experience specified.</p>
                  )}
                </div>
              </Card>
            </div>
          </div>

          {/* Diagnostic Critique & Recommendations */}
          {(strengths.length > 0 || weaknesses.length > 0 || suggestions.length > 0) && (
            <Card className="p-6 bg-gradient-to-br from-slate-900 to-navy-950 text-white">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2 text-violet-400">
                  <Sparkles className="w-5 h-5" />
                  <h4 className="font-bold text-sm tracking-wide uppercase">AI Diagnostic Critique & Action Plan</h4>
                </div>
                <span className="text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2.5 py-0.5 rounded-full">
                  {heuristicFeedback?.overall_rating || explainableScore?.rating_category || 'Evaluated'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
                {/* Strengths */}
                <div>
                  <h5 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Key Strengths
                  </h5>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {strengths.map((str, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold">•</span>
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Weaknesses / Gaps */}
                <div>
                  <h5 className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> Areas for Improvement
                  </h5>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {weaknesses.map((imp, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-amber-400 font-bold">•</span>
                        <span>{imp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actionable Suggestions */}
                <div className="md:col-span-2 lg:col-span-1">
                  <h5 className="text-xs font-semibold text-violet-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" /> Actionable Suggestions
                  </h5>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {suggestions.length > 0 ? (
                      suggestions.map((sug, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-violet-400 font-bold">{idx + 1}.</span>
                          <span>{sug}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-slate-400 italic">
                        Run AI Diagnostic to view personalized step-by-step suggestions.
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </Card>
          )}
        </div>
      ) : (
        <Card className="p-10 text-center text-slate-400 bg-white">
          <FileText className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <p className="text-sm font-medium text-slate-600">No Resume Analyzed Yet</p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Upload your PDF resume above to extract skills, review education, inspect projects, and view diagnostic feedback.
          </p>
        </Card>
      )}
    </div>
  );
};

// Mini inline icon helper
const FolderGit2Icon = () => (
  <svg
    className="w-3.5 h-3.5 text-emerald-400"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5" />
    <circle cx="13" cy="18" r="2" />
    <circle cx="20" cy="14" r="2" />
    <path d="M13 16v-2a2 2 0 0 1 2-2h3" />
  </svg>
);

export default ResumeAnalyzerPage;
