const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export function UserIcon() {
  return (
    <svg {...base}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.8 20c.6-3.6 3.5-5.6 7.2-5.6s6.6 2 7.2 5.6" />
    </svg>
  );
}

export function MailIcon() {
  return (
    <svg {...base}>
      <rect x="3.2" y="5.2" width="17.6" height="13.6" rx="2.6" />
      <path d="m4.2 7.2 7.8 6 7.8-6" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg {...base}>
      <rect x="4.8" y="10.6" width="14.4" height="9.4" rx="2.6" />
      <path d="M8 10.6V8a4 4 0 0 1 8 0v2.6M12 14.4v2.2" />
    </svg>
  );
}

export function EyeIcon() {
  return (
    <svg {...base}>
      <path d="M2.4 12S6 5.8 12 5.8 21.6 12 21.6 12 18 18.2 12 18.2 2.4 12 2.4 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function EyeOffIcon() {
  return (
    <svg {...base}>
      <path d="M9.9 5.97A9.6 9.6 0 0 1 12 5.8c6 0 9.6 6.2 9.6 6.2a16 16 0 0 1-2.9 3.5M6.1 7.6A16 16 0 0 0 2.4 12s3.6 6.2 9.6 6.2a9.4 9.4 0 0 0 4-.9" />
      <path d="M9.9 9.9a2.8 2.8 0 0 0 4 4M3 3l18 18" />
    </svg>
  );
}

export function AlertIcon() {
  return (
    <svg {...base} width="16" height="16" strokeWidth={2}>
      <circle cx="12" cy="12" r="9.2" />
      <path d="M12 7.6v5.2M12 16.3h.01" />
    </svg>
  );
}
