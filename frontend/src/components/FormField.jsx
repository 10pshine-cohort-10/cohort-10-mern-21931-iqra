import { useState } from 'react';

/**
 * @typedef {Object} FormFieldProps
 * @property {string} id
 * @property {string} name
 * @property {string} label
 * @property {string} [type]
 * @property {string} value
 * @property {import('react').ChangeEventHandler<HTMLInputElement>} onChange
 * @property {string} [placeholder]
 * @property {string} [autoComplete]
 * @property {string} [error]
 * @property {string} [hint]
 * @property {boolean} [required]
 * @property {boolean} [disabled]
 */

/** @param {FormFieldProps} props */
export function FormField({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  hint,
  required = false,
  disabled = false,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPasswordField = type === 'password';
  const inputType = isPasswordField && showPassword ? 'text' : type;

  const describedBy = error
    ? `${id}-error`
    : hint
      ? `${id}-hint`
      : undefined;

  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>

      <div className="field-input-wrap">
        <input
          id={id}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`field-input ${error ? 'field-input-error' : ''} ${
            isPasswordField ? 'field-input-with-toggle' : ''
          }`}
        />

        {isPasswordField && (
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        )}
      </div>

      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
