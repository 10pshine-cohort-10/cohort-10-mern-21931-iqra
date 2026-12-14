import { useEffect } from 'react';
import { useAuth } from '../context/auth-context';
import { SessionCheckScreen } from './SessionCheckScreen';

export function GuestRoute({ onNavigate, children }) {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      onNavigate('/dashboard', { replace: true });
    }
  }, [isLoading, user, onNavigate]);

  if (isLoading) {
    return <SessionCheckScreen />;
  }

  if (user) {
    return null;
  }

  return children;
}
