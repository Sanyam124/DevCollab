import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        Loading session...
      </div>
    );
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
};

export const GuestRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        Loading session...
      </div>
    );
  }

  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
};
