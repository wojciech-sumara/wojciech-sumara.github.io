import { glowSprite, reducedMotion, themeColor, withAlpha } from '../tech/glow';
import { project, rotate, type Vec3 } from '../tech/space';
import { random } from './model';
import { ALIVE_AT, BANG_AT, LAYERS, network, particles, positionAt, SETTLED_AT, TIMES, wired, type Particle } from './network';

/**
 * The big bang at the top of the AI page, on a 2D canvas: a point of light gathers particles from all around, bursts
 * with a flash and a shockwave, and the particles, flying apart, are caught and steered into a neural network in 3D
 * (src/ai/network.ts): a glow for every neuron, dust along the connections. Then the connections draw themselves layer
 * by layer and the network comes alive: it turns slowly, leans toward the cursor, and signals run through it from the
 * inputs to the outputs (a click or a tap sends a wave of them).
 *
 * Without JavaScript or a canvas the still picture in the same place stays (src/render/ai.ts). With reduced motion the
 * network is drawn once, finished and still. It runs only while it is on screen.
 * data-state: waiting → exploding → forming → alive; static with reduced motion.
 */

const CAMERA = 4.2;
const MAX_PIXELS = 900_000;
/** the warm colour of the fire before the particles cool down into the theme's colour */
const HOT = '#ffd79a';

interface Pulse {
  edge: number;
  start: number;
  length: number;
}

