/**
 * Geometry of the pipeline diagram on the "Under the hood" page (src/tech/pipeline.ts): where its particles settle.
 * Pure functions, unit tested in geometry.test.ts.
 */

export interface Point {
  x: number;
  y: number;
}

/** A node of the diagram: its centre and radius (CSS pixels). */
export interface Circle extends Point {
  r: number;
}

/** The point at an angle on a circle (radians; 0 = top, clockwise on screen). */
export const onCircle = (c: Circle, angle: number, r = c.r): Point => ({
  x: c.x + Math.sin(angle) * r,
  y: c.y - Math.cos(angle) * r,
});

/** n points evenly around a circle, the first at the top, clockwise. */
export function ringPoints(c: Circle, n: number): Point[] {
  return Array.from({ length: Math.max(0, n) }, (_, i) => onCircle(c, (i / n) * Math.PI * 2));
}

/** The point a share (0..1) of the way from a to b. */
export const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * The visible part of the link between two nodes: from the edge of one to the edge of the other, `gap` away from
 * both. When the nodes are too close for a link, the middle point between them twice (a link of no length).
 */
export function connector(from: Circle, to: Circle, gap: number): [Point, Point] {
  const d = distance(from, to);
  if (d === 0) return [{ x: from.x, y: from.y }, { x: from.x, y: from.y }];
  const start = from.r + gap;
  const end = d - to.r - gap;
  if (end <= start) {
    const mid = lerp(from, to, (from.r + (d - to.r)) / 2 / d);
    return [mid, { ...mid }];
  }
  return [lerp(from, to, start / d), lerp(from, to, end / d)];
}

/** How many particles a link of this length gets: one every `spacing` pixels, both ends included, within limits. */
export const particlesFor = (length: number, spacing: number, min = 3, max = 28): number =>
  Math.min(max, Math.max(min, Math.round(length / spacing) + 1));

/** The total length of a path through these points. */
export function pathLength(path: Point[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += distance(path[i - 1], path[i]);
  return total;
}

/** The distances along a path at which it reaches each of its points (0 for the first). */
export function stops(path: Point[]): number[] {
  const out = [0];
  for (let i = 1; i < path.length; i++) out.push(out[i - 1] + distance(path[i - 1], path[i]));
  return out;
}

/** The point at a distance along a path (its first point before the start, its last one past the end). */
export function pointAt(path: Point[], at: number): Point {
  if (!path.length) return { x: 0, y: 0 };
  if (at <= 0) return { ...path[0] };
  let walked = 0;
  for (let i = 1; i < path.length; i++) {
    const step = distance(path[i - 1], path[i]);
    if (walked + step >= at) return step === 0 ? { ...path[i] } : lerp(path[i - 1], path[i], (at - walked) / step);
    walked += step;
  }
  return { ...path[path.length - 1] };
}

/** A point on the curve from a to b that bends toward c (quadratic Bézier), at t = 0..1. */
export function curve(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** The bend of a particle's flight: off the middle of a → b, sideways by `swirl` times the distance (-0.5..0.5). */
export function bend(a: Point, b: Point, swirl: number): Point {
  const mid = lerp(a, b, 0.5);
  return { x: mid.x - (b.y - a.y) * swirl, y: mid.y + (b.x - a.x) * swirl };
}

/** Starts fast, lands softly. */
export const easeOut = (t: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
