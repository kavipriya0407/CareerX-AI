/**
 * Parse ISO timestamps returned by the backend.
 * If a timestamp lacks an explicit timezone suffix ('Z' or '+HH:MM'),
 * treat it as UTC so local browsers never interpret UTC as local time.
 */
export const parseServerDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  let raw = String(value).trim();
  if (!raw) return null;

  // Normalize space separator ("YYYY-MM-DD HH:MM:SS") to ISO-8601
  if (raw.includes(' ') && !raw.includes('T')) {
    raw = raw.replace(' ', 'T');
  }

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const normalized = hasTimezone ? raw : `${raw}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatDateTimeIST = (value) => {
  const date = parseServerDate(value);
  if (!date) return '';
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
    return `${formatted} IST`;
  } catch {
    return date.toLocaleString();
  }
};

export const formatDateIST = (value) => {
  const date = parseServerDate(value);
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
};

export const formatRelativeTime = (value) => {
  const date = parseServerDate(value);
  if (!date) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return formatDateIST(date);
};
