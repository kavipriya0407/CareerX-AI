import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  UploadCloud,
  FileText,
  CheckCircle2,
  XCircle,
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
  FolderGit2,
  Compass,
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

const ROLE_OPTIONS = [
  { slug: 'python-developer', title: 'Python Developer' },
  { slug: 'java-developer', title: 'Java Developer' },
  { slug: 'data-analyst', title: 'Data Analyst' },
  { slug: 'data-scientist', title: 'Data Scientist' },
  { slug: 'machine-learning-engineer', title: 'Machine Learning Engineer' },
  { slug: 'full-stack-developer', title: 'Full Stack Developer' },
  { slug: 'ai-engineer', title: 'AI Engineer' },
];

const SAMPLE_ROLE_EVALUATIONS = [
  {
    role_slug: 'full-stack-developer',
    role_title: 'Full Stack Developer',
    match_percentage: 70.8,
    compatibility_level: 'Competitive',
    total_required_skills: 12,
    matched_skills_count: 8,
    missing_skills_count: 4,
    existing_skills: ['JavaScript', 'React.js', 'HTML5', 'CSS3', 'FastAPI', 'PostgreSQL', 'REST APIs', 'Git'],
    missing_skills: ['TypeScript', 'Node.js', 'Tailwind CSS', 'Docker'],
    rationale: 'Matched 8/12 required skills across frontend UI and REST API backend development.',
  },
  {
    role_slug: 'ai-engineer',
    role_title: 'AI Engineer',
    match_percentage: 45.5,
    compatibility_level: 'Developing',
    total_required_skills: 11,
    matched_skills_count: 5,
    missing_skills_count: 6,
    existing_skills: ['Python', 'FastAPI', 'Docker', 'Git', 'PyTorch'],
    missing_skills: ['LLM APIs', 'Prompt Engineering', 'RAG Architecture', 'Vector DBs', 'LangChain', 'Embeddings'],
    rationale: 'Strong Python/API base; add RAG and LLM orchestration to align closely.',
  },
  {
    role_slug: 'data-analyst',
    role_title: 'Data Analyst',
    match_percentage: 36.4,
    compatibility_level: 'High Growth Potential',
    total_required_skills: 11,
    matched_skills_count: 4,
    missing_skills_count: 7,
    existing_skills: ['SQL', 'Python', 'Pandas', 'Data Visualization'],
    missing_skills: ['NumPy', 'Data Cleaning', 'Tableau', 'PowerBI', 'Excel', 'Statistics', 'Exploratory Data Analysis'],
    rationale: 'SQL and Python detected; add BI visualization and statistics for analytics roles.',
  },
];

