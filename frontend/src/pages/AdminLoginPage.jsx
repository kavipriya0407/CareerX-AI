import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, ArrowRight, AlertCircle, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Card from '../components/Card';
import Button from '../components/Button';

const AdminLoginPage = () => {
  const navigate = useNavigate();
  const { adminLogin, loading, isAuthenticated, isAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [isAuthenticated, isAdmin, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter administrator email and password.');
      return;
    }
    try {
      await adminLogin(email, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Administrator authentication failed.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#14133B] via-[#1E1B4B] to-[#3B14A8] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Link to="/" className="flex items-center justify-center gap-2.5 group">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#792EFF] to-[#4361EE] flex items-center justify-center text-white shadow-lg shadow-[#792EFF]/30">
            <GraduationCap className="w-6 h-6" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-white">
            Career<span className="text-violet-300">X</span> AI
          </span>
        </Link>
        <div className="mt-5 text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-violet-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Restricted Administrator Portal
          </span>
          <h2 className="mt-3 text-2xl font-extrabold text-white">
            Admin Control Sign In
          </h2>
          <p className="mt-1 text-xs text-violet-200/80">
            Authorized CareerX AI administrators only. Student accounts cannot access this portal.
          </p>
        </div>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Card className="p-8 bg-white/95 backdrop-blur-md border-white/20 shadow-2xl">
          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-rose-700 text-xs font-medium">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              {error.toLowerCase().includes('administrator role') && (
                <Link to="/login" className="inline-block text-[#5420D6] font-bold hover:underline pl-6">
                  Use Student Login instead &rarr;
                </Link>
              )}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@careerx.ai"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#792EFF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#792EFF]"
                />
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" loading={loading} icon={ArrowRight} className="w-full">
              Sign In to Admin Console
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link to="/login" className="text-slate-500 hover:text-[#5420D6] font-medium">
              Student Login
            </Link>
            <Link to="/" className="text-[#5420D6] hover:underline font-semibold">
              Back to Home
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AdminLoginPage;
