import React from 'react';

const AiRobotIllustration = ({ className = 'w-32 h-32' }) => {
  return (
    <svg
      viewBox="0 0 180 180"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="CareerX AI Career Assistant Robot"
    >
      <defs>
        <linearGradient id="botBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DDD6FE" />
        </linearGradient>
        <linearGradient id="botVisor" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#090D24" />
        </linearGradient>
        <linearGradient id="botGlow" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>

      {/* Ambient glow */}
      <circle cx="90" cy="95" r="70" fill="#A78BFA" fillOpacity="0.25" />

      {/* Sparkles */}
      <path d="M28 40 L31 47 L38 50 L31 53 L28 60 L25 53 L18 50 L25 47 Z" fill="#DDD6FE" />
      <path d="M150 32 L152 37 L157 39 L152 41 L150 46 L148 41 L143 39 L148 37 Z" fill="#C4B5FD" />
      <circle cx="152" cy="118" r="3" fill="#DDD6FE" fillOpacity="0.7" />

      {/* Antenna */}
      <line x1="90" y1="22" x2="90" y2="36" stroke="#DDD6FE" strokeWidth="4" strokeLinecap="round" />
      <circle cx="90" cy="19" r="6" fill="#38BDF8" />

      {/* Left waving arm */}
      <path
        d="M52 114 Q30 100 28 76"
        stroke="url(#botBody)"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <circle cx="28" cy="73" r="8" fill="#FFFFFF" />

      {/* Right arm */}
      <path
        d="M128 114 Q146 124 142 140"
        stroke="url(#botBody)"
        strokeWidth="14"
        strokeLinecap="round"
      />

      {/* Torso */}
      <rect x="55" y="98" width="70" height="58" rx="26" fill="url(#botBody)" />
      {/* Chest badge */}
      <circle cx="90" cy="126" r="11" fill="#4C1D95" />
      <path d="M84 126 L88 130 L97 121" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Head */}
      <rect x="44" y="34" width="92" height="68" rx="30" fill="url(#botBody)" />
      {/* Ear pieces */}
      <rect x="36" y="56" width="10" height="24" rx="5" fill="#8B5CF6" />
      <rect x="134" y="56" width="10" height="24" rx="5" fill="#8B5CF6" />

      {/* Face Visor */}
      <rect x="54" y="46" width="72" height="44" rx="18" fill="url(#botVisor)" />

      {/* Glowing Eyes & Smile */}
      <ellipse cx="75" cy="64" rx="6.5" ry="8" fill="url(#botGlow)" />
      <ellipse cx="105" cy="64" rx="6.5" ry="8" fill="url(#botGlow)" />
      <circle cx="77" cy="61" r="2" fill="#FFFFFF" />
      <circle cx="107" cy="61" r="2" fill="#FFFFFF" />
      <path
        d="M82 76 Q90 82 98 76"
        stroke="#38BDF8"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
};

export default AiRobotIllustration;