const SAMPLE_ANALYSIS = {
  filename: 'Sample_CS_Student_Resume.pdf',
  analysis_source: 'ai',
  readiness_score: 78,
  rating_category: 'Competitive',
  score_rationale:
    'Illustrative preview showing how CareerX AI separates Education, Skills, Projects, and Experience while calculating role-specific skill gaps.',
  technical_skills: ['Python', 'JavaScript', 'React.js', 'FastAPI', 'PostgreSQL', 'SQL', 'Git', 'REST APIs'],
  soft_skills: ['Problem Solving', 'Technical Documentation', 'Agile Collaboration'],
  education: [
    {
      degree: 'B.Tech in Computer Science & Engineering',
      institution: 'National Institute of Technology',
      graduation_year: '2026',
      gpa: '8.7 / 10 CGPA',
    },
  ],
  projects: [
    {
      title: 'Placement Readiness Web Portal',
      technologies: ['React.js', 'FastAPI', 'PostgreSQL'],
      description: 'Built role-based dashboards with REST APIs and relational schema modeling for student tracking.',
    },
    {
      title: 'Automated Document Parser CLI',
      technologies: ['Python', 'SQL', 'Git'],
      description: 'Extracted structured metadata from PDF documents and indexed parsed records for fast querying.',
    },
  ],
  experience: [
    {
      role: 'Software Engineering Intern',
      company: 'Example Tech Labs',
      period: 'May 2025 - Jul 2025',
      summary: 'Implemented API validation schemas, database migrations, and automated integration checks.',
    },
  ],
  projects_count: 2,
  experience_count: 1,
  selected_target_role: 'full-stack-developer',
  selected_target_role_title: 'Full Stack Developer',
  suggested_roles: SAMPLE_ROLE_EVALUATIONS,
  role_evaluations: SAMPLE_ROLE_EVALUATIONS,
  strengths: [
    'Clear separation between academic credentials, technical skills, projects, and internship experience.',
    'Relevant backend and frontend technologies backed by concrete project descriptions.',
    'Concise education entry without duplicated degree lines.',
  ],
  improvement_areas: [
    'Add TypeScript and Docker to close high-priority Full Stack Developer gaps.',
    'Quantify latency, throughput, or user-impact outcomes on each project bullet.',
    'Include automated testing metrics (Pytest / integration tests).',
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
    desc: 'Benchmark skills against Backend, AI/ML, Full-Stack, and Data roles.',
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
  const [selectedTargetRole, setSelectedTargetRole] = useState('');
  const [viewingRoleSlug, setViewingRoleSlug] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Purge any legacy localStorage guest data on mount and keep session state synced with auth
  useEffect(() => {
    purgeStaleGuestStorage();
    const sessionResult = loadGuestSessionAnalysis();
    setGuestResult(sessionResult);
    if (sessionResult?.selected_target_role) {
      setViewingRoleSlug(sessionResult.selected_target_role);
    }
    if (!sessionResult) {
      setActiveView('sample');
      setSelectedFile(null);
      setUploadError('');
      setViewingRoleSlug(SAMPLE_ANALYSIS.selected_target_role);
    }
  }, [isAuthenticated]);

  const displayedData = activeView === 'guest' ? guestResult : SAMPLE_ANALYSIS;
  const isShowingGuest = activeView === 'guest' && Boolean(guestResult);
  const isShowingEmptyGuest = activeView === 'guest' && !guestResult;
  const hasUsedGuestLimit = Boolean(guestResult);

  // Resolve the active role evaluation for genuine role-specific skill gaps
  const activeRoleEval = useMemo(() => {
    if (!displayedData) return null;
    const evals = displayedData.role_evaluations || [];
    if (viewingRoleSlug) {
      const matched = evals.find((r) => r.role_slug === viewingRoleSlug);
      if (matched) return matched;
    }
    if (displayedData.selected_target_role) {
      const matched = evals.find((r) => r.role_slug === displayedData.selected_target_role);
      if (matched) return matched;
    }
    if (displayedData.suggested_roles && displayedData.suggested_roles.length > 0) {
      return displayedData.suggested_roles[0];
    }
    return evals.find((r) => r.match_percentage > 0) || null;
  }, [displayedData, viewingRoleSlug]);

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
      setUploadError('Guest Mode allows 1 free resume analysis per session. Create a free account to analyze more resumes.');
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
    if (selectedTargetRole) {
      formData.append('target_role', selectedTargetRole);
    }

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
      setViewingRoleSlug(
        selectedTargetRole || payload.selected_target_role || payload.suggested_roles?.[0]?.role_slug || ''
      );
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

  const switchTab = (view) => {
    setActiveView(view);
    if (view === 'sample') {
      setViewingRoleSlug(SAMPLE_ANALYSIS.selected_target_role);
    } else if (guestResult) {
      setViewingRoleSlug(
        guestResult.selected_target_role || guestResult.suggested_roles?.[0]?.role_slug || ''
      );
    }
  };

  const scoreValue = Math.round(displayedData?.readiness_score || 0);
  const educationList = displayedData?.education || [];
  const techSkills = displayedData?.technical_skills || [];
  const softSkills = displayedData?.soft_skills || [];
  const projectsList = displayedData?.projects || [];
  const experienceList = displayedData?.experience || [];
  const suggestedRoles = displayedData?.suggested_roles || [];
  const availableEvaluations = displayedData?.role_evaluations || [];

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
            Pick your target role or let AI suggest best-fit careers based on your actual uploaded resume. <strong>Education, Skills, Projects, and Experience</strong> are analyzed separately.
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
                    onClick={() => switchTab('sample')}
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
                    onClick={() => switchTab('guest')}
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
                        : 'Guest Resume Diagnostic'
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
                    Every new visitor starts with a clean slate. Choose an optional target role and upload one PDF resume on the right to see your actual skills, education, projects, experience, and role-specific gaps.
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
                          {projectsList.length} Projects · {experienceList.length} Experience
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

                  {/* AI Role Suggestions & Target Role Gap Inspector */}
                  <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <Compass className="w-4 h-4 text-violet-600" />
                        Target Role Skill Gap Analysis
                      </div>
                      {availableEvaluations.length > 0 && (
                        <select
                          aria-label="Inspect target role"
                          value={activeRoleEval?.role_slug || ''}
                          onChange={(e) => setViewingRoleSlug(e.target.value)}
                          className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        >
                          <option value="">Select target role...</option>
                          {availableEvaluations.map((ev) => (
                            <option key={ev.role_slug} value={ev.role_slug}>
                              {ev.role_title} ({Math.round(ev.match_percentage)}% match)
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* AI Suggested Roles */}
                    {suggestedRoles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 mr-1">
                          AI Suggested:
                        </span>
                        {suggestedRoles.map((sr) => {
                          const isSelected = activeRoleEval?.role_slug === sr.role_slug;
                          return (
                            <button
                              key={sr.role_slug}
                              type="button"
                              onClick={() => setViewingRoleSlug(sr.role_slug)}
                              className={`text-[11px] px-2.5 py-1 rounded-full font-semibold border transition-colors ${
                                isSelected
                                  ? 'bg-violet-600 text-white border-violet-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                              }`}
                            >
                              {sr.role_title} · {Math.round(sr.match_percentage)}%
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Genuine Role-Specific Matched vs Missing Skills */}
                    {activeRoleEval ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="p-3 rounded-lg bg-emerald-50/80 border border-emerald-200/70">
                          <div className="text-[11px] font-bold text-emerald-800 mb-1.5 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Matched for {activeRoleEval.role_title} ({activeRoleEval.existing_skills.length}/{activeRoleEval.total_required_skills})
                          </div>
                          {activeRoleEval.existing_skills.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {activeRoleEval.existing_skills.map((sk) => (
                                <span key={sk} className="text-[11px] px-2 py-0.5 rounded bg-white text-emerald-800 border border-emerald-200 font-medium">
                                  {sk}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-emerald-700">No direct matches detected yet.</p>
                          )}
                        </div>

                        <div className="p-3 rounded-lg bg-rose-50/80 border border-rose-200/70">
                          <div className="text-[11px] font-bold text-rose-800 mb-1.5 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                            Missing for {activeRoleEval.role_title} ({activeRoleEval.missing_skills.length})
                          </div>
                          {activeRoleEval.missing_skills.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {activeRoleEval.missing_skills.slice(0, 8).map((sk) => (
                                <span key={sk} className="text-[11px] px-2 py-0.5 rounded bg-white text-rose-800 border border-rose-200 font-medium">
                                  {sk}
                                </span>
                              ))}
                              {activeRoleEval.missing_skills.length > 8 && (
                                <span className="text-[11px] px-1.5 py-0.5 text-rose-700 font-semibold">
                                  +{activeRoleEval.missing_skills.length - 8} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-[11px] text-emerald-700 font-medium">All core skills covered!</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Select a target role above to inspect role-specific missing skills based on your resume.
                      </p>
                    )}
                  </div>

                  {/* 4 Separated Resume Sections: Education, Skills, Projects, Experience */}
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* 1. Education */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                          <GraduationCap className="w-3.5 h-3.5 text-violet-600" />
                          Education
                        </span>
                        <span className="text-xs font-semibold text-violet-600">{educationList.length}</span>
                      </div>
                      <div className="space-y-2">
                        {educationList.length > 0 ? (
                          educationList.slice(0, 2).map((edu, idx) => (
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
                          ))
                        ) : (
                          <div className="text-xs text-slate-500">No education section detected in resume.</div>
                        )}
                      </div>
                    </div>

                    {/* 2. Skills (Technical & Soft) */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                          <Code2 className="w-3.5 h-3.5 text-violet-600" />
                          Skills
                        </span>
                        <span className="text-xs font-semibold text-violet-600">
                          {techSkills.length} tech{softSkills.length ? ` · ${softSkills.length} soft` : ''}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {techSkills.slice(0, 10).map((skill) => (
                          <span
                            key={skill}
                            className="text-xs px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                        {softSkills.slice(0, 4).map((skill) => (
                          <span
                            key={`soft-${skill}`}
                            className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                        {techSkills.length === 0 && softSkills.length === 0 && (
                          <span className="text-xs text-slate-500">No skills detected in resume text.</span>
                        )}
                      </div>
                    </div>

                    {/* 3. Projects */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                          <FolderGit2 className="w-3.5 h-3.5 text-violet-600" />
                          Projects
                        </span>
                        <span className="text-xs font-semibold text-violet-600">{projectsList.length}</span>
                      </div>
                      <div className="space-y-2">
                        {projectsList.length > 0 ? (
                          projectsList.slice(0, 2).map((proj, idx) => (
                            <div key={idx} className="text-xs bg-white p-2.5 rounded-lg border border-slate-200/80">
                              <div className="font-semibold text-slate-900">{proj.title || 'Project'}</div>
                              {Array.isArray(proj.technologies) && proj.technologies.length > 0 && (
                                <div className="text-[10px] text-violet-700 font-medium mt-0.5">
                                  {proj.technologies.join(', ')}
                                </div>
                              )}
                              {proj.description && (
                                <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{proj.description}</p>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="text-xs text-slate-500">No dedicated Projects section found in resume.</div>
                        )}
                      </div>
                    </div>

                    {/* 4. Experience */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                          <Briefcase className="w-3.5 h-3.5 text-violet-600" />
                          Experience
                        </span>
                        <span className="text-xs font-semibold text-violet-600">{experienceList.length}</span>
                      </div>
                      <div className="space-y-2">
                        {experienceList.length > 0 ? (
                          experienceList.slice(0, 2).map((exp, idx) => (
                            <div key={idx} className="text-xs bg-white p-2.5 rounded-lg border border-slate-200/80">
                              <div className="font-semibold text-slate-900">{exp.role || 'Role'}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {[exp.company, exp.duration || exp.period].filter(Boolean).join(' · ') || 'Details not stated'}
                              </div>
                              {exp.summary && (
                                <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{exp.summary}</p>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="text-xs text-slate-500">No work or internship experience section detected.</div>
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
                          <strong>Guest Session Only:</strong> Register to save this analysis permanently and unlock all 8 career modules.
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
                      You already analyzed <strong>{guestResult?.filename}</strong> in this session. Create a free student account to upload more resumes, save analysis history, and unlock personalized roadmaps.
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
                      onClick={() => switchTab('guest')}
                      className="w-full text-center text-xs font-semibold text-violet-600 hover:text-violet-700"
                    >
                      View Your Guest Analysis Result &rarr;
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Select a target role (or let AI auto-suggest best-fit roles) and upload one text-based PDF resume without signing in.
                  </p>

                  {/* Target Role Selector */}
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Target Role (Optional)
                    </label>
                    <select
                      value={selectedTargetRole}
                      onChange={(e) => setSelectedTargetRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    >
                      <option value="">Auto-Suggest Best Roles from Resume (AI)</option>
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role.slug} value={role.slug}>
                          {role.title}
                        </option>
                      ))}
                    </select>
                  </div>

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
                        <p className="text-slate-500 mt-1">PDF only · Max 5MB · Session only</p>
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
