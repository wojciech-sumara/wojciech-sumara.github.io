import { describe, expect, it } from 'vitest';
import { bend, connector, curve, distance, easeOut, onCircle, particlesFor, pathLength, pointAt, ringPoints, stops } from './geometry';

const close = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe('ringPoints', () => {
  it('puts the points evenly on the circle, the first at the top, going clockwise', () => {
    const points = ringPoints({ x: 100, y: 50, r: 10 }, 4);
    expect(points).toHaveLength(4);
    close(points[0], { x: 100, y: 40 });
    close(points[1], { x: 110, y: 50 });
    close(points[2], { x: 100, y: 60 });
    close(points[3], { x: 90, y: 50 });
  });

  it('keeps every point at the radius from the centre', () => {
    const c = { x: -3, y: 7, r: 25 };
    for (const p of ringPoints(c, 37)) expect(distance(c, p)).toBeCloseTo(25, 6);
  });

  it('gives no points for no particles', () => {
    expect(ringPoints({ x: 0, y: 0, r: 5 }, 0)).toEqual([]);
  });

  it('can place a point on another radius', () => {
    close(onCircle({ x: 0, y: 0, r: 5 }, Math.PI / 2, 8), { x: 8, y: 0 });
  });
});

describe('connector', () => {
  it('runs from the edge of one node to the edge of the next, a gap away from both', () => {
    const [a, b] = connector({ x: 0, y: 0, r: 10 }, { x: 100, y: 0, r: 20 }, 5);
    close(a, { x: 15, y: 0 });
    close(b, { x: 75, y: 0 });
  });

  it('works in any direction (the diagram is vertical on phones)', () => {
    const [a, b] = connector({ x: 0, y: 0, r: 10 }, { x: 0, y: -60, r: 10 }, 0);
    close(a, { x: 0, y: -10 });
    close(b, { x: 0, y: -50 });
  });

  it('has no length when the nodes nearly touch', () => {
    const [a, b] = connector({ x: 0, y: 0, r: 10 }, { x: 24, y: 0, r: 10 }, 4);
    close(a, b);
    close(a, { x: 12, y: 0 });
  });

  it('has no length for nodes in the same place', () => {
    const [a, b] = connector({ x: 5, y: 5, r: 10 }, { x: 5, y: 5, r: 10 }, 4);
    close(a, { x: 5, y: 5 });
    close(b, { x: 5, y: 5 });
  });
});

describe('particlesFor', () => {
  it('gives a link one particle every spacing, both ends included', () => {
    expect(particlesFor(60, 6)).toBe(11);
  });

  it('keeps within the limits', () => {
    expect(particlesFor(0, 6)).toBe(3);
    expect(particlesFor(5000, 6)).toBe(28);
  });
});

describe('a path', () => {
  const path = [
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 40 },
  ];

  it('knows its length and where it reaches each point', () => {
    expect(pathLength(path)).toBe(70);
    expect(stops(path)).toEqual([0, 30, 70]);
  });

  it('finds the point at a distance along it', () => {
    close(pointAt(path, 15), { x: 15, y: 0 });
    close(pointAt(path, 30), { x: 30, y: 0 });
    close(pointAt(path, 50), { x: 30, y: 20 });
  });

  it('stops at its ends', () => {
    close(pointAt(path, -10), { x: 0, y: 0 });
    close(pointAt(path, 1000), { x: 30, y: 40 });
    close(pointAt([], 5), { x: 0, y: 0 });
  });
});

describe('a flight', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 100, y: 0 };

  it('starts and ends where it should', () => {
    const c = bend(a, b, 0.3);
    close(curve(a, c, b, 0), a);
    close(curve(a, c, b, 1), b);
  });

  it('bends sideways by the swirl, and flies straight without one', () => {
    close(bend(a, b, 0.25), { x: 50, y: 25 });
    close(curve(a, bend(a, b, 0), b, 0.5), { x: 50, y: 0 });
  });

  it('eases out and stays within 0..1', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(2)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});
