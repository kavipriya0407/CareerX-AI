import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  FileText,
  Target,
  Compass,
  GraduationCap,
  Award,
  Zap,
  TrendingUp,
  Shield,
  Layers,
  ChevronRight
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Card from '../components/Card';
import GuestSampleSection from '../components/GuestSampleSection';

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-violet-500 selection:text-white">
      {/* Navigation */}
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-12 pb-20 sm:pt-20 sm:pb-28 overflow-hidden bg-gradient-to-b from-slate-50 via-white to-slate-50 border-b border-slate-100">
        {/* Background glow orbs */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-violet-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/3 right-10 w-[300px] h-[300px] bg-indigo-400/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center max-w-3xl mx-auto">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs sm:text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4 text-violet-600" />
              <span>Next-Generation Career Intelligence for Students</span>
              <span className="bg-violet-600 text-white text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-full">v1.0</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-950 leading-[1.15]">
              Bridge the gap between <br className="hidden sm:inline" />
              <span className="bg-gradient-to-r from-violet-600 via-indigo-600 to-navy-700 bg-clip-text text-transparent">
                College and Your Dream Career
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mt-6 text-lg sm:text-xl text-slate-600 leading-relaxed max-w-2xl mx-auto">
              Transform your resume into a personalized career roadmap. Get AI-driven skill gap detection, match analytics, verifiable course recommendations, and role-specific mock interviews.
            </p>

            {/* CTA Group */}
            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/resume-analyzer" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto shadow-lg shadow-violet-200 text-base" icon={Sparkles}>
                  Analyze Resume Free
                </Button>
              </Link>
              <Link to="/dashboard" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto text-base" icon={ArrowRight}>
                  Explore Live Demo
                </Button>
              </Link>
            </div>

            {/* Trust Points */}
            <div id="features" className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm font-medium text-slate-500">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>PyMuPDF Text Extraction</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>LLM Structured Diagnostics</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Explainable Readiness Scoring</span>
              </div>
            </div>
          </div>

          {/* Interactive Preview Showcase Card */}
          <div id="readiness" className="mt-14 max-w-5xl mx-auto">
            <div className="relative rounded-2xl p-2 bg-gradient-to-b from-slate-200/60 to-slate-100/30 border border-slate-200/80 shadow-2xl">
              <div className="rounded-xl overflow-hidden bg-white border border-slate-100 p-6 sm:p-8">
                {/* Top preview bar */}
                <div className="flex items-center justify-between pb-6 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-rose-400" />
                    <div className="w-3 h-3 rounded-full bg-amber-400" />
                    <div className="w-3 h-3 rounded-full bg-emerald-400" />
                    <span className="text-xs font-mono text-slate-400 ml-2">careerx-intelligence-engine // diagnostic-preview</span>
                  </div>
                  <Badge variant="violet">Live Readiness Analysis</Badge>
                </div>

                {/* Dashboard Snapshot Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                  {/* Readiness Score Card */}
                  <div className="p-5 rounded-xl bg-gradient-to-br from-violet-900 to-navy-950 text-white flex flex-col justify-between">
                    <div>
                      <span className="text-xs font-semibold text-violet-300 uppercase tracking-wider">Explainable Readiness</span>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-4xl font-black">78</span>
                        <span className="text-violet-300 text-sm">/ 100</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-2">
                        Calculated dynamically from your uploaded resume and selected target role
                      </p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-emerald-400 font-semibold">Live Diagnostic</span>
                      <span className="text-slate-400">Sample View</span>
                    </div>
                  </div>

                  {/* Skills Snapshot */}
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Top Detected Skills</span>
                        <span className="text-xs font-bold text-violet-600">8 Validated</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {['Python', 'FastAPI', 'PyTorch', 'SQL', 'Git', 'Docker'].map((sk) => (
                          <span key={sk} className="text-xs px-2 py-1 rounded-md bg-white border border-slate-200 text-slate-700 font-medium">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Gap Detection:</span>
                      <span className="text-violet-600 font-semibold">Role-Specific Gaps</span>
                    </div>
                  </div>

                  {/* AI Interview Simulation */}
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Mock Interview Engine</span>
                        <Badge variant="success">Feedback Ready</Badge>
                      </div>
                      <p className="text-xs text-slate-600 mt-2 font-medium italic">
                        "Can you explain gradient descent and why learning rate decay improves convergence?"
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500">
                      <span>Evaluation: <strong>8.5/10</strong></span>
                      <span className="text-violet-600 font-medium">Technical Deep Dive</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sample Resume Analysis & Guest Mode */}
      <GuestSampleSection />

      {/* Modules Feature Grid */}
      <section id="modules" className="py-20 bg-slate-50">
        <div id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-widest text-violet-600">Complete AI Suite</h2>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
              Eight Powerful Modules Engineered for Student Success
            </p>
            <p className="mt-3 text-slate-600 text-base">
              From raw resume PDF to confident interview performance, every tool is designed to accelerate your placement journey.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: FileText,
                title: "Resume Analyzer",
                desc: "Extract text seamlessly using PyMuPDF and receive structured evaluation on education, skills, and projects.",
                link: "/resume-analyzer",
                tag: "Module 2"
              },
              {
                icon: Target,
                title: "Skill Gap Detection",
                desc: "Benchmark your profile against industry standards for 7+ tech tracks to uncover high-impact missing competencies.",
                link: "/skill-gaps",
                tag: "Module 3"
              },
              {
                icon: Compass,
                title: "Career Recommendations",
                desc: "Get personalized match percentages, missing prerequisites, and tailored transition paths for tech roles.",
                link: "/career-recommendations",
                tag: "Module 4"
              },
              {
                icon: GraduationCap,
                title: "Verified Courses",
                desc: "Discover vetted learning resources and real certification programs to systematically close your knowledge gaps.",
                link: "/course-recommendations",
                tag: "Module 5"
              },
              {
                icon: Sparkles,
                title: "AI Interview Prep",
                desc: "Practice tailored HR and technical questions extracted from your specific resume projects with instant feedback.",
                link: "/interview-prep",
                tag: "Module 6"
              },
              {
                icon: Award,
                title: "Readiness Score",
                desc: "An objective, explainable readiness score across skills, projects, certifications, and mock interview performance.",
                link: "/readiness-score",
                tag: "Module 7"
              },
              {
                icon: TrendingUp,
                title: "Progress Tracker",
                desc: "Log daily skill acquisitions, track completion velocity, and view analytics charts over time.",
                link: "/progress-tracker",
                tag: "Module 8"
              },
              {
                icon: Shield,
                title: "Secure Architecture",
                desc: "Built with FastAPI, PostgreSQL, JWT authentication, and secure server-side LLM orchestration.",
                link: "/dashboard",
                tag: "Core Platform"
              }
            ].map((module, idx) => {
              const Icon = module.icon;
              return (
                <Card key={idx} hover className="p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                        {module.tag}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{module.title}</h3>
                    <p className="text-xs text-slate-500 mt-2 leading-relaxed">{module.desc}</p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-slate-100">
                    <Link
                      to={module.link}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 hover:text-violet-700"
                    >
                      Open Module <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 text-white py-12 border-t border-navy-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-white font-bold">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-lg tracking-tight">CareerX AI</span>
                <p className="text-xs text-slate-400">Intelligent Career Development Platform</p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-sm text-slate-400">
              <Link to="/dashboard" className="hover:text-white transition-colors">Dashboard</Link>
              <Link to="/resume-analyzer" className="hover:text-white transition-colors">Resume Analyzer</Link>
              <Link to="/interview-prep" className="hover:text-white transition-colors">AI Interview</Link>
              <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-navy-900 text-center text-xs text-slate-500">
            &copy; 2026 CareerX AI. Built for college students, final-year engineering projects, and modern recruitment readiness.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
