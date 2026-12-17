import { useEffect, useRef, useState } from 'react';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader';
import { getApiErrorMessage, registerUser } from '../api/authApi';
import { scorePassword, validateRegisterForm } from '../utils/authValidation';
import bgImage from '../assets/register/bg.jpg';
import flowerImage from '../assets/register/flower.png';
import logoImage from '../assets/register/logo.png';
import { RegisterField } from '../components/register/RegisterField';
import {
  FallingLeaves,
  HeartRibbon,
  PasswordStrength,
  Sparkle,
  Steam,
} from '../components/register/RegisterEffects';
import {
  AlertIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from '../components/register/RegisterIcons';
import './RegisterPage.css';

function usePointerGlow(artRef, cardRef) {
  useEffect(() => {
    const art = artRef.current;
    const card = cardRef.current;
    if (!art || !card || !window.matchMedia('(hover: hover)').matches) {
      return undefined;
    }

    let frame = 0;
    let lastEvent;

    const onMove = (event) => {
      lastEvent = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const artRect = art.getBoundingClientRect();
        art.style.setProperty(
          '--gx',
          `${((lastEvent.clientX - artRect.left) / artRect.width) * 100}%`
        );
        art.style.setProperty(
          '--gy',
          `${((lastEvent.clientY - artRect.top) / artRect.height) * 100}%`
        );
        const cardRect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${lastEvent.clientX - cardRect.left}px`);
        card.style.setProperty('--my', `${lastEvent.clientY - cardRect.top}px`);
      });
    };

    const onLeave = () => {
      card.style.removeProperty('--mx');
      card.style.removeProperty('--my');
    };

    document.addEventListener('pointermove', onMove);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [artRef, cardRef]);
}

export function RegisterPage({ onNavigate }) {
  const bannerRef = useRef(null);
  const panelRef = useRef(null);
  const formRef = useRef(null);
  usePointerGlow(bannerRef, panelRef);

  const [formValues, setFormValues] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name] && !(name === 'password' && prev.confirmPassword)) {
        return prev;
      }
      const next = { ...prev };
      delete next[name];
      if (name === 'password' && prev.confirmPassword) {
        if (!formValues.confirmPassword) {
          next.confirmPassword = 'Please re-enter your password.';
        } else if (formValues.confirmPassword !== value) {
          next.confirmPassword = 'Passwords do not match.';
        } else {
          delete next.confirmPassword;
        }
      }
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
      const firstErrorField = Object.keys(errors)[0];
      formRef.current?.elements.namedItem(firstErrorField)?.focus();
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
    <div className="register-page">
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
                <span className="register-pill">
                  <i className="register-pill-dot" aria-hidden="true" />
                  Join Our Community
                </span>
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
              <img className="register-logo" src={logoImage} alt="" />
              <span className="register-brand-name">Leaflet</span>
            </div>
          </div>

          <main ref={panelRef} className="register-panel">
            <div className="register-panel-inner">
              <div className="register-badge-row">
                <span className="register-badge">Get started</span>
                <Sparkle />
              </div>
              <h1 className="register-title">Create your account</h1>
              <p className="register-subtitle">
                Set up your personal workspace to write and manage your notes.
              </p>

              <form
                ref={formRef}
                className="register-form"
                onSubmit={handleSubmit}
                noValidate
                aria-busy={isSubmitting}
              >
                <RegisterField
                  id="register-full-name"
                  name="fullName"
                  label="Full name"
                  icon={<UserIcon />}
                  type="text"
                  value={formValues.fullName}
                  onChange={handleChange}
                  placeholder="Your full name"
                  autoComplete="name"
                  autoCapitalize="words"
                  error={fieldErrors.fullName}
                  disabled={isSubmitting}
                />

                <RegisterField
                  id="register-email"
                  name="email"
                  label="Email address"
                  icon={<MailIcon />}
                  type="email"
                  value={formValues.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  error={fieldErrors.email}
                  disabled={isSubmitting}
                />

                <RegisterField
                  id="register-password"
                  name="password"
                  label="Password"
                  icon={<LockIcon />}
                  type="password"
                  value={formValues.password}
                  onChange={handleChange}
                  placeholder="At least 15 characters"
                  autoComplete="new-password"
                  error={fieldErrors.password}
                  disabled={isSubmitting}
                >
                  <PasswordStrength score={scorePassword(formValues.password)} />
                </RegisterField>

                <RegisterField
                  id="register-confirm-password"
                  name="confirmPassword"
                  label="Confirm password"
                  icon={<LockIcon />}
                  type="password"
                  value={formValues.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  error={fieldErrors.confirmPassword}
                  disabled={isSubmitting}
                />

                {apiError && (
                  <div className="register-alert" role="alert">
                    <AlertIcon />
                    <span>{apiError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="register-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <span className="register-spinner" aria-hidden="true" />
                      Creating your account&hellip;
                    </>
                  ) : (
                    'Create account'
                  )}
                </button>
              </form>

              <p className="register-switch">
                Already have an account?{' '}
                <a
                  href="/login"
                  onClick={(event) => handleLinkClick(event, '/login')}
                >
                  Sign in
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
