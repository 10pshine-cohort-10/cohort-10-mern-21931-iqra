import { useRef, useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import { useAuth } from '../context/auth-context';
import { validateLoginForm } from '../utils/authValidation';
import bgImage from '../assets/login/login_bg.png';
import flowerImage from '../assets/register/flower.png';
import { RegisterField } from '../components/register/RegisterField';
import { FolioLogo } from '../components/FolioLogo';
import {
  FallingLeaves,
  HeartRibbon,
  Sparkle,
  Steam,
} from '../components/register/RegisterEffects';
import {
  AlertIcon,
  LockIcon,
  MailIcon,
} from '../components/register/RegisterIcons';
import { usePointerGlow } from '../hooks/usePointerGlow';
import './LoginPage.css';

export function LoginPage({ onNavigate, initialNotice = '' }) {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const bannerRef = useRef(null);
  const panelRef = useRef(null);
  usePointerGlow(bannerRef, panelRef);
  const [formValues, setFormValues] = useState({ email: '', password: '' });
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
    if (sessionNotice) {
      clearSessionNotice();
    }
    onNavigate(path);
  }

  const errorBanner = apiError || sessionNotice;

  return (
    <div className="register-page login-page">
      <div className="register-shell">
        <div className="register-clip">
          <div ref={bannerRef} className="register-banner">
            <div className="register-stage">
              <img
                className="register-bg-img"
                src={bgImage}
                alt=""
                decoding="async"
                fetchPriority="high"
              />
              <Steam />

              <section className="register-hero">
                <span className="login-hero-signin">Sign In</span>
                <p className="register-headline">
                  A calm desk for thoughts worth{' '}
                  <span className="register-kw">
                    keeping.
                    <HeartRibbon />
                  </span>
                </p>
                <p className="register-hero-body">
                  Write clearly, organize your drafts, and keep your notes close.
                </p>
              </section>
            </div>
            <div className="register-glow" aria-hidden="true" />
            <FallingLeaves />

            <div className="register-brand-bar">
              <FolioLogo className="register-brand-image" />
            </div>
          </div>

          <main ref={panelRef} className="register-panel">
            <div className="register-panel-inner">
              <div className="register-badge-row">
                <span className="register-badge">Sign in</span>
                <Sparkle />
              </div>
              <h1 className="register-title">Welcome Back!</h1>
              <p className="register-subtitle">
                Access your workspace and keep writing your thoughts.
              </p>

              {initialNotice && (
                <div className="login-notice login-notice-success" role="status">
                  {initialNotice}
                </div>
              )}

              {errorBanner && (
                <div className="register-alert login-alert" role="alert">
                  <AlertIcon />
                  <span>{errorBanner}</span>
                </div>
              )}

              <form
                className="register-form login-form"
                onSubmit={handleSubmit}
                noValidate
                aria-busy={isSubmitting}
              >
                <RegisterField
                  id="login-email"
                  name="email"
                  label="Email address"
                  required
                  icon={<MailIcon />}
                  type="email"
                  value={formValues.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  inputMode="email"
                  spellCheck={false}
                  error={fieldErrors.email}
                  disabled={isSubmitting}
                />

                <RegisterField
                  id="login-password"
                  name="password"
                  label="Password"
                  required
                  icon={<LockIcon />}
                  type="password"
                  value={formValues.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  error={fieldErrors.password}
                  disabled={isSubmitting}
                />

                <a
                  className="login-forgot"
                  href="#forgot-password"
                  onClick={(event) => event.preventDefault()}
                >
                  Forgot password?
                </a>

                <button
                  type="submit"
                  className="register-submit login-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <span className="register-spinner" aria-hidden="true" />
                      Signing in&hellip;
                    </>
                  ) : (
                    <>
                      Sign in <span aria-hidden="true">&rarr;</span>
                    </>
                  )}
                </button>
              </form>

              <p className="register-switch">
                Don&apos;t have an account?{' '}
                <a
                  href="/register"
                  onClick={(event) => handleLinkClick(event, '/register')}
                >
                  Create account
                </a>
              </p>
            </div>
          </main>
        </div>

        <img className="register-flower" src={flowerImage} alt="" />
      </div>
    </div>
  );
}
