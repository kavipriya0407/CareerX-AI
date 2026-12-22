import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Sparkles, Loader2 } from 'lucide-react';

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
    return <Navigate to={role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  return children ? children : <Outlet />;
};

export default ProtectedRoute;
