import { useState } from 'react';
import { getApiErrorMessage, registerUser } from '../api/authApi';
import { validateRegisterForm } from '../utils/authValidation';
import { AuthLayout } from '../components/AuthLayout';
import { FormField } from '../components/FormField';

export function RegisterPage({ onNavigate }) {
  const [formValues, setFormValues] = useState({
    fullName: '',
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

    const errors = validateRegisterForm(formValues);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    setApiError('');

    try {
      await registerUser({
        fullName: formValues.fullName.trim().replace(/\s+/g, ' '),
        email: formValues.email.trim().toLowerCase(),
        password: formValues.password,
      });
      onNavigate('/login', {
        notice: 'Account created successfully. Please sign in.',
      });
    } catch (error) {
      setApiError(
        getApiErrorMessage(
          error,
          'Unable to create your account right now. Please try again.'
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
      eyebrow="Get started"
      title="Create your account"
      subtitle="Set up your personal workspace to write and manage private notes."
      footer={
        <p>
          Already have an account?{' '}
          <a
            href="/login"
            className="text-link"
            onClick={(event) => handleLinkClick(event, '/login')}
          >
            Sign in
          </a>
        </p>
      }
    >
      {apiError && (
        <div className="alert alert-error" role="alert">
          {apiError}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <FormField
          id="register-full-name"
          name="fullName"
          label="Full name"
          type="text"
          required
          value={formValues.fullName}
          onChange={handleChange}
          placeholder="Ada Lovelace"
          autoComplete="name"
          error={fieldErrors.fullName}
          disabled={isSubmitting}
        />

        <FormField
          id="register-email"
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
          id="register-password"
          name="password"
          label="Password"
          type="password"
          required
          value={formValues.password}
          onChange={handleChange}
          placeholder="Create a password"
          autoComplete="new-password"
          hint="At least 15 characters."
          error={fieldErrors.password}
          disabled={isSubmitting}
        />

        <button
          type="submit"
          className="btn btn-primary btn-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
