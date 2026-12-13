import { useCallback, useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import './App.css';

const VALID_PATHS = new Set(['/', '/login', '/register']);

function normalizePath(pathname) {
  if (!pathname || pathname === '/') {
    return '/';
  }
  const trimmed = pathname.replace(/\/+$/, '');
  return VALID_PATHS.has(trimmed) ? trimmed : '/';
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

    if (window.location.pathname !== nextPath || nextNotice) {
      window.history.pushState({ notice: nextNotice }, '', nextPath);
    }

    setRoute({ path: nextPath, notice: nextNotice });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (route.path === '/login') {
    return <LoginPage onNavigate={navigate} initialNotice={route.notice} />;
  }

  if (route.path === '/register') {
    return <RegisterPage onNavigate={navigate} />;
  }

  return <HomePage onNavigate={navigate} />;
}

export default App;
