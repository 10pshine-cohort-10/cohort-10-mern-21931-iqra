import { useCallback, useEffect, useState } from 'react';
import { GuestRoute } from './components/GuestRoute';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import './App.css';

const VALID_PATHS = new Set(['/login', '/register', '/dashboard']);

function normalizePath(pathname) {
  if (!pathname || pathname === '/') {
    return '/register';
  }
  const trimmed = pathname.replace(/\/+$/, '');
  return VALID_PATHS.has(trimmed) ? trimmed : '/register';
}

function readLocationState() {
  const path = normalizePath(window.location.pathname);
  const notice =
    typeof window.history.state?.notice === 'string'
      ? window.history.state.notice
      : '';
  return { path, notice };
}

function App() {
  const [route, setRoute] = useState(readLocationState);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(readLocationState());
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = useCallback((targetPath, options = {}) => {
    const nextPath = normalizePath(targetPath);
    const nextNotice = typeof options.notice === 'string' ? options.notice : '';
    const replace = Boolean(options.replace);

    if (replace) {
      window.history.replaceState({ notice: nextNotice }, '', nextPath);
    } else if (window.location.pathname !== nextPath || nextNotice) {
      window.history.pushState({ notice: nextNotice }, '', nextPath);
    }

    setRoute({ path: nextPath, notice: nextNotice });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (route.path === '/login') {
    return (
      <GuestRoute onNavigate={navigate}>
        <LoginPage onNavigate={navigate} initialNotice={route.notice} />
      </GuestRoute>
    );
  }

  if (route.path === '/register') {
    return (
      <GuestRoute onNavigate={navigate}>
        <RegisterPage onNavigate={navigate} />
      </GuestRoute>
    );
  }

  if (route.path === '/dashboard') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <DashboardPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  return (
    <GuestRoute onNavigate={navigate}>
      <RegisterPage onNavigate={navigate} />
    </GuestRoute>
  );
}

export default App;
