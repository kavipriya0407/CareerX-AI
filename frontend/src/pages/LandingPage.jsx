import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  FileText,
  Target,
  Compass,
  GraduationCap,
  Award,
  Zap,
  TrendingUp,
  Shield,
  ChevronRight,
  PlayCircle,
  Rocket,
  ShieldCheck,
  MessageSquareText,
  PenSquare
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Button from '../components/Button';
import Card from '../components/Card';
import HeroIllustration from '../components/HeroIllustration';
import GuestSampleSection from '../components/GuestSampleSection';

const LandingPage = () => {
  return (
    <div id="top" className="min-h-screen bg-[#F7F6FC] text-slate-900 selection:bg-violet-500 selection:text-white">
      {/* Navigation */}
      <Navbar />

      {/* Hero Section — Purple/Lavender Gradient Split */}
      <section className="relative pt-10 pb-16 sm:pt-14 sm:pb-24 overflow-hidden bg-gradient-to-br from-[#F5F3FF] via-[#FFFFFF] to-[#EDE9FE]/70 border-b border-violet-100">
        {/* Background glow orbs */}
        <div className="absolute -top-16 -left-16 w-[420px] h-[420px] bg-violet-300/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/4 right-0 w-[480px] h-[420px] bg-indigo-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy & CTAs */}
            <div className="lg:col-span-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-violet-200 text-violet-700 text-xs font-semibold shadow-sm mb-6">
                <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                <span>AI-Powered Student Career Platform</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-black tracking-tight text-[#14133B] leading-[1.12]">
                Build Your <br />
                Dream Career with <br />
                <span className="bg-gradient-to-r from-[#7C3AED] via-[#6D28D9] to-[#4F46E5] bg-clip-text text-transparent">
                  CareerX AI
                </span>
              </h1>

              <p className="mt-4 text-lg sm:text-xl font-extrabold text-[#1E1B4B] tracking-tight">
                Analyze. Improve. Grow.
              </p>

              <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
                Your all-in-one AI-powered platform for resume analysis, career guidance, and personalized skill development.
              </p>

              {/* CTA Group */}
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5">
                <Link to="/register" className="w-full sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto px-7 rounded-2xl shadow-lg shadow-violet-500/25 text-base" icon={ArrowRight}>
                    Start Free Now
                  </Button>
                </Link>
                <a href="#sample-analysis" className="w-full sm:w-auto">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto px-7 rounded-2xl bg-white/90 text-base" icon={PlayCircle}>
                    Learn More
                  </Button>
                </a>
              </div>

              {/* Feature Highlights Row */}
              <div id="features" className="mt-10 pt-6 border-t border-violet-200/60 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs sm:text-sm font-semibold text-slate-700">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                    <Zap className="w-4 h-4" />
                  </div>
                  <span>AI Powered by Gemini</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span>Secure &amp; Private</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                    <Rocket className="w-4 h-4" />
                  </div>
                  <span>Built for Students</span>
                </div>
              </div>
            </div>

            {/* Right Student Illustration */}
            <div className="lg:col-span-6">
              <HeroIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* Sample Resume Analysis & Guest Mode */}
      <GuestSampleSection />

      {/* Modules Feature Grid */}
      <section id="modules" className="py-20 bg-[#F7F6FC]">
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
                icon: PenSquare,
                title: "ATS Resume Builder",
                desc: "Craft clean single-column ATS resumes with Gemini bullet enhancement, live preview, and instant PDF export.",
                link: "/resume-builder",
                tag: "ATS Builder"
              },
              {
                icon: MessageSquareText,
                title: "AI Career Assistant",
                desc: "Ask Gemini coding, SQL, Java, Python, resume, and campus placement questions with beginner-friendly explanations.",
                link: "/assistant",
                tag: "Gemini Chat"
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
      <footer className="bg-[#14133B] text-white py-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#4F46E5] flex items-center justify-center text-white font-bold">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-lg tracking-tight">CareerX AI</span>
                <p className="text-xs text-violet-200/70">Dream • Prepare • Achieve</p>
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
