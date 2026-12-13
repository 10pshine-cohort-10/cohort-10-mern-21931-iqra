const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_FULL_NAME_LENGTH = 2;
const MAX_FULL_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 255;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

const textEncoder = new TextEncoder();

function hasControlChars(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function validateEmailField(rawEmail) {
  if (typeof rawEmail !== 'string') {
    return 'Please enter a valid email address.';
  }

  const normalized = rawEmail.trim().toLowerCase();
  if (
    normalized.length === 0 ||
    normalized.length > MAX_EMAIL_LENGTH ||
    hasControlChars(normalized) ||
    !EMAIL_PATTERN.test(normalized)
  ) {
    return 'Please enter a valid email address.';
  }

  const [, domain] = normalized.split('@');
  const labels = domain.split('.');
  if (labels.length < 2 || labels.some((label) => label.length === 0)) {
    return 'Please enter a valid email address.';
  }

  return '';
}

export function validateFullNameField(rawFullName) {
  if (typeof rawFullName !== 'string') {
    return 'Full name is required.';
  }

  const sanitized = rawFullName.trim().replace(/\s+/g, ' ');
  if (
    sanitized.length < MIN_FULL_NAME_LENGTH ||
    sanitized.length > MAX_FULL_NAME_LENGTH ||
    hasControlChars(sanitized)
  ) {
    return `Full name must be between ${MIN_FULL_NAME_LENGTH} and ${MAX_FULL_NAME_LENGTH} characters.`;
  }

  return '';
}

export function validateRegisterForm({ fullName, email, password }) {
  const errors = {};

  const fullNameError = validateFullNameField(fullName);
  if (fullNameError) {
    errors.fullName = fullNameError;
  }

  const emailError = validateEmailField(email);
  if (emailError) {
    errors.email = emailError;
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.password = 'Password is required.';
  } else if (
    password.trim().length === 0 ||
    password.length < MIN_PASSWORD_LENGTH ||
    textEncoder.encode(password).length > MAX_PASSWORD_BYTES
  ) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters and at most ${MAX_PASSWORD_BYTES} bytes.`;
  }

  return errors;
}

export function validateLoginForm({ email, password }) {
  const errors = {};

  const emailError = validateEmailField(email);
  if (emailError) {
    errors.email = emailError;
  }

  if (
    typeof password !== 'string' ||
    password.length === 0 ||
    textEncoder.encode(password).length > MAX_PASSWORD_BYTES
  ) {
    errors.password = 'Password is required.';
  }

  return errors;
}
