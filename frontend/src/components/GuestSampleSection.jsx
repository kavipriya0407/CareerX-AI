import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  GraduationCap,
  Code2,
  TrendingUp,
  Briefcase,
  History,
  Target,
  BrainCircuit,
  ShieldCheck,
} from 'lucide-react';
import Card from './Card';
import Button from './Button';
import Badge from './Badge';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  loadGuestSessionAnalysis,
  purgeStaleGuestStorage,
  saveGuestSessionAnalysis,
} from '../utils/guestStorage';

const SAMPLE_ANALYSIS = {
  filename: 'Aarav_Patel_CS_2026.pdf',
  analysis_source: 'ai',
  readiness_score: 84,
  rating_category: 'Competitive',
  score_rationale:
    'Strong backend and full-stack project alignment with measurable API performance outcomes and clean academic credentials.',
  technical_skills: ['Python', 'FastAPI', 'React', 'PostgreSQL', 'Docker', 'SQL', 'Git', 'REST APIs'],
  soft_skills: ['Problem Solving', 'Technical Documentation', 'Agile Collaboration'],
  education: [
    {
      degree: 'B.Tech in Computer Science & Engineering',
      institution: 'National Institute of Technology',
      graduation_year: '2026',
      gpa: '8.8 / 10 CGPA',
    },
  ],
  projects_count: 3,
  experience_count: 1,
  strengths: [
    'Clear full-stack engineering depth combining Python/FastAPI APIs with React and PostgreSQL.',
    'Projects include concrete system architecture details and database modeling.',
    'Concise academic section with strong CS coursework and verifiable GPA.',
  ],
  improvement_areas: [
    'Add automated CI/CD and Pytest coverage metrics to highlight production engineering rigor.',
    'Quantify latency, throughput, or user-impact outcomes on each project bullet.',
    'Include cloud deployment observability and caching strategies (Redis / monitoring).',
  ],
  guest_mode: false,
};

const LOCKED_UNLOCK_ITEMS = [
  {
    icon: History,
    title: 'Saved Resume History',
    desc: 'Track score improvements across revisions and revisit any past diagnostic.',
  },
  {
    icon: Target,
    title: '7+ Track Skill Gap Analysis',
    desc: 'Benchmark skills against Backend, AI/ML, Full-Stack, and Cloud roles.',
  },
  {
    icon: BrainCircuit,
    title: 'AI Mock Interview Prep',
    desc: 'Practice project-specific technical & HR questions with scored feedback.',
  },
  {
    icon: TrendingUp,
    title: 'Verified Learning Roadmap',
    desc: 'Get curated courses and monitor readiness growth over time.',
  },
];

