import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Sparkles, ArrowRight, Mail, Lock, AlertCircle, CheckCircle2, ShieldCheck, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';
import Card from '../components/Card';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loading, isAuthenticated, user } = useAuth();
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  // Check URL query parameters
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('registered') === 'true') {
      setInfoNotice('Account created successfully! Please sign in with your credentials.');
    } else if (params.get('expired') === 'true') {
      setError('Your session has expired. Please sign in again.');
    }
  }, [location]);

  // If already logged in, redirect by role
  useEffect(() => {
    if (isAuthenticated && user) {
      const isUserAdmin = (user.role || 'STUDENT').toUpperCase() === 'ADMIN';
      const defaultTarget = isUserAdmin ? '/admin' : '/dashboard';
      const from = location.state?.from?.pathname || defaultTarget;
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Please provide both email and password.');
      return;
    }

    try {
      const res = await login(formData.email, formData.password);
      const isUserAdmin = (res?.user?.role || 'STUDENT').toUpperCase() === 'ADMIN';
      const defaultTarget = isUserAdmin ? '/admin' : '/dashboard';
      const from = location.state?.from?.pathname || defaultTarget;
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F7F4FF] via-[#FAF9FF] to-[#EDE9FE]/70 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#5420D6] to-[#792EFF] flex items-center justify-center text-white shadow-md shadow-violet-300/50">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-[#14133B]">
            Career<span className="text-[#792EFF]">X</span> AI
          </span>
        </Link>
        <h2 className="mt-6 text-center text-2xl font-extrabold text-slate-900">
          Sign in to your account
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          New to CareerX AI?{' '}
          <Link to="/register" className="font-semibold text-violet-600 hover:text-violet-500">
            Register your student profile
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Card className="p-8 shadow-xl border-slate-200">
          {infoNotice && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <span>{infoNotice}</span>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-700 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="student@university.edu"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  name="password"
                  required
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent text-sm"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              className="w-full py-3"
              icon={ArrowRight}
            >
              Sign In to Dashboard
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Administrator access?</span>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 font-semibold text-[#5420D6] hover:text-[#792EFF] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Login &rarr;
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default LoginPage;
