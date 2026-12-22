import React from 'react';
import { FileText, Bot, PenSquare, Sparkles, BrainCircuit, Heart } from 'lucide-react';

const HeroIllustration = () => {
  return (
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      <div className="relative rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-[#F7F4FF] via-[#EDE9FE] to-[#DDD6FE]/80 p-4 sm:p-6 shadow-[0_24px_60px_-15px_rgba(84,32,214,0.28)] border border-white/80">
        <svg
          viewBox="0 0 520 430"
          className="w-full h-auto drop-shadow-md"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="3D AI Student working on a laptop with CareerX AI"
        >
          <defs>
            <linearGradient id="aiWaveBg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5420D6" />
              <stop offset="55%" stopColor="#792EFF" />
              <stop offset="100%" stopColor="#4361EE" />
            </linearGradient>
            <linearGradient id="aiWaveDark" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3B14A8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#14133B" stopOpacity="0.95" />
            </linearGradient>
            <radialGradient id="studioGlow" cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#C4B5FD" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="shellWhite" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#EDE9FE" />
              <stop offset="100%" stopColor="#C4B5FD" />
            </linearGradient>
            <linearGradient id="hoodie3d" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#792EFF" />
              <stop offset="55%" stopColor="#5420D6" />
              <stop offset="100%" stopColor="#4361EE" />
            </linearGradient>
            <linearGradient id="visor3d" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#0B0A24" />
            </linearGradient>
            <linearGradient id="laptopShell" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="cyanNeon" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#A78BFA" />
            </linearGradient>
          </defs>

          {/* Studio Radial Aura */}
          <circle cx="310" cy="175" r="165" fill="url(#studioGlow)" />

          {/* Sweeping 3D Purple/Blue Waves */}
          <path
            d="M25 365 C105 300, 195 315, 255 245 C320 170, 405 140, 515 162 L515 425 L25 425 Z"
            fill="url(#aiWaveBg)"
          />
          <path
            d="M95 395 C200 340, 285 332, 360 258 C425 192, 472 190, 515 212 L515 425 L95 425 Z"
            fill="url(#aiWaveDark)"
          />

          {/* Upward Growth Graph */}
          <path
            d="M368 188 L398 164 L424 174 L468 128"
            stroke="#DDD6FE"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M454 128 L469 127 L468 142"
            stroke="#DDD6FE"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Floating 3D Graduation Cap */}
          <g transform="translate(395, 56) rotate(8)">
            <polygon points="35,0 70,15 35,30 0,15" fill="#5420D6" />
            <path d="M15,21 L15,36 C15,41 55,41 55,36 L55,21" fill="#792EFF" />
            <line x1="65" y1="16" x2="65" y2="38" stroke="#4361EE" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="65" cy="40" r="3.5" fill="#38BDF8" />
          </g>

          {/* Desk Surface */}
          <rect x="135" y="314" width="320" height="14" rx="7" fill="#1E1B4B" />

          {/* 3D AI Student Torso (Purple/Blue Jacket) */}
          <path
            d="M222 296 C226 226, 255 202, 292 202 C329 202, 358 226, 362 296 Z"
            fill="url(#hoodie3d)"
          />
          {/* Glowing chest core */}
          <circle cx="292" cy="236" r="10" fill="#1E1B4B" stroke="#A78BFA" strokeWidth="2" />
          <circle cx="292" cy="236" r="4" fill="#38BDF8" />

          {/* 3D AI Student Head (Glossy Rounded Bot-Student) */}
          <rect x="278" y="182" width="28" height="24" rx="10" fill="url(#shellWhite)" />
          <rect x="242" y="106" width="100" height="78" rx="34" fill="url(#shellWhite)" />
          {/* Side headphones / neural pods */}
          <rect x="234" y="130" width="12" height="30" rx="6" fill="#5420D6" />
          <rect x="338" y="130" width="12" height="30" rx="6" fill="#4361EE" />
          {/* Graduation cap on AI Student */}
          <polygon points="292,84 342,100 292,115 242,100" fill="#14133B" />
          <rect x="268" y="102" width="48" height="10" rx="4" fill="#5420D6" />
          <line x1="336" y1="101" x2="336" y2="122" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />

          {/* Glowing Visor Face */}
          <rect x="254" y="120" width="76" height="48" rx="18" fill="url(#visor3d)" />
          <ellipse cx="277" cy="140" rx="6.5" ry="8" fill="url(#cyanNeon)" />
          <ellipse cx="307" cy="140" rx="6.5" ry="8" fill="url(#cyanNeon)" />
          <circle cx="279" cy="137" r="2" fill="#FFFFFF" />
          <circle cx="309" cy="137" r="2" fill="#FFFFFF" />
          <path d="M283 154 Q292 160 301 154" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />

          {/* Arms typing on Laptop */}
          <path d="M232 252 Q214 284 246 298" stroke="#792EFF" strokeWidth="20" strokeLinecap="round" fill="none" />
          <path d="M352 252 Q370 284 338 298" stroke="#4361EE" strokeWidth="20" strokeLinecap="round" fill="none" />

          {/* Sleek 3D Laptop */}
          <rect x="220" y="238" width="144" height="82" rx="10" fill="url(#laptopShell)" />
          <rect x="224" y="242" width="136" height="74" rx="7" stroke="#792EFF" strokeOpacity="0.45" strokeWidth="1.5" />
          <g transform="translate(279, 267)">
            <polygon points="13,0 26,6 13,12 0,6" fill="#C4B5FD" />
            <path d="M5,8 L5,14 C5,16 21,16 21,14 L21,8" fill="#38BDF8" />
          </g>
          <path d="M202 316 L382 316 L372 326 L212 326 Z" fill="#0F172A" />
        </svg>

        {/* Floating AI Action Pills */}
        <div className="animate-float-slow absolute top-7 left-3 sm:left-6 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2.5 shadow-lg shadow-[#5420D6]/15 border border-violet-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5420D6] to-[#792EFF] text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-slate-900">Analyze</p>
            <p className="text-[11px] font-semibold text-[#792EFF]">Resume</p>
          </div>
        </div>

        <div className="animate-float-delayed absolute top-[38%] left-2 sm:left-4 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2.5 shadow-lg shadow-[#5420D6]/15 border border-violet-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4361EE] to-[#792EFF] text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-slate-900">Get Career</p>
            <p className="text-[11px] font-semibold text-[#4361EE]">Guidance</p>
          </div>
        </div>

        <div className="animate-float-slow absolute bottom-12 left-4 sm:left-8 bg-white/95 backdrop-blur-md rounded-2xl px-3.5 py-2.5 shadow-lg shadow-[#5420D6]/15 border border-violet-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-violet-100 text-[#5420D6] flex items-center justify-center shrink-0">
            <PenSquare className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-slate-900">Build</p>
            <p className="text-[11px] font-semibold text-[#5420D6]">Resume</p>
          </div>
        </div>

        {/* Floating AI Neural Badge Top-Right */}
        <div className="animate-float-delayed absolute top-5 right-5 bg-white/90 backdrop-blur-md rounded-full px-3 py-1.5 shadow-md border border-violet-100 flex items-center gap-1.5">
          <BrainCircuit className="w-3.5 h-3.5 text-[#792EFF]" />
          <span className="text-[11px] font-bold text-[#14133B]">Gemini AI</span>
          <Sparkles className="w-3 h-3 text-[#4361EE]" />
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
