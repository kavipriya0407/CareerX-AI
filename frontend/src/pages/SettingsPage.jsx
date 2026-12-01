import React, { useState, useEffect } from 'react';
import {
  Shield,
  Bell,
  Key,
  Database,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import api from '../services/api';

const PREFS_STORAGE_KEY = 'careerx_notification_prefs';

const SettingsPage = () => {
  const [emailAlerts, setEmailAlerts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}');
      return saved.emailAlerts !== undefined ? saved.emailAlerts : true;
    } catch {
      return true;
    }
  });

  const [weeklyDigest, setWeeklyDigest] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}');
      return saved.weeklyDigest !== undefined ? saved.weeklyDigest : true;
    } catch {
      return true;
    }
  });

  const [savedNotice, setSavedNotice] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const res = await api.get('/health');
        setHealth(res.data);
      } catch (err) {
        console.error('Failed to check system health:', err);
      } finally {
        setHealthLoading(false);
      }
    };
    fetchHealth();
  }, []);

  const handleSavePreferences = () => {
    localStorage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({ emailAlerts, weeklyDigest })
    );
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPasswordSuccess(res.data?.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      const detail = err.response?.data?.detail;
      setPasswordError(
        typeof detail === 'string'
          ? detail
          : 'Failed to update password. Please verify your current password.'
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Account & Platform Settings
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Configure notifications, security credentials, and inspect live backend diagnostics.
        </p>
      </div>

      {savedNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>Notification preferences saved!</span>
        </div>
      )}

      {/* Notifications */}
      <Card className="p-6">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <Bell className="w-5 h-5 text-violet-600" />
          <h3 className="text-base font-bold text-slate-900">Notification Preferences</h3>
        </div>

        <div className="divide-y divide-slate-100 mt-2">
          <div className="py-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">New Skill Gap Recommendations</p>
              <p className="text-xs text-slate-500">
                Receive alerts when new roles match your resume updates.
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500"
            />
          </div>

          <div className="py-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">Weekly Progress Digest</p>
              <p className="text-xs text-slate-500">
                Weekly summary of skills mastered, mock interviews, and score changes.
              </p>
            </div>
            <input
              type="checkbox"
              checked={weeklyDigest}
              onChange={(e) => setWeeklyDigest(e.target.checked)}
              className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500"
            />
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <Button variant="primary" size="sm" onClick={handleSavePreferences}>
            Save Preferences
          </Button>
        </div>
      </Card>

      {/* Security Credentials */}
      <Card className="p-6">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <Shield className="w-5 h-5 text-violet-600" />
          <h3 className="text-base font-bold text-slate-900">Security & Authentication</h3>
        </div>

        <form onSubmit={handleUpdatePassword} className="mt-4 space-y-4 max-w-md">
          {passwordError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
            />
          </div>

          <Button type="submit" variant="outline" size="sm" loading={passwordLoading} icon={Key}>
            Update Password
          </Button>
        </form>
      </Card>

      {/* Backend & Environment Health Card */}
      <Card className="p-6 bg-slate-900 text-white">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-violet-400" />
            <h3 className="text-sm font-bold tracking-wide uppercase">System Architecture Status</h3>
          </div>
          {healthLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
          ) : (
            <Badge variant={health?.status === 'online' ? 'success' : 'danger'}>
              {health?.status === 'online' ? 'Operational' : 'Offline'}
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 text-xs">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="text-slate-400 block mb-1">Backend Engine</span>
            <span className="font-semibold text-white">
              FastAPI v{health?.version || '1.0.0'} ({health?.environment || 'production'})
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="text-slate-400 block mb-1">Database Connection</span>
            <span className="font-semibold text-white">
              {(health?.database_engine || 'postgresql').toUpperCase()} ({health?.database || 'checking'})
            </span>
          </div>
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="text-slate-400 block mb-1">AI LLM Provider</span>
            <span className="font-semibold text-white">
              {health?.ai_configured ? 'API Key Configured' : 'Fallback Mode (Key Unset)'}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default SettingsPage;