export function initBigBang(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-bang-canvas]');
  const context = canvas?.getContext('2d');
  if (!canvas || !context) return; // the still picture stays
  const ctx: CanvasRenderingContext2D = context;
  const sheet: HTMLCanvasElement = canvas;
  root.classList.add('is-live');
  const still = reducedMotion();

  const net = network();
  const nodeLayer = net.nodes.map((n) => n.layer);
  /** a circle through the neurons of every layer (they stand on rings facing the side) */
  const rings = LAYERS.map((_, layer) => {
    const own = net.nodes.filter((n) => n.layer === layer);
    const r = Math.hypot(own[0].at.y, own[0].at.z);
    return Array.from({ length: 40 }, (_, k) => {
      const angle = (k / 40) * Math.PI * 2;
      return { x: own[0].at.x, y: Math.cos(angle) * r, z: Math.sin(angle) * r };
    });
  });
  const outgoing = net.nodes.map((_, i) => net.edges.map((e, k) => (e[0] === i ? k : -1)).filter((k) => k >= 0));
  let list: Particle[] = [];

  let width = 0;
  let height = 0;
  let ratio = 1;
  let scale = 1;
  let cx = 0;
  let cy = 0;
  function layout(): void {
    width = sheet.offsetWidth;
    height = sheet.offsetHeight;
    ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)));
    sheet.width = Math.round(width * ratio);
    sheet.height = Math.round(height * ratio);
    // where the network stands (CSS moves it right of the title on wide screens) and how big: it fits its space
    const focus = parseFloat(getComputedStyle(root).getPropertyValue('--bang-x')) || 0.5;
    cx = width * focus;
    // the canvas reaches up under the page's header (CSS): the network stands in the middle of what is below it
    const header = Math.min(height * 0.4, document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0);
    cy = header + (height - header) * 0.5;
    const room = Math.min(width * (focus > 0.5 ? 2 * (1 - focus) : 1), width);
    scale = Math.min((room * 0.86) / 3, ((height - header) * 0.8) / 1.5);
    const count = width < 640 ? 480 : 760;
    if (list.length !== count) list = particles(net, count, 5, random(11));
  }

  let color = themeColor(root);
  let sprite = glowSprite(color);
  const hot = glowSprite(HOT);
  let frames = 0;
  const stamp = (img: HTMLCanvasElement, x: number, y: number, s: number, alpha: number) => {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    const d = s * 9;
    ctx.drawImage(img, x - d / 2, y - d / 2, d, d);
  };

  // the turn of the network: slowly round its long axis (the rings spin), swaying side to side, leaning to the cursor
  let lean = { x: 0, y: 0 };
  let leanTo = { x: 0, y: 0 };
  const angles = (t: number): [number, number, number] => [0.35 + t * 0.00012 + lean.y * 0.5, 0.3 + 0.32 * Math.sin(t * 0.00013) + lean.x * 0.5, -0.08];
  const view = (p: Vec3, a: [number, number, number]) => {
    const q = project(rotate(p, a[0], a[1], a[2]), CAMERA);
    return { x: cx + q.x * scale, y: cy + q.y * scale, z: q.z, s: q.scale };
  };

  // signals running through the network, and when each neuron last received one
  let pulses: Pulse[] = [];
  const hits = new Float64Array(net.nodes.length).fill(-1e9);
  let nextWave = 0;
  function wave(t: number, sources: number[], branch: number): void {
    const send = (node: number, at: number) => {
      const edges = outgoing[node];
      if (!edges.length || pulses.length > 220) return;
      for (let b = 0; b < branch; b++) {
        const edge = edges[Math.floor(Math.random() * edges.length)];
        const length = 420 + Math.random() * 260;
        pulses.push({ edge, start: at, length });
        send(net.edges[edge][1], at + length);
      }
    };
    sources.forEach((s, i) => send(s, t + i * 90));
  }
  const inputs = net.nodes.map((n, i) => (n.layer === 0 ? i : -1)).filter((i) => i >= 0);

  function draw(t: number): void {
    if (++frames % 90 === 0) {
      const next = themeColor(root);
      if (next !== color) sprite = glowSprite((color = next));
    }
    lean = { x: lean.x + (leanTo.x - lean.x) * 0.04, y: lean.y + (leanTo.y - lean.y) * 0.04 };
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const a = angles(t);
    const since = t - BANG_AT;

    // the singularity: a point of light growing as it gathers, then the flash and the shockwave
    if (t < BANG_AT + TIMES.flash) {
      ctx.globalCompositeOperation = 'lighter';
      const grow = Math.min(1, t / BANG_AT);
      if (since < 0) {
        const throb = 1 + 0.12 * Math.sin(t / 60);
        stamp(hot, cx, cy, (1.2 + grow * grow * 5) * throb, 0.5 + 0.5 * grow);
        stamp(sprite, cx, cy, (2 + grow * 9) * throb, 0.25 * grow);
      } else {
        const f = 1 - since / TIMES.flash;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * (0.35 + 0.5 * (1 - f)));
        glow.addColorStop(0, `rgba(255, 248, 235, ${(0.9 * f * f).toFixed(3)})`);
        glow.addColorStop(0.25, withAlpha(color, 0.45 * f * f));
        glow.addColorStop(1, withAlpha(color, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }
    }
    if (since >= 0 && since < 1300) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      for (const [delayMs, reach, line] of [
        [0, 0.9, 3],
        [160, 0.62, 1.5],
      ]) {
        const u = (since - delayMs) / 1100;
        if (u <= 0 || u >= 1) continue;
        const r = Math.max(width, height) * reach * (1 - Math.pow(1 - u, 3));
        ctx.lineWidth = line * (1 - u) + 0.5;
        ctx.strokeStyle = withAlpha(color, 0.75 * (1 - u));
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // the connections, drawn layer by layer once the particles have settled (one path per layer: cheaper)
    const projected = net.nodes.map((n) => view(n.at, a));
    if (t > SETTLED_AT - TIMES.wire) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
      ctx.strokeStyle = withAlpha(color, 0.11);
      for (let layer = 0; layer < LAYERS.length - 1; layer++) {
        const w = wired(t, layer);
        if (w <= 0) continue;
        ctx.beginPath();
        for (const [from, to] of net.edges) {
          if (nodeLayer[from] !== layer) continue;
          const p = projected[from];
          const q = projected[to];
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + (q.x - p.x) * w, p.y + (q.y - p.y) * w);
        }
        ctx.stroke();
      }
    }

    // the particles: gathering, flying apart with a trail, steered onto their places, cooling from fire to light
    ctx.globalCompositeOperation = 'lighter';
    const spin = since < 0 ? (1 - t / BANG_AT) * 2.4 : 0;
    const alive = t >= SETTLED_AT;
    // the trails of the flying particles, all in one path
    if (since >= 0 && t < SETTLED_AT) {
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = HOT;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const p of list) {
        const now = positionAt(p, t);
        if (now.phase === 'still' || (now.phase === 'settle' && now.settled >= 0.85)) continue;
        const here = view(now.at, a);
        const before = view(positionAt(p, t - 60).at, a);
        ctx.moveTo(before.x, before.y);
        ctx.lineTo(here.x, here.y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const { at, settled, phase } = positionAt(p, t);
      const here = view(spin ? rotate(at, 0, 0, spin) : at, phase === 'gather' ? [0, 0, 0] : a);
      const depth = 0.6 + 0.4 * Math.max(-1, Math.min(1, here.z));
      if (phase === 'gather') {
        stamp(hot, here.x, here.y, 0.5 * here.s, 0.2 + 0.6 * (t / BANG_AT));
        continue;
      }
      const node = p.node >= 0;
      // flying: all equally bright embers; settling: they cool into the network's light and find their own size
      const cool = phase === 'fly' ? 0 : settled;
      const shimmer = alive ? 0.85 + 0.15 * Math.sin(t / 500 + i) : 1;
      const size = (0.7 + ((node ? 0.62 : 0.42) - 0.7) * cool) * here.s;
      const bright = (0.95 + ((node ? 0.75 : 0.34) - 0.95) * cool) * depth * shimmer;
      if (cool < 1) stamp(hot, here.x, here.y, size, bright * (1 - cool));
      if (cool > 0) stamp(sprite, here.x, here.y, size, bright * cool);
    }

    // the neurons: a glow each once the network has formed, brighter when a signal arrives; a faint ring round every
    // layer shows its shape in 3D
    const formed = Math.min(1, Math.max(0, (t - (SETTLED_AT - 900)) / 900));
    if (formed > 0) {
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
      ctx.strokeStyle = withAlpha(color, 0.1 * formed);
      ctx.beginPath();
      rings.forEach((ring) => {
        ring.forEach((point, k) => {
          const q = view(point, a);
          if (k) ctx.lineTo(q.x, q.y);
          else ctx.moveTo(q.x, q.y);
        });
        ctx.closePath();
      });
      ctx.stroke();
      projected.forEach((p, i) => {
        const hit = Math.max(0, 1 - (t - hits[i]) / 600);
        const depth = 0.65 + 0.35 * p.z;
        stamp(sprite, p.x, p.y, (1.5 + 1.4 * hit) * p.s, (0.35 + 0.6 * hit) * depth * formed);
        if (hit > 0) stamp(hot, p.x, p.y, 0.9 * p.s, hit * 0.8);
      });
    }

    // the signals: a spark running along a connection, lighting the neuron it reaches
    if (pulses.length) {
      pulses = pulses.filter((pulse) => {
        const u = (t - pulse.start) / pulse.length;
        if (u < 0) return true;
        const [from, to] = net.edges[pulse.edge];
        if (u >= 1) {
          hits[to] = t;
          return false;
        }
        const p = projected[from];
        const q = projected[to];
        const x = p.x + (q.x - p.x) * u;
        const y = p.y + (q.y - p.y) * u;
        stamp(hot, x, y, 0.8, 0.9);
        stamp(sprite, x, y, 1.6, 0.5);
        return true;
      });
    }
    if (alive && t >= nextWave) {
      wave(t, [inputs[Math.floor(Math.random() * inputs.length)]], 2);
      nextWave = t + 900 + Math.random() * 900;
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** the show's own time (ms): it stops while the canvas is off screen */
  let clock = 0;
  layout();
  new ResizeObserver(() => {
    layout();
    draw(still ? ALIVE_AT + 1500 : clock);
  }).observe(root);

  if (still) {
    root.dataset.state = 'static';
    draw(ALIVE_AT + 1500);
    return;
  }

  // ---------------------------------------------------------------- the clock (stops off screen)
  root.dataset.state = 'waiting';
  const replay = root.querySelector<HTMLButtonElement>('[data-bang-replay]');
  let last = 0;
  let raf = 0;
  let visible = false;

  const stateAt = (t: number) => (t < BANG_AT + TIMES.fly * 0.55 ? 'exploding' : t < ALIVE_AT ? 'forming' : 'alive');
  function step(time: number): void {
    // a slow frame moves the show on by at most a quarter of a second: after a hitch it carries on where it was, and
    // on a very slow device it still gets to the end
    const dt = last ? Math.min(250, time - last) : 16;
    last = time;
    clock += dt;
    const state = stateAt(clock);
    if (root.dataset.state !== state) {
      root.dataset.state = state;
      if (replay) replay.hidden = state !== 'alive';
    }
    draw(clock);
    raf = visible ? requestAnimationFrame(step) : 0;
  }
  function run(): void {
    if (raf || !visible || document.hidden) return;
    last = 0;
    raf = requestAnimationFrame(step);
  }
  function pause(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  replay?.addEventListener('click', () => {
    clock = 0;
    pulses = [];
    hits.fill(-1e9);
    nextWave = 0;
    replay.hidden = true;
    root.dataset.state = 'exploding';
  });
  // a click or a tap on the network sends a wave of signals from every input
  root.addEventListener('pointerdown', (event) => {
    if ((event.target as Element).closest('button') || clock < SETTLED_AT) return;
    wave(clock, inputs, 2);
  });
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      leanTo = { x: (event.clientX / window.innerWidth - 0.5) * 2, y: (event.clientY / window.innerHeight - 0.5) * 2 };
    },
    { passive: true },
  );

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) run();
    else pause();
  }).observe(root);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : run()));
}
