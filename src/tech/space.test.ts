import { describe, expect, it } from 'vitest';
import { beat, project, ringOf, rotate, sphereOf, type Vec3 } from './space';

const length = (p: Vec3) => Math.hypot(p.x, p.y, p.z);
const close = (a: Vec3, b: Vec3) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
  expect(a.z).toBeCloseTo(b.z, 6);
};

describe('rotate', () => {
  it('turns around each axis a quarter at a time', () => {
    close(rotate({ x: 0, y: 1, z: 0 }, Math.PI / 2, 0, 0), { x: 0, y: 0, z: 1 });
    close(rotate({ x: 1, y: 0, z: 0 }, 0, Math.PI / 2, 0), { x: 0, y: 0, z: -1 });
    close(rotate({ x: 1, y: 0, z: 0 }, 0, 0, Math.PI / 2), { x: 0, y: 1, z: 0 });
  });

  it('keeps the distance from the centre, whatever the angles', () => {
    const p = { x: 0.3, y: -0.8, z: 0.5 };
    expect(length(rotate(p, 1.1, -2.3, 0.7))).toBeCloseTo(length(p), 9);
  });

  it('a full turn brings a point back', () => {
    const p = { x: 0.2, y: 0.4, z: -0.6 };
    close(rotate(p, Math.PI * 2, Math.PI * 2, Math.PI * 2), p);
  });
});

describe('project', () => {
  it('leaves the plane through the centre as it is', () => {
    expect(project({ x: 0.5, y: -0.2, z: 0 }, 4)).toEqual({ x: 0.5, y: -0.2, z: 0, scale: 1 });
  });

  it('shows nearer points bigger and farther ones smaller', () => {
    const near = project({ x: 0.5, y: 0, z: 1 }, 4);
    const far = project({ x: 0.5, y: 0, z: -1 }, 4);
    expect(near.scale).toBeGreaterThan(1);
    expect(far.scale).toBeLessThan(1);
    expect(near.x).toBeGreaterThan(far.x);
  });
});

describe('ringOf and sphereOf', () => {
  it('puts a ring flat, facing the viewer, at its radius', () => {
    const ring = ringOf(0.8, 24);
    expect(ring).toHaveLength(24);
    for (const p of ring) {
      expect(p.z).toBe(0);
      expect(length(p)).toBeCloseTo(0.8, 9);
    }
    close(ring[0], { x: 0.8, y: 0, z: 0 });
  });

  it('spreads the sphere over its whole surface, top to bottom', () => {
    const sphere = sphereOf(0.34, 160);
    expect(sphere).toHaveLength(160);
    for (const p of sphere) expect(length(p)).toBeCloseTo(0.34, 9);
    expect(sphere[0].y).toBeCloseTo(0.34, 9);
    expect(sphere[159].y).toBeCloseTo(-0.34, 9);
  });

  it('gives no points for none', () => {
    expect(ringOf(1, 0)).toEqual([]);
    expect(sphereOf(1, 0)).toEqual([]);
  });
});

describe('beat', () => {
  it('beats once every five seconds, at its brightest 0.3 s in', () => {
    expect(beat(300)).toBeCloseTo(1, 9);
    expect(beat(5300)).toBeCloseTo(1, 9);
    expect(beat(0)).toBe(0);
    expect(beat(150)).toBeGreaterThan(0.5);
  });

  it('fades by one second and stays dark until the next beat', () => {
    expect(beat(650)).toBeGreaterThan(0);
    expect(beat(650)).toBeLessThan(1);
    expect(beat(1000)).toBe(0);
    expect(beat(3000)).toBe(0);
    expect(beat(4999)).toBe(0);
  });
});
