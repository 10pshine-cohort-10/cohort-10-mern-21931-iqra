import { useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import { useAuth } from '../context/auth-context';
import { validateLoginForm } from '../utils/authValidation';
import { AuthLayout } from '../components/AuthLayout';
import { FormField } from '../components/FormField';

export function LoginPage({ onNavigate, initialNotice = '' }) {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const [formValues, setFormValues] = useState({
    email: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
    if (apiError) {
      setApiError('');
    }
    if (sessionNotice) {
      clearSessionNotice();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const errors = validateLoginForm(formValues);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    setApiError('');

    try {
      await login({
        email: formValues.email.trim().toLowerCase(),
        password: formValues.password,
      });
    } catch (error) {
      setApiError(
        error?.code === 'AUTH_REFRESH_LOCK_UNAVAILABLE'
          ? 'Sign-in requires Web Locks support. Use a supported browser in a secure context, then try again.'
          : getApiErrorMessage(
              error,
              'Unable to sign in right now. Please try again.'
            )
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleLinkClick(event, path) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    if (sessionNotice) {
      clearSessionNotice();
    }
    onNavigate(path);
  }

  const errorBanner = apiError || sessionNotice;

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your notes"
      subtitle="Enter your email and password to open your workspace."
      footer={
        <p>
          New to Folio Notes?{' '}
          <a
            href="/register"
            className="text-link"
            onClick={(event) => handleLinkClick(event, '/register')}
          >
            Create an account
          </a>
        </p>
      }
    >
      {initialNotice && (
        <div className="alert alert-success" role="status">
          {initialNotice}
        </div>
      )}

      {errorBanner && (
        <div className="alert alert-error" role="alert">
          {errorBanner}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="login-email"
          name="email"
          label="Email address"
          type="email"
          required
          value={formValues.email}
          onChange={handleChange}
          placeholder="you@example.com"
          autoComplete="email"
          error={fieldErrors.email}
          disabled={isSubmitting}
        />

        <FormField
          id="login-password"
          name="password"
          label="Password"
          type="password"
          required
          value={formValues.password}
          onChange={handleChange}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={fieldErrors.password}
          disabled={isSubmitting}
        />

        <button
          type="submit"
          className="btn btn-primary btn-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}
