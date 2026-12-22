import { scramble } from '../fx/scramble';
import {
  bend,
  connector,
  curve,
  distance,
  easeOut,
  lerp,
  onCircle,
  particlesFor,
  pointAt,
  stops,
  type Circle,
  type Point,
} from './geometry';
import { glowSprite, reducedMotion, themeColor } from './glow';

/**
 * The pipeline diagram of the "Under the hood" page builds itself from particles: a cloud of dust gathers into each
 * stage's node, one after another, the links between them condense out of it, and then data packets run along the
 * line, lighting up every stage they pass and bursting into sparks at "Deploy".
 *
 * The diagram itself is HTML (src/render/tech.ts): without JavaScript, with reduced motion or without a 2D canvas,
 * CSS draws the nodes and the links (data-state="static"). Here a canvas behind the HTML draws the particles; the
 * targets come from where the nodes are on the page, so the same code serves the row on a wide screen and the
 * column on a phone, and it follows a resize. It runs only while it is on screen.
 *
 * data-state on the diagram: waiting (not seen yet) → building → built (the packets run); static without animation.
 * Each stage gets is-built when its node has gathered, and is-hit for a moment when a packet passes it.
 */

/** Timing (ms of the diagram's own clock, which stops while it is off screen) and sizes (CSS pixels). */
const TIME = { firstNode: 250, between: 330, scatter: 420, fly: 1150, flyLink: 650, linkFrom: 560, linkSpan: 360, packetEvery: 2900 };
const SIZE = { ring: 3, ticks: 10, linkGap: 7, spacing: 7, packetSpeed: 0.45, trail: 12, sparkle: 46 };
const COUNT = { ring: 44, ticks: 12, sparks: 16 };
/** the most pixels the canvas holds (its resolution drops below the screen's on big diagrams) */
const MAX_PIXELS = 1_000_000;

type Slot =
  /** on the ring of a node, at an angle (radians), `out` pixels outside its edge */
  | { kind: 'node'; node: number; angle: number; out: number }
  /** on the link after a node, a share of its length along it */
  | { kind: 'link'; link: number; along: number };

interface Particle {
  slot: Slot;
  /** where it waits as dust, as a share of the canvas (it follows a resize) */
  fx: number;
  fy: number;
  /** when it sets off, how long it flies, how far its path bends sideways */
  launch: number;
  fly: number;
  swirl: number;
  size: number;
  /** its shimmer once settled */
  phase: number;
  /** where it is going now (from the layout) */
  tx: number;
  ty: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
}

/**
 * Where an element is inside `root` (its top left corner), from the layout: transforms do not count, such as the
 * nodes' scale while they gather (getBoundingClientRect would give the scaled box).
 */
function offsetIn(el: HTMLElement, root: HTMLElement): Point {
  let x = 0;
  let y = 0;
  for (let at: HTMLElement | null = el; at && at !== root; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y };
}

/** Decode the visible language version of a stage's name. */
function decodeName(stage: HTMLElement): void {
  const name = stage.querySelector<HTMLElement>('.pipeline__name');
  if (!name) return;
  const target = name.querySelector<HTMLElement>(`[data-l="${document.documentElement.lang}"]`) ?? name;
  scramble(target, target.textContent ?? '', 700);
}

