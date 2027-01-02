import type { Vec3 } from '../tech/space';

/**
 * The geometry and the timing of the big bang at the top of the AI page (src/ai/bigBang.ts): where the neural network
 * stands once the particles of the explosion have settled, and where each particle is at any moment. No DOM here;
 * unit tested in network.test.ts. x to the right, y down, z toward the viewer (as in src/tech/space.ts).
 */

/** Neurons per layer, from the inputs on the left to the outputs on the right. */
export const LAYERS = [4, 7, 9, 7, 4];

export interface NetNode {
  layer: number;
  at: Vec3;
}

export interface Net {
  nodes: NetNode[];
  /** pairs of node indices, every neuron to every neuron of the next layer */
  edges: Array<[number, number]>;
}

/** The layers side by side along x, each a ring of neurons facing the side (in the YZ plane), so it turns in 3D. */
export function network(layers: number[] = LAYERS, width = 2.6, radius = 0.56): Net {
  const nodes: NetNode[] = [];
  const first: number[] = [];
  layers.forEach((count, layer) => {
    first.push(nodes.length);
    const x = layers.length === 1 ? 0 : -width / 2 + (width * layer) / (layers.length - 1);
    // bigger layers on bigger rings; a small turn per layer, so the rings do not line up
    const r = radius * (0.45 + 0.55 * Math.sqrt(count / Math.max(...layers)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + layer * 0.5;
      nodes.push({ layer, at: { x, y: Math.cos(a) * r, z: Math.sin(a) * r } });
    }
  });
  const edges: Array<[number, number]> = [];
  for (let l = 0; l < layers.length - 1; l++)
    for (let i = 0; i < layers[l]; i++) for (let j = 0; j < layers[l + 1]; j++) edges.push([first[l] + i, first[l + 1] + j]);
  return { nodes, edges };
}

/** The moments of the show (ms): gathering, the flash, flying apart, settling into the network, the connections. */
export const TIMES = { gather: 1100, flash: 1100, fly: 1300, settle: 1900, wire: 1400 };
export const BANG_AT = TIMES.gather;
export const SETTLED_AT = TIMES.gather + TIMES.fly + TIMES.settle;
export const ALIVE_AT = SETTLED_AT + TIMES.wire * 0.6;

export interface Particle {
  /** where it settles: a neuron (node ≥ 0) or a point on a connection (edge ≥ 0, at t along it) */
  target: Vec3;
  node: number;
  edge: number;
  /** where it starts before gathering, its direction and speed when it flies apart, its own delay in settling */
  start: Vec3;
  dir: Vec3;
  speed: number;
  delay: number;
}

/** smooth at both ends, but already on its way early (smoothstep) */
const easeInOut = (u: number) => u * u * (3 - 2 * u);
const clamp = (u: number) => Math.min(1, Math.max(0, u));

/** The particles: `perNode` for every neuron, the rest scattered along the connections (the synapse dust). */
export function particles(net: Net, total: number, perNode: number, rnd: () => number): Particle[] {
  const unit = (): Vec3 => {
    // a random direction, evenly over a sphere
    const z = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, z };
  };
  const out: Particle[] = [];
  const make = (target: Vec3, node: number, edge: number): Particle => {
    const s = unit();
    const far = 1.6 + rnd() * 1.4;
    return {
      target,
      node,
      edge,
      start: { x: s.x * far, y: s.y * far, z: s.z * far },
      dir: unit(),
      speed: 0.5 + rnd() * 1.1,
      delay: rnd() * 0.35,
    };
  };
  net.nodes.forEach((n, i) => {
    for (let k = 0; k < perNode; k++) {
      const j = k === 0 ? { x: 0, y: 0, z: 0 } : unit();
      const spread = k === 0 ? 0 : 0.035 * rnd();
      out.push(make({ x: n.at.x + j.x * spread, y: n.at.y + j.y * spread, z: n.at.z + j.z * spread }, i, -1));
    }
  });
  while (out.length < total && net.edges.length) {
    const e = Math.floor(rnd() * net.edges.length);
    const [a, b] = net.edges[e];
    const t = 0.08 + rnd() * 0.84;
    const p = net.nodes[a].at;
    const q = net.nodes[b].at;
    out.push(make({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t }, -1, e));
  }
  return out;
}

/**
 * Where a particle is `time` ms after the start: drawn in from afar toward the centre, then thrown out by the
 * explosion (slowing down), then steered onto its place in the network. Also how far it has settled (0 to 1).
 */
export function positionAt(p: Particle, time: number): { at: Vec3; settled: number; phase: 'gather' | 'fly' | 'settle' | 'still' } {
  if (time < BANG_AT) {
    // gathering: faster and faster toward the singularity
    const u = Math.pow(clamp(time / BANG_AT), 2.2);
    const k = 1 - u;
    return { at: { x: p.start.x * k, y: p.start.y * k, z: p.start.z * k }, settled: 0, phase: 'gather' };
  }
  const since = time - BANG_AT;
  // flying apart: fast at first, slowed down by drag; the distance it would reach
  const reach = (s: number) => p.speed * (1 - Math.exp(-s / 420));
  const flying = (s: number): Vec3 => {
    const d = reach(s);
    return { x: p.dir.x * d, y: p.dir.y * d, z: p.dir.z * d };
  };
  const settleFrom = TIMES.fly * (0.45 + p.delay);
  if (since < settleFrom) return { at: flying(since), settled: 0, phase: 'fly' };
  const from = flying(settleFrom);
  const length = SETTLED_AT - BANG_AT - settleFrom;
  const u = easeInOut(clamp((since - settleFrom) / length));
  if (u >= 1) return { at: p.target, settled: 1, phase: 'still' };
  // steered along a curve: the way it was flying bends toward its place
  const drift = flying(settleFrom + 240);
  const bend = (a: number, b: number, c: number) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;
  return {
    at: { x: bend(from.x, drift.x, p.target.x), y: bend(from.y, drift.y, p.target.y), z: bend(from.z, drift.z, p.target.z) },
    settled: u,
    phase: 'settle',
  };
}

/** How far the connections have drawn themselves (0 to 1), layer by layer from the inputs. */
export function wired(time: number, layer: number, layers = LAYERS.length): number {
  const span = TIMES.wire / Math.max(1, layers - 1);
  return clamp((time - (SETTLED_AT - TIMES.wire * 0.4) - layer * span * 0.7) / span);
}
