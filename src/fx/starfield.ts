interface Star {
  x: number;
  y: number;
  /** depth 0.1 (far) .. 1 (near): size, brightness and parallax */
  z: number;
  twinkle: number;
  phase: number;
  color: string;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
}

const COLORS = ['220, 240, 255', '220, 240, 255', '220, 240, 255', '120, 220, 255', '255, 200, 140'];

/**
 * Space background behind the sections: twinkling stars with parallax and an occasional meteor.
 * behindHero: the page starts with the opaque hero, so nothing is drawn while it fills the screen.
 */
export function initStarfield(canvas: HTMLCanvasElement, { behindHero = false } = {}): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let w = 0;
  let h = 0;
  let stars: Star[] = [];
  let meteor: Meteor | null = null;
  let nextMeteor = performance.now() + 4000;
  let raf = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(420, Math.round((w * h) / 4800));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: 0.1 + Math.pow(Math.random(), 2.2) * 0.9,
      twinkle: 0.6 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      color: COLORS[(Math.random() * COLORS.length) | 0],
    }));
    if (reduced) draw(0);
  };

  const draw = (now: number) => {
    ctx.clearRect(0, 0, w, h);
    const scroll = window.scrollY;
    for (const s of stars) {
      const y = (((s.y - scroll * s.z * 0.35) % h) + h) % h;
      const tw = reduced ? 1 : 0.55 + 0.45 * Math.sin(now * 0.001 * s.twinkle + s.phase);
      const size = 0.4 + s.z * 1.5;
      ctx.fillStyle = `rgba(${s.color}, ${(0.25 + s.z * 0.75) * tw})`;
      if (size > 1.2) {
        ctx.beginPath();
        ctx.arc(s.x, y, size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(s.x, y, size, size);
      }
    }
    if (!reduced) drawMeteor(now);
  };

  const drawMeteor = (now: number) => {
    if (!meteor && now > nextMeteor) {
      const fromLeft = Math.random() < 0.5;
      meteor = {
        x: fromLeft ? Math.random() * w * 0.5 : w * 0.5 + Math.random() * w * 0.5,
        y: Math.random() * h * 0.4,
        vx: (fromLeft ? 1 : -1) * (0.55 + Math.random() * 0.35),
        vy: 0.25 + Math.random() * 0.2,
        born: now,
        life: 900 + Math.random() * 500,
      };
    }
    if (!meteor) return;
    const age = now - meteor.born;
    if (age > meteor.life) {
      meteor = null;
      nextMeteor = now + 6000 + Math.random() * 9000;
      return;
    }
    const k = age / meteor.life;
    const x = meteor.x + meteor.vx * age;
    const y = meteor.y + meteor.vy * age;
    const tail = 140;
    const len = Math.hypot(meteor.vx, meteor.vy);
    const grad = ctx.createLinearGradient(x, y, x - (meteor.vx / len) * tail, y - (meteor.vy / len) * tail);
    const alpha = Math.sin(Math.PI * k);
    grad.addColorStop(0, `rgba(200, 245, 255, ${0.9 * alpha})`);
    grad.addColorStop(1, 'rgba(79, 214, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - (meteor.vx / len) * tail, y - (meteor.vy / len) * tail);
    ctx.stroke();
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    // the opaque hero covers the whole screen at the very top: nothing to draw
    if (behindHero && window.scrollY < 2) return;
    draw(now);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  if (reduced) {
    window.addEventListener('scroll', () => draw(0), { passive: true });
    return;
  }
  const start = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(loop);
  };
  document.addEventListener('visibilitychange', start);
  start();
}
