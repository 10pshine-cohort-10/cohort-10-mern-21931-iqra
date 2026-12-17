const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_FULL_NAME_LENGTH = 2;
const MAX_FULL_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 255;
const MIN_PASSWORD_LENGTH = 15;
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
    return 'Please enter your full name.';
  }

  const sanitized = rawFullName.trim().replace(/\s+/g, ' ');
  if (
    sanitized.length < MIN_FULL_NAME_LENGTH ||
    sanitized.length > MAX_FULL_NAME_LENGTH ||
    hasControlChars(sanitized)
  ) {
    return 'Please enter your full name.';
  }

  return '';
}

export function validatePasswordField(
  password,
  { enforcePolicy = false } = {}
) {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Please create a password.';
  }

  if (textEncoder.encode(password).length > MAX_PASSWORD_BYTES) {
    return `Password must not exceed ${MAX_PASSWORD_BYTES} UTF-8 bytes.`;
  }

  if (enforcePolicy) {
    if (password.trim().length === 0) {
      return 'Password cannot contain only whitespace.';
    }

    if (Array.from(password).length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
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

  const passwordError = validatePasswordField(password, { enforcePolicy: true });
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}

export function validateLoginForm({ email, password }) {
  const errors = {};

  const emailError = validateEmailField(email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = validatePasswordField(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}
