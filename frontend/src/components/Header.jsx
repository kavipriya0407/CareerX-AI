import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu, Bell, Sparkles, Check, CheckCheck, X, Inbox, AlertCircle, Search, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatRelativeTime, formatDateTimeIST } from '../utils/dateTime';

const FEATURE_SHORTCUTS = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Resume Analyzer', path: '/resume-analyzer' },
  { label: 'AI Resume Builder', path: '/resume-builder' },
  { label: 'AI Career Assistant', path: '/assistant' },
  { label: 'Skill Gap Analysis', path: '/skill-gaps' },
  { label: 'Career Explorer', path: '/career-recommendations' },
  { label: 'Learning Roadmap', path: '/course-recommendations' },
  { label: 'AI Mock Interview', path: '/interview-prep' },
  { label: 'Career Readiness Score', path: '/readiness-score' },
  { label: 'Progress Tracker', path: '/progress-tracker' },
  { label: 'Student Profile', path: '/profile' },
];

const Header = ({ title, subtitle, onMenuClick }) => {
  const { user, token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [panelOpen, setPanelOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [notifError, setNotifError] = useState('');
  const panelRef = useRef(null);
  const searchRef = useRef(null);
  const activeUserIdRef = useRef(user?.id || null);

  const filteredShortcuts = FEATURE_SHORTCUTS.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  useEffect(() => {
    activeUserIdRef.current = user?.id || null;
  }, [user?.id]);

  const fetchNotifications = useCallback(async () => {
    const requestUserId = user?.id;
    if (!requestUserId || !token) {
      setNotifications([]);
      setUnreadCount(0);
      setNotifError('');
      return;
    }

    setLoadingNotifications(true);
    setNotifError('');
    try {
      const res = await api.get('/notifications', { timeout: 15000 });
      // Prevent stale response from an earlier logged-in student overwriting current user's panel
      if (activeUserIdRef.current !== requestUserId) return;
      if (res.data?.student_id && res.data.student_id !== requestUserId) return;

      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unread_count || 0);
    } catch (err) {
      if (activeUserIdRef.current !== requestUserId) return;
      console.error('Failed to load notifications:', err);
      setNotifError('Unable to load notifications.');
    } finally {
      if (activeUserIdRef.current === requestUserId) {
        setLoadingNotifications(false);
      }
    }
  }, [user?.id, token]);

  // Reload user-specific notifications on login, account switch, or route change
  useEffect(() => {
    setPanelOpen(false);
    setNotifications([]);
    setUnreadCount(0);
    setNotifError('');
    if (user?.id && token) {
      fetchNotifications();
    }
  }, [user?.id, token, location.pathname, fetchNotifications]);

  // Refresh immediately when actions emit careerx:notifications-updated
  useEffect(() => {
    const handleRefreshEvent = () => {
      if (activeUserIdRef.current) {
        fetchNotifications();
      }
    };
    window.addEventListener('careerx:notifications-updated', handleRefreshEvent);
    return () => {
      window.removeEventListener('careerx:notifications-updated', handleRefreshEvent);
    };
  }, [fetchNotifications]);

  // Close notification panel on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setPanelOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setPanelOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleTogglePanel = () => {
    const nextOpen = !panelOpen;
    setPanelOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications();
    }
  };

  const handleMarkRead = async (notif, shouldNavigate = false) => {
    if (!notif.is_read) {
      try {
        await api.patch(`/notifications/${notif.id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }
    if (shouldNavigate && notif.link) {
      setPanelOpen(false);
      navigate(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications read:', err);
    }
  };

  const handleDismiss = async (e, notif) => {
    e.stopPropagation();
    try {
      await api.delete(`/notifications/${notif.id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      if (!notif.is_read) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      console.error('Failed to dismiss notification:', err);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-4">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile Toggle & Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onMenuClick}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-violet-50 lg:hidden focus:outline-none"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          {location.pathname !== '/dashboard' && (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="hidden sm:inline-flex p-2 rounded-xl text-slate-500 hover:text-violet-700 hover:bg-violet-50 transition-colors"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate">
              {title || 'Dashboard'}
            </h1>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 hidden md:block truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Center Feature Search Pill */}
        <div className="relative hidden md:block w-72 lg:w-80 mx-4" ref={searchRef}>
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-100/90 border border-violet-100 focus-within:bg-white focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100 transition-all">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search features..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          {searchOpen && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-violet-100 py-1.5 z-50 max-h-64 overflow-y-auto">
              {filteredShortcuts.length === 0 ? (
                <p className="px-4 py-2.5 text-xs text-slate-400">No matching feature</p>
              ) : (
                filteredShortcuts.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      navigate(item.path);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 hover:bg-violet-50 hover:text-violet-700 transition-colors"
                  >
                    {item.label}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">

          {/* Functional Notifications Bell & Dropdown Panel */}
          <div className="relative" ref={panelRef}>
            <button
              type="button"
              onClick={handleTogglePanel}
              aria-label="Notifications"
              aria-expanded={panelOpen}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors relative focus:outline-none focus:ring-2 focus:ring-violet-500"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {panelOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                  {notifError ? (
                    <div className="py-8 px-6 text-center space-y-2">
                      <AlertCircle className="w-7 h-7 text-rose-500 mx-auto" />
                      <p className="text-xs font-medium text-rose-700">{notifError}</p>
                      <button
                        type="button"
                        onClick={fetchNotifications}
                        className="text-xs font-semibold text-violet-600 hover:underline"
                      >
                        Retry
                      </button>
                    </div>
                  ) : loadingNotifications && notifications.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      Loading notifications...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="py-10 px-6 text-center">
                      <Inbox className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-700">You're all caught up!</p>
                      <p className="text-xs text-slate-400 mt-1">
                        No notifications yet. Activity from your profile, resumes, skills, and interviews will appear here.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => handleMarkRead(notif, Boolean(notif.link))}
                        className={`px-4 py-3 transition-colors flex items-start gap-3 ${
                          notif.link ? 'cursor-pointer' : ''
                        } ${
                          notif.is_read
                            ? 'bg-white hover:bg-slate-50'
                            : 'bg-violet-50/50 hover:bg-violet-50'
                        }`}
                      >
                        <div className="mt-1.5 shrink-0">
                          <span
                            className={`block w-2 h-2 rounded-full ${
                              notif.is_read ? 'bg-slate-300' : 'bg-violet-600'
                            }`}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p
                              className={`text-xs truncate ${
                                notif.is_read
                                  ? 'font-medium text-slate-700'
                                  : 'font-bold text-slate-900'
                              }`}
                            >
                              {notif.title}
                            </p>
                            <span
                              className="text-[10px] text-slate-400 shrink-0"
                              title={formatDateTimeIST(notif.created_at)}
                            >
                              {formatRelativeTime(notif.created_at)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                            {notif.message}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {formatDateTimeIST(notif.created_at)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!notif.is_read && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMarkRead(notif, false);
                              }}
                              title="Mark as read"
                              className="p-1 rounded-lg text-violet-600 hover:bg-violet-100 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleDismiss(e, notif)}
                            title="Dismiss"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Pill */}
          <Link
            to="/profile"
            className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-violet-50/80 hover:bg-violet-100/80 border border-violet-200/70 transition-colors"
            title="Student Profile"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#4F46E5] text-white font-bold text-xs flex items-center justify-center shadow-sm">
              {user?.full_name ? user.full_name[0].toUpperCase() : 'U'}
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[110px] truncate">
              {user?.full_name ? user.full_name.split(' ')[0] : 'Student'}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Header;
