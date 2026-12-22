import React, { useState, useEffect, useRef } from 'react';
import { School, CheckCircle2, ChevronDown } from 'lucide-react';
import api from '../services/api';

const FALLBACK_VERIFIED_COLLEGES = [
  { name: 'Indian Institute of Technology Madras', short: 'IIT Madras', city: 'Chennai', verified: true },
  { name: 'Indian Institute of Technology Delhi', short: 'IIT Delhi', city: 'New Delhi', verified: true },
  { name: 'Indian Institute of Technology Bombay', short: 'IIT Bombay', city: 'Mumbai', verified: true },
  { name: 'National Institute of Technology Tiruchirappalli', short: 'NIT Trichy', city: 'Tiruchirappalli', verified: true },
  { name: 'Anna University', short: 'CEG Anna University', city: 'Chennai', verified: true },
  { name: 'PSG College of Technology', short: 'PSG Tech', city: 'Coimbatore', verified: true },
  { name: 'VSB Engineering College', short: 'VSBEC', city: 'Karur', verified: true },
  { name: 'Vellore Institute of Technology', short: 'VIT Vellore', city: 'Vellore', verified: true },
  { name: 'SRM Institute of Science and Technology', short: 'SRMIST', city: 'Chennai', verified: true },
  { name: 'Birla Institute of Technology and Science, Pilani', short: 'BITS Pilani', city: 'Pilani', verified: true },
];

const CollegeAutocomplete = ({
  value = '',
  onChange,
  name = 'university',
  placeholder = 'Search verified college or university...',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState(FALLBACK_VERIFIED_COLLEGES);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const containerRef = useRef(null);

  const isVerifiedMatch = suggestions.some(
    (c) =>
      c.name.toLowerCase() === (value || '').trim().toLowerCase() ||
      (c.short && c.short.toLowerCase() === (value || '').trim().toLowerCase())
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/auth/colleges', {
          params: { q: value || '', limit: 10 },
          timeout: 8000,
        });
        if (active && Array.isArray(res.data?.colleges)) {
          setSuggestions(res.data.colleges);
        }
      } catch {
        if (active) {
          const q = (value || '').trim().toLowerCase();
          setSuggestions(
            FALLBACK_VERIFIED_COLLEGES.filter(
              (c) => !q || `${c.name} ${c.short} ${c.city}`.toLowerCase().includes(q)
            )
          );
        }
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [value]);

  const emitChange = (nextVal) => {
    if (onChange) {
      onChange({ target: { name, value: nextVal } });
    }
  };

  const handleSelect = (collegeName) => {
    emitChange(collegeName);
    setOpen(false);
    setHighlightIdx(-1);
  };

  const handleKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightIdx >= 0) {
      e.preventDefault();
      handleSelect(suggestions[highlightIdx].name);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <School className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          name={name}
          autoComplete="organization"
          placeholder={placeholder}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            emitChange(e.target.value);
            setOpen(true);
            setHighlightIdx(-1);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full pl-10 pr-20 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent text-sm bg-white ${className}`}
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {isVerifiedMatch && (
            <span
              title="Verified institution"
              className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
            >
              <CheckCircle2 className="w-3 h-3" /> Verified
            </span>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setOpen((o) => !o)}
            className="p-1 text-slate-400 hover:text-slate-600"
            aria-label="Toggle college suggestions"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute z-40 mt-1.5 w-full max-h-56 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-lg py-1">
          {suggestions.map((item, idx) => (
            <button
              key={item.name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(item.name);
              }}
              className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                idx === highlightIdx
                  ? 'bg-violet-50 text-violet-900'
                  : 'hover:bg-slate-50 text-slate-800'
              }`}
            >
              <div className="min-w-0">
                <p className="font-semibold truncate">{item.name}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {[item.short, item.city, item.country].filter(Boolean).join(' · ')}
                </p>
              </div>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default CollegeAutocomplete;
