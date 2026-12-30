import { useEffect } from 'react';
import { useAuth } from '../context/auth-context';
import { SessionCheckScreen } from './SessionCheckScreen';

export function ProtectedRoute({ onNavigate, children }) {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      onNavigate('/login', { replace: true });
    }
  }, [isLoading, user, onNavigate]);

  if (isLoading) {
    return <SessionCheckScreen />;
  }

  if (!user) {
    return null;
  }

  return children;
}
