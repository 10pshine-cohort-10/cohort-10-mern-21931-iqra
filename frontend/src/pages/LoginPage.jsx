import { useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import { useAuth } from '../context/auth-context';
import { validateLoginForm } from '../utils/authValidation';
import { AuthLayout } from '../components/AuthLayout';
import { FormField } from '../components/FormField';

export function LoginPage({ onNavigate, initialNotice = '' }) {
  const { login } = useAuth();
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
      onNavigate('/');
    } catch (error) {
      setApiError(
        getApiErrorMessage(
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
    onNavigate(path);
  }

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

      {apiError && (
        <div className="alert alert-error" role="alert">
          {apiError}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="login-email"
          name="email"
          label="Email address"
          type="email"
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