const GuestSampleSection = () => {
  const { isAuthenticated, user } = useAuth();
  const fileInputRef = useRef(null);

  const [guestResult, setGuestResult] = useState(() => loadGuestSessionAnalysis());
  const [activeView, setActiveView] = useState(() =>
    loadGuestSessionAnalysis() ? 'guest' : 'sample'
  );
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Purge any legacy localStorage guest data on mount and keep session state synced with auth
  useEffect(() => {
    purgeStaleGuestStorage();
    const sessionResult = loadGuestSessionAnalysis();
    setGuestResult(sessionResult);
    if (!sessionResult) {
      setActiveView('sample');
      setSelectedFile(null);
      setUploadError('');
    }
  }, [isAuthenticated]);

  const displayedData = activeView === 'guest' ? guestResult : SAMPLE_ANALYSIS;
  const isShowingGuest = activeView === 'guest' && Boolean(guestResult);
  const isShowingEmptyGuest = activeView === 'guest' && !guestResult;
  const hasUsedGuestLimit = Boolean(guestResult);

  const validateAndSelectFile = (file) => {
    setUploadError('');
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Only PDF files (.pdf) are supported in Guest Mode.');
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File size exceeds the 5MB maximum limit.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleFileChange = (e) => {
    validateAndSelectFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (hasUsedGuestLimit || isAnalyzing) return;
    validateAndSelectFile(e.dataTransfer.files?.[0]);
  };

  const handleGuestAnalyze = async () => {
    if (hasUsedGuestLimit) {
      setUploadError('Guest Mode allows 1 free resume analysis. Create a free account to analyze more resumes.');
      return;
    }
    if (!selectedFile) {
      setUploadError('Please choose a PDF resume first.');
      return;
    }

    setIsAnalyzing(true);
    setUploadError('');

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await api.post('/resume/guest-analyze', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Cache-Control': 'no-cache, no-store',
          Pragma: 'no-cache',
        },
        timeout: 60000,
      });

      const payload = {
        ...response.data,
        guest_mode: true,
        analyzed_at: new Date().toISOString(),
      };
      saveGuestSessionAnalysis(payload);
      setGuestResult(payload);
      setActiveView('guest');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail) {
        setUploadError(typeof detail === 'string' ? detail : 'Failed to analyze resume.');
      } else if (err?.code === 'ECONNABORTED') {
        setUploadError('Request timed out while waking up the analysis server. Please try once more.');
      } else {
        setUploadError('Unable to analyze this PDF right now. Please try again in a moment.');
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const scoreValue = Math.round(displayedData?.readiness_score || 0);

  return (
    <section id="sample-analysis" className="py-20 bg-white border-b border-slate-100">
      <div id="guest-mode" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5 text-violet-600" />
            <span>Interactive Sample &amp; Guest Mode</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
            Preview a Real AI Resume Analysis — or Try It Free as a Guest
          </h2>
          <p className="mt-3 text-slate-600 text-base">
            Inspect our structured scoring output below or upload <strong>one resume in Guest Mode</strong> without creating an account.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Sample / Guest Analysis Viewer */}
          <div className="lg:col-span-7">
            <Card className="p-6 sm:p-8 border-slate-200 shadow-lg">
              {/* View Switcher & Metadata Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-100">
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveView('sample')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeView === 'sample'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sample Resume Analysis
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('guest')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeView === 'guest'
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Guest Resume Analyzer {guestResult ? '(Ready)' : '(Empty)'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={isShowingGuest ? 'success' : isShowingEmptyGuest ? 'default' : 'violet'}>
                    {isShowingGuest
                      ? displayedData.analysis_source === 'ai'
                        ? 'Guest AI Diagnostic'
                        : 'Guest PyMuPDF Diagnostic'
                      : isShowingEmptyGuest
                      ? 'Ready for 1 Free Scan'
                      : 'Sample Preview'}
                  </Badge>
                </div>
              </div>

              {isShowingEmptyGuest ? (
                <div className="mt-6 py-12 px-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center mb-3">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Your Guest Resume Analyzer is Empty
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Every new visitor starts with a clean slate. Upload one PDF resume on the right to view your readiness score, skills, and AI feedback for this session.
                  </p>
                </div>
              ) : (
                <>
                  {/* File + Score Summary Row */}
              <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-gradient-to-br from-violet-950 via-navy-950 to-indigo-950 text-white">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-violet-300 font-medium">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="truncate">{displayedData.filename}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-semibold text-white">
                      {displayedData.rating_category || 'Evaluated'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-violet-200">
                      {displayedData.projects_count ?? 0} Projects · {displayedData.experience_count ?? 0} Experience
                    </span>
                  </div>
                  {displayedData.score_rationale && (
                    <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                      {displayedData.score_rationale}
                    </p>
                  )}
                </div>

                <div className="shrink-0 flex sm:flex-col items-baseline sm:items-end justify-between border-t sm:border-t-0 sm:border-l border-white/10 pt-3 sm:pt-0 sm:pl-5">
                  <span className="text-[11px] uppercase tracking-wider text-violet-300 font-semibold">
                    Resume Score
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-4xl font-black text-white">{scoreValue}</span>
                    <span className="text-xs text-violet-300">/ 100</span>
                  </div>
                </div>
              </div>

              {/* Skills & Education Grid */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <Code2 className="w-3.5 h-3.5 text-violet-600" />
                      Detected Skills
                    </span>
                    <span className="text-xs font-semibold text-violet-600">
                      {(displayedData.technical_skills || []).length} found
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(displayedData.technical_skills || []).slice(0, 10).map((skill) => (
                      <span
                        key={skill}
                        className="text-xs px-2 py-1 rounded-md bg-white border border-slate-200 text-slate-700 font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                    {(displayedData.technical_skills || []).length === 0 && (
                      <span className="text-xs text-slate-500">No technical skills matched.</span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                    <GraduationCap className="w-3.5 h-3.5 text-violet-600" />
                    Education Summary
                  </div>
                  <div className="space-y-2">
                    {(displayedData.education || []).slice(0, 2).map((edu, idx) => (
                      <div key={idx} className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200/80">
                        <div className="font-semibold text-slate-900">
                          {edu.degree || 'Academic Credential'}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {[edu.institution, edu.graduation_year || edu.year, edu.gpa]
                            .filter(Boolean)
                            .join(' · ') || 'Extracted from resume'}
                        </div>
                      </div>
                    ))}
                    {(!displayedData.education || displayedData.education.length === 0) && (
                      <div className="text-xs text-slate-500">
                        Education details were not explicitly detected in this summary.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Strengths & Improvement Suggestions */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Key Strengths
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {(displayedData.strengths || []).slice(0, 3).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/70">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    AI Improvement Tips
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {(displayedData.improvement_areas || []).slice(0, 3).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-amber-600 font-bold mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Guest Ephemeral Notice */}
              {isShowingGuest && !isAuthenticated && (
                <div className="mt-5 p-3.5 rounded-xl bg-violet-50 border border-violet-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-violet-900">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-violet-600 shrink-0" />
                    <span>
                      <strong>Guest Preview Only:</strong> Register to save this analysis permanently and unlock all 8 career modules.
                    </span>
                  </div>
                  <Link to="/register" className="shrink-0">
                    <Button size="sm" variant="primary">Create Free Account</Button>
                  </Link>
                </div>
              )}
                </>
              )}
            </Card>
          </div>

          {/* Right Column: Guest Mode Upload & Registration Unlock Panel */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-6 border-slate-200 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                  <UploadCloud className="w-5 h-5 text-violet-600" />
                  Try Guest Mode
                </h3>
                <Badge variant={hasUsedGuestLimit ? 'warning' : 'violet'}>
                  {isAuthenticated ? 'Signed In' : hasUsedGuestLimit ? '1 / 1 Used' : '1 Free Scan'}
                </Badge>
              </div>

              {isAuthenticated ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      Signed in as <strong>{user?.full_name || user?.email}</strong>. You have unlimited resume analyses, saved history, and full module access.
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Link to="/resume-analyzer" className="flex-1">
                      <Button variant="primary" className="w-full" icon={Sparkles}>
                        Open Resume Analyzer
                      </Button>
                    </Link>
                    <Link to="/dashboard" className="flex-1">
                      <Button variant="outline" className="w-full" icon={ArrowRight}>
                        Go to Dashboard
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : hasUsedGuestLimit ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                      Guest Limit Reached (1 / 1 Free Resume Used)
                    </div>
                    <p className="leading-relaxed">
                      You already analyzed <strong>{guestResult?.filename}</strong> in Guest Mode. Create a free student account to upload more resumes, save analysis history, and access personalized insights.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <Link to="/register" className="flex-1">
                      <Button variant="primary" className="w-full" icon={ArrowRight}>
                        Register Free Account
                      </Button>
                    </Link>
                    <Link to="/login" className="flex-1">
                      <Button variant="outline" className="w-full">
                        Sign In
                      </Button>
                    </Link>
                  </div>

                  {activeView !== 'guest' && (
                    <button
                      type="button"
                      onClick={() => setActiveView('guest')}
                      className="w-full text-center text-xs font-semibold text-violet-600 hover:text-violet-700"
                    >
                      View Your Guest Analysis Result &rarr;
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Upload one text-based PDF resume (up to 5MB) to get an instant score, detected skills, and AI feedback without signing in.
                  </p>

                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 hover:border-violet-400 bg-slate-50/80 hover:bg-violet-50/40 p-6 text-center transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div className="w-10 h-10 mx-auto rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center mb-2.5">
                      <FileText className="w-5 h-5" />
                    </div>
                    {selectedFile ? (
                      <div className="text-xs">
                        <p className="font-semibold text-slate-900 truncate">{selectedFile.name}</p>
                        <p className="text-slate-500 mt-0.5">
                          {(selectedFile.size / 1024).toFixed(1)} KB · Ready for guest analysis
                        </p>
                      </div>
                    ) : (
                      <div className="text-xs">
                        <p className="font-semibold text-slate-800">
                          Drop your PDF resume here or click to browse
                        </p>
                        <p className="text-slate-500 mt-1">PDF only · Max 5MB · Not stored on server</p>
                      </div>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    loading={isAnalyzing}
                    onClick={handleGuestAnalyze}
                    className="w-full"
                    icon={Sparkles}
                  >
                    {isAnalyzing ? 'Analyzing Resume...' : 'Analyze Resume in Guest Mode'}
                  </Button>
                </div>
              )}
            </Card>

            {/* Unlock Full Features Card */}
            <Card className="p-6 bg-slate-50 border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-violet-600" />
                  Unlock with Free Registration
                </h4>
                <span className="text-[11px] font-semibold text-violet-600">Free Student Account</span>
              </div>

              <div className="space-y-3">
                {LOCKED_UNLOCK_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-violet-600 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                        <div className="text-[11px] text-slate-500 leading-snug">{item.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!isAuthenticated && (
                <div className="mt-5 pt-4 border-t border-slate-200 flex items-center gap-2.5">
                  <Link to="/register" className="flex-1">
                    <Button variant="primary" size="sm" className="w-full" icon={ArrowRight}>
                      Create Account
                    </Button>
                  </Link>
                  <Link to="/login" className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      Sign In
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GuestSampleSection;
