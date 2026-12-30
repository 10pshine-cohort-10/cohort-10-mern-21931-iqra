import { useMemo, useRef, useState } from 'react';
import { STRENGTH_LABELS } from '../../utils/authValidation';

const HEART_VIEWBOX = '487 465 181 64';
const HEART_PATH =
  'M489 516.4 C490.8 517.2 496.5 519.7 500 521 C503.5 522.3 506.7 523.6 510 524.4 C513.3 525.2 516.7 525.6 520 526 C523.3 526.4 526.7 526.5 530 526.6 C533.3 526.7 536.7 526.7 540 526.4 C543.3 526.1 546.7 525.5 550 525 C553.3 524.5 556.7 524.2 560 523.6 C563.3 523.0 566.7 522.4 570 521.6 C573.3 520.8 576.7 519.9 580 519 C583.3 518.1 586.7 517.2 590 516 C593.3 514.8 596.7 513.3 600 511.5 C603.3 509.7 607.0 506.9 610 505 C613.0 503.1 615.7 501.3 618 500 C620.3 498.7 622.3 498.3 624 497 C625.7 495.7 626.8 493.7 628 492 C629.2 490.3 630.2 488.7 631 487 C631.8 485.3 632.8 483.7 633 482 C633.2 480.3 632.9 478.6 632.4 477 C631.9 475.4 630.9 473.6 630 472.5 C629.1 471.4 628.2 471.0 627 470.4 C625.8 469.8 624.3 469.2 623 469 C621.7 468.8 620.3 469.1 619 469.4 C617.7 469.7 616.0 470.2 615 471 C614.0 471.8 613.7 472.7 613 474 C612.3 475.3 611.5 477.2 611 479 C610.5 480.8 610.2 484.0 610 485 C609.8 484.0 609.5 481.0 609 479 C608.5 477.0 607.8 474.5 607 473 C606.2 471.5 605.0 470.8 604 470 C603.0 469.2 602.3 468.6 601 468.4 C599.7 468.2 597.5 468.2 596 469 C594.5 469.8 592.8 471.8 592 473 C591.2 474.2 591.2 474.7 591 476 C590.8 477.3 590.5 479.3 590.5 481 C590.5 482.7 590.4 484.0 591 486 C591.6 488.0 592.8 490.7 594 493 C595.2 495.3 596.3 498.2 598 500 C599.7 501.8 602.0 502.7 604 503.5 C606.0 504.3 607.7 503.9 610 505 C612.3 506.1 615.7 508.8 618 510 C620.3 511.2 622.0 511.7 624 512.3 C626.0 512.9 628.0 513.2 630 513.4 C632.0 513.5 634.0 513.5 636 513.2 C638.0 512.9 640.0 512.2 642 511.6 C644.0 511.0 646.0 510.3 648 509.5 C650.0 508.7 652.0 507.9 654 507 C656.0 506.1 658.0 505.3 660 504.4 C662.0 503.5 665.0 502.1 666 501.6';

const LEAF_COLORS = ['#9fb97c', '#b4c98d', '#86a468', '#c3d3a0'];
const PETAL_COLORS = ['#f6a6b4', '#f9c3cb', '#ee8fa1'];

