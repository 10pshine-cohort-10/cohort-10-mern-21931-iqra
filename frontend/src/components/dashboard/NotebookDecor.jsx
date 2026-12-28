/* Exact hand-drawn SVG illustrations from Claude's notebook reference (inline SVG, no image files). */
const P = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };

export const TulipArt = (props) => (
  <svg viewBox="0 0 60 90" {...props} aria-hidden="true">
    <path d="M30 88V44" stroke="#7fa467" strokeWidth="3" {...P} />
    <path d="M30 70c-12-2-18-10-20-20 10 2 18 8 20 20Z" fill="#a9c78c" />
    <path d="M30 62c10-2 16-8 18-16-9 1-16 6-18 16Z" fill="#9dbd80" />
    <path d="M14 22c0 16 7 26 16 26s16-10 16-26c-5 3-9 1-16-6-7 7-11 9-16 6Z" fill="#f29ab0" />
    <path d="M30 16c-4 10-4 22 0 32 4-10 4-22 0-32Z" fill="#f7b9c8" />
  </svg>
);

export const DaisyArt = (props) => (
  <svg viewBox="0 0 90 110" {...props} aria-hidden="true">
    <path
      d="M45 108C44 80 40 60 30 40M45 108c3-24 8-42 22-60M45 108V30"
      stroke="#86a96c"
      strokeWidth="2.6"
      {...P}
    />
    {[
      [30, 38],
      [67, 46],
      [45, 26],
    ].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y})`}>
        {Array.from({ length: 8 }, (_, k) => (
          <ellipse
            key={k}
            cx="0"
            cy="-9"
            rx="4"
            ry="8"
            fill="#fffdf6"
            stroke="#ecd9a0"
            strokeWidth="0.8"
            transform={`rotate(${k * 45})`}
          />
        ))}
        <circle r="4.5" fill="#f2c24f" />
      </g>
    ))}
    <path
      d="M30 78c-8-2-12-8-12-14 7 1 11 6 12 14Z M58 74c8-2 12-8 12-14-7 1-11 6-12 14Z"
      fill="#a9c78c"
    />
  </svg>
);

export const BowArt = (props) => (
  <svg viewBox="0 0 80 60" {...props} aria-hidden="true">
    <path
      d="M40 30C28 10 8 8 6 22s18 18 34 8Zm0 0c12-20 32-22 34-8S56 40 40 30Z"
      fill="#f6a8b8"
      stroke="#e0788a"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M40 30c-6 10-10 20-12 28l8-6 4 6 4-6 8 6c-2-8-6-18-12-28Z"
      fill="#f08ea4"
      stroke="#e0788a"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="40" cy="30" r="6" fill="#f4a0b2" stroke="#e0788a" strokeWidth="1.6" />
  </svg>
);

export const MoonArt = (props) => (
  <svg viewBox="0 0 120 80" {...props} aria-hidden="true">
    <path
      d="M44 8a26 26 0 1 0 22 40 22 22 0 0 1-22-40Z"
      fill="#f6df9a"
      stroke="#e3c56c"
      strokeWidth="1.6"
    />
    <path
      d="M86 20l2.5 6 6 2.5-6 2.5L86 37l-2.5-6-6-2.5 6-2.5Z M104 50l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8Z"
      fill="#f6df9a"
    />
    <path
      d="M62 70c-6 0-10-4-10-9s5-9 11-8c2-6 9-9 15-6 5-4 14-1 15 6 6 0 10 4 10 9s-4 8-9 8Z"
      fill="#fff"
      stroke="#d6cdee"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

export const Spark = (props) => (
  <svg viewBox="0 0 24 24" {...props} aria-hidden="true">
    <path
      d="M12 0c1 7 4 10 12 12-8 2-11 5-12 12-1-7-4-10-12-12 8-2 11-5 12-12Z"
      fill="currentColor"
    />
  </svg>
);

export const PolaroidArt = ({ tape = '#f4b9c6', photo = null, className }) => (
  <svg viewBox="0 0 150 170" className={className} aria-hidden="true">
    <g transform="rotate(-5 75 90)">
      <rect x="14" y="16" width="118" height="140" rx="4" fill="#fffdf8" stroke="#e8dccb" />
      <defs>
        <linearGradient id="folio-pol-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6efe0" />
          <stop offset="1" stopColor="#e9c9a0" />
        </linearGradient>
        <clipPath id="folio-pol-clip">
          <rect x="24" y="28" width="98" height="108" />
        </clipPath>
      </defs>
      {photo ? (
        <image
          href={photo}
          x="24"
          y="28"
          width="98"
          height="108"
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#folio-pol-clip)"
        />
      ) : (
        <>
          <rect x="24" y="28" width="98" height="98" fill="url(#folio-pol-sky)" />
          <rect x="40" y="34" width="62" height="58" fill="#fff9ec" stroke="#b9895a" strokeWidth="3" />
          <path d="M71 34v58M40 63h62" stroke="#b9895a" strokeWidth="2.4" />
          <path d="M44 38l22 24-22 4Z" fill="#fff" opacity="0.6" />
          <rect x="28" y="98" width="86" height="22" rx="3" fill="#d7b48c" />
          <rect x="34" y="92" width="46" height="9" rx="2" fill="#f0e2cc" stroke="#cdb08a" />
          <path d="M92 100h14v8a8 8 0 0 1-16 0v-8Z" fill="#f7efe4" stroke="#cfae8a" />
        </>
      )}
      <rect x="44" y="4" width="62" height="22" fill={tape} opacity="0.85" />
    </g>
  </svg>
);

const MAGIC_SPARKS = [
  [8, 12, 14],
  [70, 6, 9],
  [88, 40, 12],
  [30, 56, 8],
  [60, 70, 10],
];

export function BookSparkles({ color, ...props }) {
  return (
    <svg viewBox="0 0 100 80" aria-hidden="true" style={{ color }} {...props}>
      {MAGIC_SPARKS.map(([x, y, size], idx) => (
        <Spark key={idx} x={x} y={y} width={size} height={size} />
      ))}
    </svg>
  );
}

const NOTEBOOK_THEME_ART = {
  tulip: TulipArt,
  daisy: DaisyArt,
  bow: BowArt,
  moon: MoonArt,
};

export function NotebookThemeArt({ decor, className }) {
  const ArtComponent = NOTEBOOK_THEME_ART[decor];
  if (!ArtComponent) return null;
  return <ArtComponent className={className} />;
}
