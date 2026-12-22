import React, { useState, useEffect, useRef } from 'react';
import { School, CheckCircle2, ChevronDown, Plus, Globe } from 'lucide-react';
import api from '../services/api';

const FALLBACK_VERIFIED_COLLEGES = [
  { name: 'Indian Institute of Technology Madras', short: 'IIT Madras', city: 'Chennai', country: 'India', verified: true },
  { name: 'Indian Institute of Technology Delhi', short: 'IIT Delhi', city: 'New Delhi', country: 'India', verified: true },
  { name: 'Indian Institute of Technology Bombay', short: 'IIT Bombay', city: 'Mumbai', country: 'India', verified: true },
  { name: 'National Institute of Technology Tiruchirappalli', short: 'NIT Trichy', city: 'Tiruchirappalli', country: 'India', verified: true },
  { name: 'Anna University', short: 'CEG Anna University', city: 'Chennai', country: 'India', verified: true },
  { name: 'PSG College of Technology', short: 'PSG Tech', city: 'Coimbatore', country: 'India', verified: true },
  { name: 'VSB Engineering College', short: 'VSBEC', city: 'Karur', country: 'India', verified: true },
  { name: 'Vellore Institute of Technology', short: 'VIT Vellore', city: 'Vellore', country: 'India', verified: true },
  { name: 'SRM Institute of Science and Technology', short: 'SRMIST', city: 'Chennai', country: 'India', verified: true },
  { name: 'Birla Institute of Technology and Science, Pilani', short: 'BITS Pilani', city: 'Pilani', country: 'India', verified: true },
  { name: 'Massachusetts Institute of Technology', short: 'MIT', city: 'Cambridge', country: 'USA', verified: true },
  { name: 'Stanford University', short: 'Stanford', city: 'Stanford', country: 'USA', verified: true },
  { name: 'University of Oxford', short: 'Oxford', city: 'Oxford', country: 'UK', verified: true },
  { name: 'National University of Singapore', short: 'NUS', city: 'Singapore', country: 'Singapore', verified: true },
];

const CollegeAutocomplete = ({
  value = '',
  onChange,
  name = 'university',
  placeholder = 'Search India & global colleges by name or city...',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [countryFilter, setCountryFilter] = useState('all'); // 'all' | 'india' | 'international'
  const [suggestions, setSuggestions] = useState(FALLBACK_VERIFIED_COLLEGES);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [addingCustom, setAddingCustom] = useState(false);
  const containerRef = useRef(null);

  const trimmedVal = (value || '').trim();
  const isVerifiedMatch = suggestions.some(
    (c) =>
      c.name.toLowerCase() === trimmedVal.toLowerCase() ||
      (c.short && c.short.toLowerCase() === trimmedVal.toLowerCase())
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
          params: { q: value || '', country: countryFilter, limit: 20 },
          timeout: 8000,
        });
        if (active && Array.isArray(res.data?.colleges)) {
          setSuggestions(res.data.colleges);
        }
      } catch {
        if (active) {
          const q = (value || '').trim().toLowerCase();
          setSuggestions(
            FALLBACK_VERIFIED_COLLEGES.filter((c) => {
              const isIndia = (c.country || 'India').toLowerCase() === 'india';
              if (countryFilter === 'india' && !isIndia) return false;
              if (countryFilter === 'international' && isIndia) return false;
              return !q || `${c.name} ${c.short} ${c.city} ${c.country}`.toLowerCase().includes(q);
            })
          );
        }
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [value, countryFilter]);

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

  const handleAddCustom = async () => {
    if (trimmedVal.length < 3 || addingCustom) return;
    setAddingCustom(true);
    try {
      const res = await api.post('/auth/colleges/custom', {
        name: trimmedVal,
        country: countryFilter === 'international' ? 'International' : 'India',
      });
      emitChange(res.data?.name || trimmedVal);
      setOpen(false);
    } catch {
      emitChange(trimmedVal);
      setOpen(false);
    } finally {
      setAddingCustom(false);
    }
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
        <School className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
        <input
          type="text"
          name={name}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            emitChange(e.target.value);
            setOpen(true);
            setHighlightIdx(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#792EFF] focus:border-transparent ${className}`}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((prev) => !prev)}
          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
          aria-label="Toggle college suggestions"
        >
          {isVerifiedMatch ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>
      </div>

      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-violet-200 rounded-xl shadow-xl overflow-hidden">
          <div className="px-3 py-2 bg-violet-50/70 border-b border-violet-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'india', label: 'India' },
                { id: 'international', label: 'Global' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCountryFilter(tab.id)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                    countryFilter === tab.id
                      ? 'bg-[#5420D6] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-violet-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Globe className="w-3 h-3" /> {suggestions.length} shown
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
            {suggestions.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-500">
                No directory match found for &ldquo;{trimmedVal}&rdquo;.
              </div>
            ) : (
              suggestions.map((college, idx) => (
                <button
                  key={`${college.name}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(college.name)}
                  className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition-colors ${
                    idx === highlightIdx ? 'bg-violet-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{college.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {[college.short, college.city, college.state, college.country].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                      college.verified !== false
                        ? 'text-emerald-700 bg-emerald-50'
                        : 'text-amber-700 bg-amber-50'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {college.verified !== false ? 'Verified' : 'Custom'}
                  </span>
                </button>
              ))
            )}

            {trimmedVal.length >= 3 && !isVerifiedMatch && (
              <button
                type="button"
                onClick={handleAddCustom}
                disabled={addingCustom}
                className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-[#5420D6] bg-violet-50/70 hover:bg-violet-100/80 flex items-center gap-2"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>{addingCustom ? 'Adding...' : `Add "${trimmedVal}" to directory`}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CollegeAutocomplete;