const PUFFS = [
  [5.2, 0, 0.6],
  [6, -1.7, -0.7],
  [4.6, -3.1, 0.4],
  [5.6, -4.3, -0.4],
  [6.4, -2.4, 0.8],
  [4.8, -0.8, -0.9, true],
  [5.4, -2.9, 0.9, true],
  [4.4, -3.8, 0, true],
];

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Leaf({ color }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M12 1.5C6 5.5 4 12.5 7 21c6.5-.8 11.6-6.2 12.4-15C16.6 3.8 14.2 2.6 12 1.5Z" fill={color} />
      <path d="M8.2 19.2C10 13.4 12.8 8.6 16.2 5" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function Petal({ color }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M12 1.5c4.4 3 7.6 8.6 4.4 14.4-1.6 2.9-5 5-8.2 5C4.4 17.4 6 7 12 1.5Z" fill={color} />
      <path d="M12 4.5c-1.6 4-2.2 8.6-3.2 14.4" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function FallingLeaves({ count = 16 }) {
  const items = useMemo(() => {
    const rand = mulberry32(11);
    return Array.from({ length: count }, (_, i) => {
      const petal = i % 3 === 2;
      const palette = petal ? PETAL_COLORS : LEAF_COLORS;
      return {
        id: i,
        petal,
        color: palette[Math.floor(rand() * palette.length)],
        style: {
          '--left': (rand() * 100).toFixed(1),
          '--size': `${((petal ? 12 : 18) + rand() * (petal ? 8 : 16)).toFixed(0)}px`,
          '--dur': `${(15 + rand() * 15).toFixed(1)}s`,
          '--delay': `${(-rand() * 30).toFixed(1)}s`,
          '--drift': `${((rand() - 0.5) * 240).toFixed(0)}px`,
          '--rot': `${((rand() - 0.5) * 520).toFixed(0)}deg`,
          '--sway': `${(3 + rand() * 4).toFixed(1)}s`,
        },
      };
    });
  }, [count]);

  return (
    <div className="register-leaves-layer" aria-hidden="true">
      {items.map(({ id, petal, color, style }) => (
        <span key={id} className="register-leaf" style={style}>
          <span className="register-leaf-sway">
            {petal ? <Petal color={color} /> : <Leaf color={color} />}
          </span>
        </span>
      ))}
    </div>
  );
}

export function Steam() {
  const [hot, setHot] = useState(false);

  return (
    <>
      <div
        className={`register-steam ${hot ? 'register-steam-hot' : ''}`}
        aria-hidden="true"
      >
        {PUFFS.map(([duration, delay, sx, extra], i) => (
          <i
            key={i}
            className={extra ? 'register-steam-extra' : undefined}
            style={{ '--d': `${duration}s`, '--dl': `${delay}s`, '--sx': `${sx}cqw` }}
          />
        ))}
      </div>
      <div
        className="register-mug-hit"
        aria-hidden="true"
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
      />
    </>
  );
}

export function HeartRibbon() {
  const pathRef = useRef(null);
  const ready = useRef(false);

  function redraw() {
    const path = pathRef.current;
    if (!path || !ready.current) return;
    ready.current = false;
    path.classList.remove('register-heart-play');
    void path.getBoundingClientRect();
    path.classList.add('register-heart-play');
    path.style.animationDelay = '0s';
  }

  return (
    <svg
      className="register-heart"
      viewBox={HEART_VIEWBOX}
      aria-hidden="true"
      focusable="false"
    >
      <path
        ref={pathRef}
        className="register-heart-ribbon register-heart-play"
        pathLength="1"
        d={HEART_PATH}
        onAnimationEnd={() => {
          ready.current = true;
        }}
      />
      <path
        className="register-heart-hit"
        d={HEART_PATH}
        onPointerEnter={redraw}
        onClick={redraw}
      />
    </svg>
  );
}

export function Sparkle() {
  return (
    <svg
      className="register-sparkle"
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#f4bd45"
        d="M17 3c1.200 8.500 4.500 12.200 13 13.500C21.500 18 18.200 21.500 17 30c-1.200-8.500-4.500-12-13-13.500C12.500 15.200 15.800 11.500 17 3Z"
      />
      <path
        fill="#f9d77e"
        d="M31 22c.5 3.300 1.800 4.700 5 5.200-3.200.5-4.500 1.900-5 5.200-.5-3.300-1.800-4.700-5-5.200 3.200-.5 4.500-1.900 5-5.200Z"
      />
    </svg>
  );
}

export function PasswordStrength({ score }) {
  if (!score) return null;

  return (
    <div className="register-strength" data-level={score} role="status">
      <div className="register-strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className={level <= score ? 'register-strength-on' : undefined}
          />
        ))}
      </div>
      <span className="register-strength-label">
        Password strength: {STRENGTH_LABELS[score]}
      </span>
    </div>
  );
}
