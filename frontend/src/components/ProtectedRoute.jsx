import { useEffect } from 'react';
import { useAuth } from '../context/auth-context';
import { SessionCheckScreen } from './SessionCheckScreen';

export function ProtectedRoute({ onNavigate, children }) {
  const {
    user,
    isLoading,
    sessionCheckError,
    retrySessionCheck,
  } = useAuth();

  useEffect(() => {
    if (!isLoading && !sessionCheckError && !user) {
      onNavigate('/login', { replace: true });
    }
  }, [isLoading, sessionCheckError, user, onNavigate]);

  if (isLoading) {
    return null;
  }

  if (sessionCheckError) {
    return (
      <SessionCheckScreen
        hasError={sessionCheckError}
        onRetry={retrySessionCheck}
      />
    );
  }

  if (!user) {
    return null;
  }

  return children;
}
