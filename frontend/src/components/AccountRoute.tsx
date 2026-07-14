import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';

export default function AccountRoute({ children }: { children: React.ReactNode }) {
  const { authMode, loadAuthMode } = useAuthStore();

  useEffect(() => {
    void loadAuthMode();
  }, [loadAuthMode]);

  if (authMode === null) {
    return null;
  }

  if (authMode === 'access') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