export function initPipeline(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-pipeline-canvas]');
  const stages = [...root.querySelectorAll<HTMLElement>('[data-stage]')];
  const nodes = stages.map((s) => s.querySelector<HTMLElement>('.pipeline__node'));
  const context = canvas?.getContext('2d');
  if (!canvas || !context || reducedMotion() || !stages.length || nodes.some((n) => !n)) {
    root.dataset.state = 'static';
    return;
  }
  const ctx: CanvasRenderingContext2D = context;
  root.dataset.state = 'waiting';

  // ---------------------------------------------------------------- the particles and their places
  const particles: Particle[] = [];
  const rand = (from: number, to: number) => from + Math.random() * (to - from);
  stages.forEach((_, i) => {
    const start = TIME.firstNode + i * TIME.between;
    const add = (slot: Slot, size: number) =>
      particles.push({
        slot,
        fx: Math.random(),
        fy: Math.random(),
        launch: start + rand(0, TIME.scatter),
        fly: TIME.fly * rand(0.8, 1.2),
        swirl: rand(-0.45, 0.45),
        size,
        phase: rand(0, Math.PI * 2),
        tx: 0,
        ty: 0,
      });
    for (let k = 0; k < COUNT.ring; k++) add({ kind: 'node', node: i, angle: (k / COUNT.ring) * Math.PI * 2, out: SIZE.ring }, rand(0.9, 1.3));
    for (let k = 0; k < COUNT.ticks; k++)
      add({ kind: 'node', node: i, angle: ((k + 0.5) / COUNT.ticks) * Math.PI * 2, out: SIZE.ticks }, rand(0.6, 0.85));
  });

  let circles: Circle[] = [];
  let links: Array<[Point, Point]> = [];
  /** the packets' path: through the middle of every node */
  let path: Point[] = [];
  let pathStops: number[] = [];
  let width = 0;
  let height = 0;
  let ratio = 1;

  /** Where everything is now: the nodes' places in the diagram, relative to the canvas (which reaches past it). */
  function layout(): void {
    const sheet = canvas!;
    width = sheet.offsetWidth;
    height = sheet.offsetHeight;
    // sharp on dense screens, but at most about a million pixels to fill every frame (the glow is soft anyway)
    ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)));
    sheet.width = Math.round(width * ratio);
    sheet.height = Math.round(height * ratio);
    circles = nodes.map((n) => {
      const at = offsetIn(n!, root);
      return { x: at.x - sheet.offsetLeft + n!.offsetWidth / 2, y: at.y - sheet.offsetTop + n!.offsetHeight / 2, r: n!.offsetWidth / 2 };
    });
    links = circles.slice(1).map((c, i) => connector(circles[i], c, SIZE.linkGap));
    path = circles.map(({ x, y }) => ({ x, y }));
    pathStops = stops(path);
    for (const p of particles) {
      const t = p.slot.kind === 'node' ? onCircle(circles[p.slot.node], p.slot.angle, circles[p.slot.node].r + p.slot.out) : lerp(...links[p.slot.link], p.slot.along);
      p.tx = t.x;
      p.ty = t.y;
    }
  }

  // the links get their particles from the first layout (as many as their length holds)
  layout();
  links.forEach(([a, b], i) => {
    const count = particlesFor(distance(a, b), SIZE.spacing);
    const start = TIME.firstNode + i * TIME.between + TIME.linkFrom;
    for (let k = 0; k < count; k++) {
      const along = count === 1 ? 0.5 : k / (count - 1);
      const at = lerp(a, b, along);
      particles.push({
        slot: { kind: 'link', link: i, along },
        // the link's dust waits close to it: it condenses onto the line rather than flying across the diagram
        fx: (at.x + rand(-70, 70)) / width,
        fy: (at.y + rand(-50, 50)) / height,
        launch: start + along * TIME.linkSpan + rand(0, 90),
        fly: TIME.flyLink * rand(0.8, 1.2),
        swirl: rand(-0.3, 0.3),
        size: rand(0.75, 1),
        phase: rand(0, Math.PI * 2),
        tx: at.x,
        ty: at.y,
      });
    }
  });
  layout();

  /** When each node has gathered (its last particle landed), and when the whole diagram has. */
  const builtAt = stages.map((_, i) =>
    Math.max(...particles.filter((p) => p.slot.kind === 'node' && p.slot.node === i).map((p) => p.launch + p.fly)),
  );
  const doneAt = Math.max(...particles.map((p) => p.launch + p.fly));
  const built = stages.map(() => false);
  /** a node flares when it gathers or a packet passes (1 → 0) */
  const flare = stages.map(() => 0);

  // ---------------------------------------------------------------- packets and sparks
  let packets: number[] = [];
  let nextPacket = 0;
  let sparks: Spark[] = [];
  /** which node each packet has reached (so each one lights a stage once) */
  const reached = new Map<number, number>();

  function hit(i: number): void {
    flare[i] = 1;
    const stage = stages[i];
    stage.classList.remove('is-hit');
    void stage.offsetWidth; // restart the CSS pulse
    stage.classList.add('is-hit');
  }

  function burst(at: Circle, now: number): void {
    for (let k = 0; k < COUNT.sparks; k++) {
      const a = (k / COUNT.sparks) * Math.PI * 2 + rand(-0.2, 0.2);
      const speed = rand(0.05, 0.12);
      const from = onCircle(at, a, at.r + 2);
      sparks.push({ x: from.x, y: from.y, vx: Math.sin(a) * speed, vy: -Math.cos(a) * speed, born: now });
    }
  }

  // ---------------------------------------------------------------- drawing
  let color = themeColor(root);
  let sprite = glowSprite(color);
  let frames = 0;
  const stamp = (x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    const s = size * 9;
    ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
  };

  function draw(now: number): void {
    // the theme can change (red team mode): look again now and then
    if (++frames % 90 === 0) {
      const next = themeColor(root);
      if (next !== color) sprite = glowSprite((color = next));
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    // where each packet's head is (how far along the line, and the point there)
    const head = packets.map((born) => (now - born) * SIZE.packetSpeed);
    const heads = head.map((d) => pointAt(path, d));

    for (const p of particles) {
      const t = (now - p.launch) / p.fly;
      let x: number;
      let y: number;
      let alpha: number;
      if (t <= 0) {
        // dust, drifting where it waits
        x = p.fx * width + Math.sin(now / 900 + p.phase) * 3;
        y = p.fy * height + Math.cos(now / 1100 + p.phase) * 3;
        alpha = 0.16 + 0.08 * Math.sin(now / 500 + p.phase);
      } else if (t < 1) {
        const from = { x: p.fx * width, y: p.fy * height };
        const to = { x: p.tx, y: p.ty };
        const at = curve(from, bend(from, to, p.swirl), to, easeOut(t));
        x = at.x;
        y = at.y;
        alpha = 0.25 + 0.75 * t;
      } else {
        x = p.tx;
        y = p.ty;
        alpha = 0.72 + 0.18 * Math.sin(now / 700 + p.phase);
      }
      let size = p.size;
      if (t >= 1) {
        if (p.slot.kind === 'node') {
          const f = flare[p.slot.node];
          alpha += f * 0.9;
          size += f * 0.5;
        } else {
          // a link glows where a packet runs over it
          for (const at of heads) {
            const near = Math.max(0, 1 - distance(at, { x, y }) / SIZE.sparkle);
            alpha += near * 1.2;
            size += near * 0.6;
          }
        }
      }
      stamp(x, y, size, alpha);
    }

    // the packets: a bright head with a fading tail
    for (const d of head) {
      for (let k = SIZE.trail; k >= 0; k--) {
        const at = pointAt(path, d - k * 5);
        stamp(at.x, at.y, k === 0 ? 2.6 : 1.6 - k * 0.08, k === 0 ? 1 : 0.7 * (1 - k / SIZE.trail));
      }
    }

    for (const s of sparks) {
      const age = (now - s.born) / 750;
      stamp(s.x + s.vx * (now - s.born), s.y + s.vy * (now - s.born), 1.1 * (1 - age), 1 - age);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- the clock
  let clock = 0;
  let last = 0;
  let raf = 0;
  let visible = false;

  function step(time: number): void {
    // real time, so a slow device (a few frames a second) does not play it in slow motion; a longer stall counts as
    // one second (off screen or in a hidden tab the clock stops anyway)
    const dt = last ? Math.min(1000, time - last) : 16;
    last = time;
    clock += dt;

    stages.forEach((stage, i) => {
      flare[i] = Math.max(0, flare[i] - dt / 650);
      if (!built[i] && clock >= builtAt[i]) {
        built[i] = true;
        flare[i] = 1;
        stage.classList.add('is-built');
        decodeName(stage);
      }
    });

    if (clock >= doneAt) {
      if (root.dataset.state !== 'built') {
        root.dataset.state = 'built';
        nextPacket = clock + 500;
      }
      if (clock >= nextPacket) {
        packets.push(clock);
        nextPacket = clock + TIME.packetEvery;
      }
      const end = pathStops[pathStops.length - 1] ?? 0;
      packets = packets.filter((born) => {
        const d = (clock - born) * SIZE.packetSpeed;
        const was = reached.get(born) ?? -1;
        let now = was;
        while (now + 1 < pathStops.length && d >= pathStops[now + 1]) {
          now++;
          hit(now);
          if (now === pathStops.length - 1) burst(circles[now], clock);
        }
        reached.set(born, now);
        const alive = d - SIZE.trail * 5 < end;
        if (!alive) reached.delete(born);
        return alive;
      });
      sparks = sparks.filter((s) => clock - s.born < 750);
    }

    draw(clock);
    raf = visible ? requestAnimationFrame(step) : 0;
  }

  function run(): void {
    if (raf || !visible || document.hidden) return;
    if (root.dataset.state === 'waiting') root.dataset.state = 'building';
    last = 0;
    raf = requestAnimationFrame(step);
  }
  function pause(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) run();
    else pause();
  }).observe(root);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : run()));
  new ResizeObserver(() => {
    layout();
    if (!raf) draw(clock);
  }).observe(root);
}
