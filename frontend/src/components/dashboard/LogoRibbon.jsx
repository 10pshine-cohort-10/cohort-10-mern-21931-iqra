import { useCallback, useEffect, useRef } from 'react';
import logoMainImg from '../../assets/dashboard/logo-main.png';
import logoRibbonImg from '../../assets/dashboard/logo-ribbon.png';
import logoQuillImg from '../../assets/dashboard/logo-quill.png';

const LOGO_PATH = {
  quill: { x: 579, y: 35, w: 303, h: 430 },
  tip: [583.27, 463.0],
  pts: [
    [3.34, 68.78], [6.96, 63.79], [10.9, 60.94], [13.53, 64.18], [16.48, 69.49],
    [19.44, 64.03], [22.73, 61.97], [26.34, 62.6], [28.97, 66.4], [34.88, 72.9],
    [38.83, 68.62], [43.43, 67.35], [48.69, 69.33], [54.27, 72.98], [59.86, 76.78],
    [65.12, 78.92], [70.04, 79.08], [74.64, 76.55], [78.26, 67.99], [80.89, 72.9],
    [83.19, 66.32],
  ],
  aspect: 2.8938,
};

const CW = 292;
const CH = 120;
const LW = 244;
const LH = LW / LOGO_PATH.aspect;
const LTOP = CH - LH;
const PX = 0.25 * 0.72;

const toBox = ([px, py]) => [(px / 100) * LW, LTOP + (py / 100) * LH];
const PATH = LOGO_PATH.pts.map(toBox);
const END = PATH[PATH.length - 1];
const REST = [END[0] + 22, END[1] + 2];

const T_IN = 900;
const T_DRAW = 3600;
const T_OUT = 1000;
const TOTAL = T_IN + T_DRAW + T_OUT;
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;

function pointAt(px) {
  if (px <= PATH[0][0]) return PATH[0];
  for (let i = 1; i < PATH.length; i += 1) {
    if (px <= PATH[i][0]) {
      const [ax, ay] = PATH[i - 1];
      const [bx, by] = PATH[i];
      return [px, ay + ((px - ax) / (bx - ax || 1)) * (by - ay)];
    }
  }
  return END;
}

export function LogoRibbon() {
  const box = useRef(null);
  const pen = useRef(null);
  const raf = useRef(0);
  const running = useRef(false);

  const place = useCallback((nx, ny, lift = 0, tilt = 0) => {
    if (!box.current || !pen.current) return;
    const k = box.current.clientWidth / CW;
    pen.current.style.transform = `translate(${(nx - REST[0]) * k}px, ${(ny - REST[1]) * k - lift * k}px) rotate(${tilt}deg)`;
  }, []);

  const play = useCallback(() => {
    const el = box.current;
    if (!el || running.current) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      el.style.setProperty('--reveal', '110%');
      return;
    }

    running.current = true;
    el.style.setProperty('--reveal', '0%');
    const start = PATH[0];
    const xa = PATH[0][0];
    const xb = END[0];
    const t0 = performance.now();

    const frame = (now) => {
      if (!box.current) {
        running.current = false;
        return;
      }
      const t = now - t0;
      if (t < T_IN) {
        const k = easeInOut(t / T_IN);
        place(
          REST[0] + (start[0] - REST[0]) * k,
          REST[1] + (start[1] - REST[1]) * k,
          Math.sin(k * Math.PI) * 8,
          -6 * k
        );
      } else if (t < T_IN + T_DRAW) {
        const k = easeInOut((t - T_IN) / T_DRAW);
        const x = xa + (xb - xa) * k;
        const [nx, ny] = pointAt(x);
        box.current.style.setProperty('--reveal', `${((x + 3) / LW) * 100}%`);
        place(nx, ny, 0, -6 + Math.sin(now / 70) * 2.2);
      } else if (t < TOTAL) {
        const k = easeOut((t - T_IN - T_DRAW) / T_OUT);
        box.current.style.setProperty('--reveal', '110%');
        place(
          END[0] + (REST[0] - END[0]) * k,
          END[1] + (REST[1] - END[1]) * k,
          Math.sin(k * Math.PI) * 10,
          -6 * (1 - k)
        );
      } else {
        box.current.style.setProperty('--reveal', '110%');
        place(REST[0], REST[1]);
        running.current = false;
        return;
      }
      raf.current = requestAnimationFrame(frame);
    };

    raf.current = requestAnimationFrame(frame);
  }, [place]);

  useEffect(() => {
    if (box.current) {
      box.current.style.setProperty('--reveal', '0%');
    }
    const timer = window.setTimeout(play, 600);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf.current);
      running.current = false;
    };
  }, [play]);

  const pct = (v, total) => `${(v / total) * 100}%`;
  const { quill, tip } = LOGO_PATH;
  const qw = quill.w * PX;
  const qLeft = REST[0] - (tip[0] - quill.x) * PX;
  const qTop = REST[1] - (tip[1] - quill.y) * PX;

  return (
    <span ref={box} className="sidebar-logo-ribbon" onPointerEnter={play}>
      <span
        className="sidebar-logo-mark"
        style={{
          left: 0,
          top: pct(LTOP, CH),
          width: pct(LW, CW),
          height: pct(LH, CH),
        }}
      >
        <img
          className="sidebar-logo-layer"
          src={logoMainImg}
          alt="Folio Notes"
          draggable="false"
        />
        <img
          className="sidebar-logo-layer sidebar-logo-ribbon-ink"
          src={logoRibbonImg}
          alt=""
          aria-hidden="true"
          draggable="false"
        />
      </span>
      <img
        ref={pen}
        className="sidebar-logo-quill"
        src={logoQuillImg}
        alt=""
        aria-hidden="true"
        draggable="false"
        style={{
          left: pct(qLeft, CW),
          top: pct(qTop, CH),
          width: pct(qw, CW),
          transformOrigin: `${((tip[0] - quill.x) / quill.w) * 100}% ${((tip[1] - quill.y) / quill.h) * 100}%`,
        }}
      />
    </span>
  );
}
