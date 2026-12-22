import { easeOut } from './geometry';
import { glowSprite, reducedMotion, themeColor, withAlpha } from './glow';
import { beat, project, ringOf, rotate, sphereOf, type Vec3 } from './space';

/**
 * The core in miniature on the "Under the hood" page, drawn in 3D on a 2D canvas from particles. When it scrolls into
 * view, they fall from above like rain and land on a glass sphere and three rings around it; then the rings tumble
 * like a gyroscope, each around more than one axis, so they turn all the way round, not only flat. The sphere is
 * see-through: its dots, a brighter rim, a highlight and a small light inside that beats once every five seconds,
 * like the real core; the rings behind it show through.
 *
 * Without JavaScript or a 2D canvas the CSS version in the same place stays (src/styles/tech.css). With reduced
 * motion it is drawn once, assembled and still. It runs only while it is on screen.
 * data-state: waiting → building → built; static with reduced motion.
 */

/** Distance of the camera from the centre (the scene is about 2 units across). */
const CAMERA = 4.2;
/** The farthest a ring reaches from the centre, to fit the drawing into the canvas. */
const REACH = 0.95;
/** The most pixels the canvas holds. */
const MAX_PIXELS = 700_000;

interface Part {
  /** points in its own plane (a ring) or around the centre (the sphere) */
  points: Vec3[];
  /**
   * its angles around X, Y and Z (radians) at the moment the last particle lands, the picture the rain builds (the
   * same as the CSS core's), and how fast it turns around each axis from then on (radians per ms)
   */
  angle: [number, number, number];
  turn: [number, number, number];
  /** turning within its own plane (radians per ms): the dashes and ticks run round */
  spin: number;
  size: number;
  bright: number;
  /** when its particles start falling (ms after the start) */
  from: number;
}

/** A dial: n short ticks, each a few particles close together from the inner to the outer radius. */
const dial = (inner: number, outer: number, n: number, steps = 4) =>
  Array.from({ length: steps }, (_, k) => ringOf(inner + ((outer - inner) * k) / (steps - 1), n)).flat();
const deg = (d: number) => (d * Math.PI) / 180;

/** The sphere, then the dial, the solid ring and the dashed orbit (the order in which they fall). */
const PARTS: Part[] = [
  { points: sphereOf(0.34, 160), angle: [deg(20), 0, 0], turn: [0, 0.0004, 0], spin: 0, size: 0.55, bright: 0.55, from: 0 },
  {
    points: dial(0.56, 0.64, 36),
    angle: [deg(40), deg(-40), 0],
    turn: [-0.00021, 0.00033, 0.0001],
    spin: 0.0003,
    size: 0.62,
    bright: 0.7,
    from: 500,
  },
  { points: ringOf(0.8, 130), angle: [0, deg(64), 0], turn: [0.00009, 0.0005, 0], spin: 0, size: 0.6, bright: 0.75, from: 900 },
  {
    // dashes: three particles on, two off
    points: ringOf(0.95, 120).filter((_, i) => i % 5 < 3),
    angle: [deg(68), 0, 0],
    turn: [0.0004, 0, 0.00011],
    spin: 0.00035,
    size: 0.75,
    bright: 0.85,
    from: 1300,
  },
];
const FALL = { spread: 900, min: 750, max: 1150, flash: 420 };

interface Particle {
  part: number;
  local: Vec3;
  /** when it starts falling, for how long, from how high above the canvas (a share of its width), how far aside (px) */
  launch: number;
  fall: number;
  height: number;
  drift: number;
  phase: number;
}

