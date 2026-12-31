const claudeBase = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export function HomeIcon(props) {
  return (
    <svg viewBox="0 0 32 32" {...claudeBase} strokeWidth={2} {...props}>
      <path d="M4 15.5 16 5l12 10.5" />
      <path d="M7.5 13v13.5h6.5v-8h4v8h6.5V13" />
    </svg>
  );
}

export function NotebookIcon(props) {
  return (
    <svg viewBox="0 0 32 32" {...claudeBase} strokeWidth={2} {...props}>
      <rect x="6.5" y="4.5" width="19" height="23" rx="3" />
      <path d="M11 4.5v23M15.5 11h6.5M15.5 15h6.5" />
      <path d="M9 28.5h16" />
    </svg>
  );
}

export function UserIcon(props) {
  return (
    <svg viewBox="0 0 32 32" {...claudeBase} strokeWidth={2} {...props}>
      <circle cx="16" cy="10.5" r="5.5" />
      <path d="M5.5 28c1-6 5.2-9 10.5-9s9.5 3 10.5 9" />
    </svg>
  );
}

export function SearchIcon(props) {
  return (
    <svg viewBox="0 0 24 24" {...claudeBase} {...props}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </svg>
  );
}

export function SlidersIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} {...claudeBase} {...props}>
      <path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="17" r="2" />
    </svg>
  );
}

export function BellIcon(props) {
  return (
    <svg viewBox="0 0 24 24" {...claudeBase} strokeWidth={1.6} {...props}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z" />
      <path d="M10 20.8a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

export function PlusIcon(props) {
  return (
    <svg viewBox="0 0 24 24" {...claudeBase} {...props}>
      <path d="M12 4v16M4 12h16" />
    </svg>
  );
}

export function ChevronRightIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} {...claudeBase} {...props}>
      <path d="m9.5 6.5 5 5.5-5 5.5" />
    </svg>
  );
}

export function ChevronDownIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} {...claudeBase} strokeWidth={2} {...props}>
      <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
    </svg>
  );
}

export function ArrowLeftIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} {...claudeBase} {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function NotePageIcon(props) {
  return (
    <svg viewBox="0 0 32 32" {...claudeBase} {...props}>
      <path d="M8 4.5h11l6 6V18" />
      <path d="M8 4.5v23h10" />
      <path d="M19 4.5v6h6" />
      <path d="M12 14h8M12 18h5" />
      <path d="M23.5 22v8M19.5 26h8" />
    </svg>
  );
}

export function ChecklistIcon(props) {
  return (
    <svg viewBox="0 0 32 32" {...claudeBase} {...props}>
      <rect x="5" y="5" width="22" height="22" rx="4" />
      <path d="m10 12.5 2.2 2.2 4-4.2M10 20.5l2.2 2.2 4-4.2M19 13h4.5M19 21h4.5" />
    </svg>
  );
}

export function SparkleIcon(props) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" {...props}>
      <path
        d="M16 2c1 8 4 12 14 14-10 2-13 6-14 14-1-8-4-12-14-14C12 14 15 10 16 2Z"
        fill="#f6b73c"
      />
      <path
        d="M16 7c.8 5.5 3 8 8 9-5 1-7.2 3.5-8 9-.8-5.5-3-8-8-9 5-1 7.2-3.5 8-9Z"
        fill="#fbd877"
      />
    </svg>
  );
}

export function EditIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} {...claudeBase} {...props}>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
    </svg>
  );
}

export function TrashIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} {...claudeBase} {...props}>
      <path d="M4.5 7h15M9.5 3.5h5M7 7l1 13.5h8L17 7" />
    </svg>
  );
}

export function MenuIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} {...claudeBase} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function CloseIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width={18} height={18} {...claudeBase} {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
