import { useEffect } from 'react';
import { useAuth } from '../context/auth-context';

export function GuestRoute({ onNavigate, children }) {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      onNavigate('/dashboard', { replace: true });
    }
  }, [isLoading, user, onNavigate]);

  if (!isLoading && user) {
    return null;
  }

  return children;
}