export function initMiniCore(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-mini-core-canvas]');
  const context = canvas?.getContext('2d');
  if (!canvas || !context) return; // the CSS core stays
  const ctx: CanvasRenderingContext2D = context;
  const sheet: HTMLCanvasElement = canvas;
  root.classList.add('is-live');
  const still = reducedMotion();

  const rand = (from: number, to: number) => from + Math.random() * (to - from);
  const particles: Particle[] = PARTS.flatMap((part, p) =>
    part.points.map((local) => ({
      part: p,
      local,
      launch: part.from + rand(0, FALL.spread),
      fall: rand(FALL.min, FALL.max),
      height: rand(0.08, 0.7),
      drift: rand(-18, 18),
      phase: rand(0, Math.PI * 2),
    })),
  );
  const doneAt = Math.max(...particles.map((p) => p.launch + p.fall));
  /** the sphere's glass appears once its dots have landed */
  const sphereAt = Math.max(...particles.filter((p) => p.part === 0).map((p) => p.launch + p.fall));

  // the canvas reaches above the core (CSS), so the rain is seen falling from higher up: the core is its bottom square
  let width = 0;
  let height = 0;
  let ratio = 1;
  let scale = 1;
  function layout(): void {
    width = sheet.offsetWidth;
    height = sheet.offsetHeight;
    ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)));
    sheet.width = Math.round(width * ratio);
    sheet.height = Math.round(height * ratio);
    // the nearest point of the outer ring, at its biggest, still inside the core's square
    scale = ((width / 2) * 0.9) / ((REACH * CAMERA) / (CAMERA - REACH));
  }

  let color = themeColor(root);
  let sprite = glowSprite(color);
  let frames = 0;
  const stamp = (x: number, y: number, s: number, alpha: number) => {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    const d = s * 9;
    ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d);
  };

  /** The glass of the sphere: almost clear inside, brighter toward the rim, a highlight, a light in the middle. */
  function glass(cx: number, cy: number, r: number, shown: number, b: number): void {
    if (shown <= 0) return;
    ctx.globalCompositeOperation = 'source-over';
    const body = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    body.addColorStop(0, withAlpha(color, 0.015 * shown));
    body.addColorStop(0.72, withAlpha(color, 0.06 * shown));
    body.addColorStop(0.95, withAlpha(color, (0.3 + 0.25 * b) * shown));
    body.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = withAlpha(color, (0.45 + 0.35 * b) * shown);
    ctx.stroke();
    const hx = cx - r * 0.36;
    const hy = cy - r * 0.42;
    const shine = ctx.createRadialGradient(hx, hy, 0, hx, hy, r * 0.42);
    shine.addColorStop(0, `rgba(255, 255, 255, ${(0.5 * shown).toFixed(3)})`);
    shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = shine;
    ctx.fillRect(hx - r * 0.42, hy - r * 0.42, r * 0.84, r * 0.84);
    ctx.globalCompositeOperation = 'lighter';
    stamp(cx, cy, 1.6 + 1.8 * b, (0.45 + 0.55 * b) * shown);
  }

  function draw(now: number): void {
    if (++frames % 90 === 0) {
      const next = themeColor(root);
      if (next !== color) sprite = glowSprite((color = next));
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2;
    const cy = height - width / 2;
    const b = now >= doneAt ? beat(now - doneAt) : 0;
    const assembled = Math.min(1, Math.max(0, (now - sphereAt) / 600));

    // a soft halo behind it all, once it has gathered
    if (assembled > 0) {
      ctx.globalCompositeOperation = 'source-over';
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.48);
      halo.addColorStop(0, withAlpha(color, (0.16 + 0.12 * b) * assembled));
      halo.addColorStop(1, withAlpha(color, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, cy - width / 2, width, width);
    }

    // where every part is turned now: as in the picture when the last particle lands, turning all along
    const since = now - doneAt;
    const turned = PARTS.map((p) => p.angle.map((a, axis) => a + p.turn[axis] * since));
    const spun = PARTS.map((p) => p.spin * since);
    const sphereR = 0.34 * scale;

    const front: Array<[number, number, number, number]> = [];
    ctx.globalCompositeOperation = 'lighter';
    for (const q of particles) {
      const u = (now - q.launch) / q.fall;
      if (u < 0) continue;
      const part = PARTS[q.part];
      const [ax, ay, az] = turned[q.part];
      const local = spun[q.part] ? rotate(q.local, 0, 0, spun[q.part]) : q.local;
      const p = project(rotate(local, ax, ay, az), CAMERA);
      const tx = cx + p.x * scale;
      const ty = cy + p.y * scale;
      // the sphere's dots: brighter in front, dimmer behind; the rings: brighter where they come near
      const depth = q.part === 0 ? 0.55 + 0.45 * (p.z / 0.34) : 0.75 + 0.25 * p.z;
      let alpha = part.bright * depth * (1 + 0.35 * b);
      let s = part.size * p.scale;
      let x = tx;
      let y = ty;
      if (u < 1) {
        // falling: faster and faster, straight down onto its place (which keeps turning)
        x = tx + q.drift * (1 - easeOut(u));
        const top = -q.height * width;
        y = top + (ty - top) * u * u;
        alpha = 0.9;
        stamp(x, y - 7, s * 0.8, 0.35);
        stamp(x, y - 14, s * 0.6, 0.15);
      } else {
        // a flash as it lands, then a gentle shimmer
        const landed = now - q.launch - q.fall;
        if (landed < FALL.flash) {
          alpha += 0.9 * (1 - landed / FALL.flash);
          s += 0.4 * (1 - landed / FALL.flash);
        }
        alpha *= 0.9 + 0.1 * Math.sin(now / 600 + q.phase);
      }
      if (p.z >= 0 || u < 1) {
        front.push([x, y, s, alpha]);
        continue;
      }
      // behind the sphere: seen through its glass, a little dimmer
      if (Math.hypot(x - cx, y - cy) < sphereR) alpha *= 1 - 0.4 * assembled;
      stamp(x, y, s, alpha);
    }
    glass(cx, cy, sphereR * (1 + 0.03 * b), assembled, b);
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, s, alpha] of front) stamp(x, y, s, alpha);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** the scene's own time (ms): it stops while the core is off screen */
  let clock = 0;
  layout();
  new ResizeObserver(() => {
    layout();
    draw(still ? doneAt : clock);
  }).observe(root);

  if (still) {
    // assembled and still: the picture the rain builds
    root.dataset.state = 'static';
    draw(doneAt);
    return;
  }

  // ---------------------------------------------------------------- the clock (stops off screen)
  root.dataset.state = 'waiting';
  let last = 0;
  let raf = 0;
  let visible = false;
  let started = false;

  function step(time: number): void {
    const dt = last ? Math.min(1000, time - last) : 16;
    last = time;
    clock += dt;
    if (clock >= doneAt && root.dataset.state !== 'built') root.dataset.state = 'built';
    draw(clock);
    raf = visible ? requestAnimationFrame(step) : 0;
  }
  function run(): void {
    if (raf || !visible || !started || document.hidden) return;
    last = 0;
    raf = requestAnimationFrame(step);
  }
  function pause(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  // the rain starts once a good part of it is in view (so it is seen falling), and pauses off screen
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (entry.intersectionRatio >= 0.35 && !started) {
        started = true;
        root.dataset.state = 'building';
      }
      if (visible) run();
      else pause();
    },
    { threshold: [0, 0.35] },
  ).observe(root);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : run()));
}
