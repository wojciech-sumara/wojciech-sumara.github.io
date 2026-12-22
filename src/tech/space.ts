/**
 * A little 3D for the miniature core of the "Under the hood" page (src/tech/miniCore.ts), drawn on a 2D canvas
 * without a 3D library. x to the right, y down (as on the screen), z toward the viewer. Unit tested in space.test.ts.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A point turned around the X axis, then the Y axis, then the Z axis (radians). */
export function rotate(p: Vec3, ax: number, ay: number, az: number): Vec3 {
  let { x, y, z } = p;
  let c = Math.cos(ax);
  let s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ay);
  s = Math.sin(ay);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(az);
  s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  return { x, y, z };
}

/** Where a point is seen from a camera `distance` in front of the centre: nearer points are farther out and bigger. */
export function project(p: Vec3, distance: number): { x: number; y: number; z: number; scale: number } {
  const scale = distance / Math.max(0.001, distance - p.z);
  return { x: p.x * scale, y: p.y * scale, z: p.z, scale };
}

/** n points evenly around a circle facing the viewer (the XY plane), the first at the angle `phase`. */
export function ringOf(radius: number, n: number, phase = 0): Vec3[] {
  return Array.from({ length: Math.max(0, n) }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * radius, y: Math.sin(a) * radius, z: 0 };
  });
}

/** n points spread evenly over a sphere (a Fibonacci lattice), from its top to its bottom. */
export function sphereOf(radius: number, n: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: Math.max(0, n) }, (_, i) => {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * golden;
    return { x: Math.cos(a) * r * radius, y: y * radius, z: Math.sin(a) * r * radius };
  });
}

/** The heartbeat, as the real core beats: 0 most of the time, up to 1 at 0.3 s of each period, gone by 1 s. */
export function beat(t: number, period = 5000): number {
  const u = ((t % period) + period) % period;
  if (u < 300) return Math.sin(((u / 300) * Math.PI) / 2);
  if (u < 1000) return Math.pow(1 - (u - 300) / 700, 2);
  return 0;
}
