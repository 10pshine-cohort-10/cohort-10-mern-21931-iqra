import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const PINKS = [
  ['#fbc2cf', '#f08ea8'],
  ['#ffd9de', '#f4a3b6'],
  ['#fde0c8', '#f2a98a'],
  ['#eadcf8', '#b99be0'],
];
const GLINT = ['#fff3c4', '#ffd6e0', '#e6d9ff', '#ffffff'];

function petalSprite([a, b], size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(
    size * 0.5,
    size * 0.7,
    1,
    size * 0.5,
    size * 0.55,
    size * 0.6
  );
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(size * 0.5, size * 0.04);
  g.bezierCurveTo(size * 0.95, size * 0.3, size * 0.88, size * 0.82, size * 0.5, size * 0.96);
  g.bezierCurveTo(size * 0.12, size * 0.82, size * 0.05, size * 0.3, size * 0.5, size * 0.04);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = size * 0.03;
  g.beginPath();
  g.moveTo(size * 0.5, size * 0.14);
  g.quadraticCurveTo(size * 0.52, size * 0.5, size * 0.5, size * 0.86);
  g.stroke();
  return c;
}

function star(g, x, y, r, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.moveTo(0, -r);
  g.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0);
  g.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
  g.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0);
  g.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r);
  g.fill();
  g.restore();
}

export const NotebookMagic = forwardRef(function NotebookMagic(
  { petals = 0, tone = 'rose' },
  ref
) {
  const cv = useRef(null);
  const api = useRef({ burst: () => {} });

  useImperativeHandle(
    ref,
    () => ({ burst: (x, y, n) => api.current.burst(x, y, n) }),
    []
  );

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return undefined;
    const g = canvas.getContext('2d');
    if (!g) return undefined;

    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let raf = 0;
    let last = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const sprites = PINKS.map((p) => petalSprite(p, 64));
    const sparks = [];
    const pointer = { x: -999, y: -999, gx: -999, gy: -999, on: false };

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const mkPetal = (fresh) => ({
      x: Math.random() * W,
      y: fresh ? -60 - Math.random() * H : Math.random() * H,
      size: 30 + Math.random() * 28,
      vy: 22 + Math.random() * 26,
      sway: 20 + Math.random() * 36,
      ph: Math.random() * 6.28,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 1.4,
      spr: sprites[(Math.random() * sprites.length) | 0],
      a: 0.55 + Math.random() * 0.35,
    });

    resize();
    const ps = reduce ? [] : Array.from({ length: petals }, () => mkPetal(false));

    const spawn = (x, y, vx, vy, life, size) =>
      sparks.push({
        x,
        y,
        vx,
        vy,
        life,
        max: life,
        size,
        c: GLINT[(Math.random() * GLINT.length) | 0],
        rot: Math.random() * 3,
      });

    api.current.burst = (x, y, n = 34) => {
      if (reduce) return;
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * 6.28;
        const s = 60 + Math.random() * 240;
        spawn(
          x,
          y,
          Math.cos(a) * s,
          Math.sin(a) * s - 40,
          0.8 + Math.random() * 0.9,
          5 + Math.random() * 10
        );
      }
    };

    const move = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.on = true;
      if (!reduce && Math.random() < 0.45) {
        spawn(
          e.clientX + (Math.random() - 0.5) * 10,
          e.clientY + (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 30,
          18 + Math.random() * 30,
          0.7 + Math.random() * 0.5,
          4 + Math.random() * 6
        );
      }
    };

    const leave = () => {
      pointer.on = false;
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, W, H);
      if (!reduce && pointer.on) {
        pointer.gx += (pointer.x - pointer.gx) * 0.18;
        pointer.gy += (pointer.y - pointer.gy) * 0.18;
        const r = g.createRadialGradient(
          pointer.gx,
          pointer.gy,
          0,
          pointer.gx,
          pointer.gy,
          120
        );
        r.addColorStop(
          0,
          tone === 'rose' ? 'rgba(255,222,200,0.34)' : 'rgba(230,214,255,0.34)'
        );
        r.addColorStop(1, 'rgba(255,230,210,0)');
        g.fillStyle = r;
        g.fillRect(pointer.gx - 120, pointer.gy - 120, 240, 240);
      }
      ps.forEach((p, i) => {
        p.y += p.vy * dt;
        p.ph += dt * 0.9;
        p.rot += p.vr * dt;
        const x = p.x + Math.sin(p.ph) * p.sway;
        if (p.y > H + 70) ps[i] = mkPetal(true);
        g.save();
        g.globalAlpha = p.a;
        g.translate(x, p.y);
        g.rotate(p.rot);
        g.scale(Math.cos(p.ph * 1.3) * 0.35 + 0.65, 1);
        g.drawImage(p.spr, -p.size / 2, -p.size / 2, p.size, p.size);
        g.restore();
      });
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.97;
        s.vy = s.vy * 0.97 + 60 * dt;
        s.rot += dt * 2;
        const k = s.life / s.max;
        g.globalAlpha = Math.min(1, k * 1.6);
        g.fillStyle = s.c;
        g.shadowColor = '#ffd9a0';
        g.shadowBlur = 8;
        star(g, s.x, s.y, s.size * (0.4 + k * 0.6), s.rot);
      }
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move);
    document.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', vis);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [petals, tone]);

  return (
    <canvas
      ref={cv}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 140,
      }}
    />
  );
});

export default NotebookMagic;
