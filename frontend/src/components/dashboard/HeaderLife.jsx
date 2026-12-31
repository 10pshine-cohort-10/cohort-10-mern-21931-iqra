// Sparkle & petal coordinates from Claude's HeaderLife (relative to main canvas right of x=334)
const SPARKLES = [
  [1086, 56, 20, 0],
  [1218, 92, 14, 1.3],
  [1498, 106, 18, 2.4],
  [1590, 66, 14, 0.7],
  [1022, 124, 12, 3.1],
  [1424, 62, 16, 1.9],
  [1640, 196, 12, 2.8],
  [905, 112, 12, 3.6],
];

const DRIFT = [
  [1150, 40, 11, 0, 14, 0],
  [1290, -50, 13, 3, 12, 1],
  [1440, 36, 12, 6, 15, 0],
  [1560, -30, 14, 1.5, 12, 0],
  [1070, -26, 12, 8, 11, 1],
  [1370, 52, 15, 10, 13, 0],
];

export function HeaderLife() {
  return (
    <div className="header-life-layer" aria-hidden="true">
      <i className="header-shine" />
      {SPARKLES.map(([x, y, size, delay], index) => (
        <svg
          key={`s${index}`}
          className="header-spark"
          viewBox="0 0 24 24"
          style={{
            '--x': x - 334,
            '--y': y,
            '--z': size,
            '--d': `${delay}s`,
          }}
        >
          <path
            d="M12 0c1 7 4 10 12 12-8 2-11 5-12 12-1-7-4-10-12-12 8-2 11-5 12-12Z"
            fill="#fff6d6"
          />
        </svg>
      ))}
      {DRIFT.map(([x, dx, dur, delay, size, leaf], index) => (
        <svg
          key={`p${index}`}
          className="header-petal"
          viewBox="0 0 24 24"
          style={{
            '--x': x - 334,
            '--dx': dx,
            '--dur': `${dur}s`,
            '--d': `${delay}s`,
            '--z': size,
          }}
        >
          {leaf ? (
            <path
              d="M12 1.5C6 5.5 4 12.5 7 21c6.5-.8 11.6-6.2 12.4-15C16.6 3.8 14.2 2.6 12 1.5Z"
              fill="#a9c286"
            />
          ) : (
            <path
              d="M12 1.5c4.4 3 7.6 8.6 4.4 14.4-1.6 2.9-5 5-8.2 5C4.4 17.4 6 7 12 1.5Z"
              fill="#f6a6b4"
            />
          )}
        </svg>
      ))}
    </div>
  );
}
