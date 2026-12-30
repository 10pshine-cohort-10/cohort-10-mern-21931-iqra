import { useState } from 'react';
import { AlertIcon, EyeIcon, EyeOffIcon } from './RegisterIcons';

export function RegisterField({
  id,
  name,
  label,
  icon,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  autoCapitalize,
  inputMode,
  spellCheck,
  error,
  hint,
  children,
  disabled = false,
  required = false,
}) {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword && revealed ? 'text' : type;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="register-field">
      <label className="register-field-label" htmlFor={id}>
        {label}
      </label>

      <div
        className={`register-field-control ${
          error ? 'register-field-invalid' : ''
        }`}
      >
        <span className="register-field-icon">{icon}</span>
        <input
          id={id}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize}
          inputMode={inputMode}
          spellCheck={spellCheck}
          disabled={disabled}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className="register-field-input"
        />
        {isPassword && (
          <button
            type="button"
            className="register-field-toggle"
            onClick={() => setRevealed((prev) => !prev)}
            disabled={disabled}
            aria-label={
              revealed
                ? `Hide ${label.toLowerCase()}`
                : `Show ${label.toLowerCase()}`
            }
            aria-pressed={revealed}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>

      <div
        className="register-error-wrap"
        data-open={Boolean(error)}
        aria-live="polite"
      >
        <div className="register-error-inner">
          {error && (
            <p id={errorId} className="register-field-error">
              <AlertIcon />
              <span>{error}</span>
            </p>
          )}
        </div>
      </div>

      {!error && hint && (
        <p id={hintId} className="register-field-hint">
          {hint}
        </p>
      )}

      {children}
    </div>
  );
}
