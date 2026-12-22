import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Sparkles, Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import Card from './Card';
import Button from './Button';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, loading, role } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F4FF] flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#5420D6] to-[#792EFF] flex items-center justify-center text-white shadow-lg shadow-violet-200 mb-4 animate-pulse">
          <Sparkles className="w-6 h-6" />
        </div>
        <div className="flex items-center gap-2 text-slate-700 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-[#792EFF]" />
          <span>Authenticating your session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const isAdminRoute = allowedRoles && allowedRoles.includes('ADMIN') && !allowedRoles.includes('STUDENT');
    return <Navigate to={isAdminRoute ? '/admin/login' : '/login'} replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div className="min-h-screen bg-[#F7F4FF] flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center space-y-4 border-rose-200 shadow-xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-[#14133B]">Access Denied</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Access denied. Administrator role is required for this portal. Your current account role is{' '}
            <span className="font-bold text-slate-900">{role}</span>.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Link to={role === 'ADMIN' ? '/admin' : '/dashboard'} className="w-full sm:w-auto">
              <Button variant="primary" size="sm" icon={ArrowLeft} className="w-full">
                Go to {role === 'ADMIN' ? 'Admin Console' : 'Student Dashboard'}
              </Button>
            </Link>
            <Link to="/admin/login" className="w-full sm:w-auto">
              <Button variant="outline" size="sm" className="w-full">
                Admin Sign In
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children ? children : <Outlet />;
};

export default ProtectedRoute;
