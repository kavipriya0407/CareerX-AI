import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  School,
  GraduationCap,
  Globe,
  MapPin,
  CheckCircle2,
  Save,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import { notifyNotificationsUpdated } from '../services/api';

const GRADUATION_YEARS = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

const mapUserToForm = (u) => ({
  full_name: u?.full_name || '',
  email: u?.email || '',
  major: u?.major || '',
  university: u?.university || '',
  graduation_year: u?.graduation_year ? String(u.graduation_year) : '',
  github_url: u?.github_url || '',
  bio: u?.bio || '',
  permanent_address: u?.permanent_address || '',
});

const ProfilePage = () => {
  const { user, refreshUser, updateProfile } = useAuth();
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState(() => mapUserToForm(user));

  // Always fetch fresh authenticated student data from /api/auth/me on mount
  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoadingProfile(true);
      try {
        const freshUser = await refreshUser();
        if (active && freshUser) {
          setFormData(mapUserToForm(freshUser));
        }
      } catch (err) {
        if (active && user) {
          setFormData(mapUserToForm(user));
        }
      } finally {
        if (active) setLoadingProfile(false);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  // Re-sync form if authenticated user switches accounts
  useEffect(() => {
    if (user) {
      setFormData(mapUserToForm(user));
    }
  }, [user?.id]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setSuccess(false);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.full_name.trim() || formData.full_name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess(false);

    try {
      const payload = {
        full_name: formData.full_name.trim(),
        university: formData.university.trim(),
        major: formData.major.trim(),
        graduation_year: formData.graduation_year ? parseInt(formData.graduation_year, 10) : null,
        github_url: formData.github_url.trim(),
        bio: formData.bio.trim(),
        permanent_address: formData.permanent_address.trim(),
      };

      const res = await updateProfile(payload);
      if (res?.user) {
        setFormData(mapUserToForm(res.user));
      }
      setSuccess(true);
      notifyNotificationsUpdated();
      setTimeout(() => setSuccess(false), 3500);
    } catch (err) {
      setError(err.message || 'Failed to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  if (loadingProfile && !user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3">
        <Loader2 className="w-8 h-8 text-violet-600 animate-spin" />
        <p className="text-xs text-slate-500">Loading your student profile...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Student Profile
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Manage your registered information, academic affiliations, and portfolio credentials.
        </p>
      </div>

      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>Profile changes successfully saved to the database!</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <Card className="p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Avatar and basic header */}
          <div className="flex items-center gap-5 pb-6 border-b border-slate-100">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-white text-3xl font-extrabold shadow-md">
              {formData.full_name ? formData.full_name[0].toUpperCase() : 'S'}
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {formData.full_name || 'Student Profile'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{formData.email}</p>
              <Badge variant="violet" size="sm" className="mt-2">
                Authenticated Student ID #{user?.id}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="full_name"
                  required
                  placeholder="Enter your full name"
                  value={formData.full_name}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Registered Email (Immutable)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  name="email"
                  disabled
                  value={formData.email}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                University / Institute
              </label>
              <div className="relative">
                <School className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="university"
                  placeholder="e.g. Anna University"
                  value={formData.university}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Degree & Major
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="major"
                  placeholder="e.g. B.E. Computer Science & Engineering"
                  value={formData.major}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Graduation Year
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  name="graduation_year"
                  value={formData.graduation_year}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm bg-white"
                >
                  <option value="">Select graduation year</option>
                  {GRADUATION_YEARS.map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                GitHub Profile URL
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="github_url"
                  placeholder="https://github.com/your-username"
                  value={formData.github_url}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Permanent Address
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <textarea
                rows={2}
                name="permanent_address"
                placeholder="Street, City, State, Postal Code"
                value={formData.permanent_address}
                onChange={handleChange}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
              Professional Summary / Bio
            </label>
            <textarea
              rows={3}
              name="bio"
              placeholder="Write a brief summary of your skills, academic focus, and career goals..."
              value={formData.bio}
              onChange={handleChange}
              className="w-full p-3.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
            />
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            <Button type="submit" variant="primary" size="md" loading={saving} icon={Save}>
              Save Profile Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default ProfilePage;
