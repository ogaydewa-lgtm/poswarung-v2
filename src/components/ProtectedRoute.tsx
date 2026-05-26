import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth, type AppRole } from '../contexts/AuthContext';

type Props = {
  children: ReactNode;
  /** Optional role-allowlist. Default: any signed-in user. */
  allow?: AppRole[];
};

export function ProtectedRoute({ children, allow }: Props) {
  const { user, role, isReady } = useAuth();
  const loc = useLocation();

  if (!isReady) {
    return (
      <div className="flex h-screen items-center justify-center text-gray-500">
        <span className="text-sm">Loading…</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  }

  if (allow && allow.length > 0 && !allow.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
