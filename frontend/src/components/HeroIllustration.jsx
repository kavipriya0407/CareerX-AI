import React from 'react';
import { FileText, Bot, PenSquare, GraduationCap, Heart } from 'lucide-react';

const HeroIllustration = () => {
  return (
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      {/* Main Purple Wave Backdrop Card */}
      <div className="relative rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#EDE9FE] via-[#DDD6FE]/70 to-[#C4B5FD]/60 p-4 sm:p-6 shadow-[0_24px_60px_-15px_rgba(91,33,182,0.22)] border border-white/80">
        <svg
          viewBox="0 0 520 430"
          className="w-full h-auto drop-shadow-sm"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Student using CareerX AI on a laptop"
        >
          <defs>
            <linearGradient id="heroWave1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6D28D9" />
              <stop offset="55%" stopColor="#4C1D95" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
            <linearGradient id="heroWave2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#4338CA" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="hoodieGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#5B21B6" />
            </linearGradient>
            <linearGradient id="laptopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
            <linearGradient id="skinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FDE2CF" />
              <stop offset="100%" stopColor="#F6C3A4" />
            </linearGradient>
          </defs>

          {/* Soft ambient glow */}
          <circle cx="345" cy="175" r="150" fill="#A78BFA" fillOpacity="0.22" />
          <circle cx="170" cy="130" r="90" fill="#FFFFFF" fillOpacity="0.55" />

          {/* Sweeping dark purple-navy wave */}
          <path
            d="M40 360 C110 295, 195 315, 255 245 C315 175, 395 140, 505 160 L505 420 L40 420 Z"
            fill="url(#heroWave1)"
          />
          <path
            d="M110 390 C205 335, 285 330, 355 255 C415 190, 465 185, 510 205 L510 420 L110 420 Z"
            fill="url(#heroWave2)"
          />

          {/* Floating growth chart line */}
          <path
            d="M368 188 L398 164 L424 174 L468 128"
            stroke="#C4B5FD"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M454 128 L469 127 L468 142"
            stroke="#C4B5FD"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Floating graduation cap top-right */}
          <g transform="translate(390, 58) rotate(8)" opacity="0.9">
            <polygon points="35,0 70,15 35,30 0,15" fill="#4C1D95" />
            <path d="M15,21 L15,36 C15,41 55,41 55,36 L55,21" fill="#6D28D9" />
            <line x1="65" y1="16" x2="65" y2="38" stroke="#A78BFA" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="65" cy="40" r="3.5" fill="#C4B5FD" />
          </g>

          {/* Desk surface */}
          <rect x="135" y="314" width="320" height="14" rx="7" fill="#312E81" />

          {/* Student Hair Back */}
          <path
            d="M254 125 C254 88, 326 88, 326 125 L334 198 C334 214, 246 214, 246 198 Z"
            fill="#1E1B4B"
          />

          {/* Student Hoodie Torso */}
          <path
            d="M226 296 C230 228, 255 204, 290 204 C325 204, 350 228, 354 296 Z"
            fill="url(#hoodieGrad)"
          />
          {/* Hoodie collar & drawstrings */}
          <path
            d="M262 206 Q290 230 318 206"
            stroke="#DDD6FE"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <line x1="278" y1="220" x2="275" y2="256" stroke="#EDE9FE" strokeWidth="3" strokeLinecap="round" />
          <line x1="302" y1="220" x2="305" y2="256" stroke="#EDE9FE" strokeWidth="3" strokeLinecap="round" />

          {/* Neck & Head */}
          <rect x="279" y="180" width="22" height="26" rx="10" fill="url(#skinGrad)" />
          <circle cx="290" cy="148" r="36" fill="url(#skinGrad)" />

          {/* Hair Bangs */}
          <path
            d="M254 146 C255 110, 325 110, 326 146 C318 128, 298 122, 290 132 C280 120, 263 128, 254 146 Z"
            fill="#1E1B4B"
          />

          {/* Facial features */}
          <circle cx="277" cy="149" r="3.5" fill="#1E1B4B" />
          <circle cx="303" cy="149" r="3.5" fill="#1E1B4B" />
          <circle cx="278" cy="148" r="1.2" fill="#FFFFFF" />
          <circle cx="304" cy="148" r="1.2" fill="#FFFFFF" />
          <ellipse cx="268" cy="157" rx="5.5" ry="3" fill="#FDA4AF" fillOpacity="0.45" />
          <ellipse cx="312" cy="157" rx="5.5" ry="3" fill="#FDA4AF" fillOpacity="0.45" />
          <path
            d="M281 163 Q290 171 299 163"
            stroke="#9D174D"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Arms resting toward laptop */}
          <path
            d="M234 252 Q216 285 245 300"
            stroke="#7C3AED"
            strokeWidth="22"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M346 252 Q364 285 335 300"
            stroke="#7C3AED"
            strokeWidth="22"
            strokeLinecap="round"
            fill="none"
          />

          {/* Laptop */}
          <rect x="220" y="238" width="140" height="82" rx="10" fill="url(#laptopGrad)" />
          <rect x="223" y="241" width="134" height="76" rx="8" stroke="#64748B" strokeWidth="1" strokeOpacity="0.4" />
          {/* Graduation cap emblem on laptop back */}
          <g transform="translate(277, 267)" opacity="0.75">
            <polygon points="13,0 26,6 13,12 0,6" fill="#C4B5FD" />
            <path d="M5,8 L5,14 C5,16 21,16 21,14 L21,8" fill="#A78BFA" />
          </g>
          {/* Laptop base */}
          <path d="M202 316 L378 316 L368 326 L212 326 Z" fill="#0F172A" />
        </svg>

        {/* Floating Action Pill 1: Analyze Resume */}
        <div className="animate-float-slow absolute top-7 left-3 sm:left-6 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2.5 shadow-lg shadow-violet-900/10 border border-violet-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-slate-900">Analyze</p>
            <p className="text-[11px] font-semibold text-violet-600">Resume</p>
          </div>
        </div>

        {/* Floating Action Pill 2: Get Career Guidance */}
        <div className="animate-float-delayed absolute top-[38%] left-2 sm:left-4 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2.5 shadow-lg shadow-violet-900/10 border border-violet-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-slate-900">Get Career</p>
            <p className="text-[11px] font-semibold text-violet-600">Guidance</p>
          </div>
        </div>

        {/* Floating Action Pill 3: Build Resume */}
        <div className="animate-float-slow absolute bottom-12 left-4 sm:left-8 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2.5 shadow-lg shadow-violet-900/10 border border-violet-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
            <PenSquare className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-slate-900">Build</p>
            <p className="text-[11px] font-semibold text-violet-600">Resume</p>
          </div>
        </div>

        {/* Bottom-right Mission Tag */}
        <div className="absolute bottom-5 right-6 text-right">
          <p className="text-sm sm:text-base font-bold italic text-violet-100 tracking-wide drop-shadow flex items-center gap-1.5">
            <span>Your Career, Our Mission</span>
            <Heart className="w-3.5 h-3.5 text-violet-300 fill-violet-300" />
          </p>
        </div>
      </div>
    </div>
  );
};

export default HeroIllustration;
