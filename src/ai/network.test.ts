import { describe, expect, it } from 'vitest';

import { random } from './model';
import { ALIVE_AT, BANG_AT, LAYERS, network, particles, positionAt, SETTLED_AT, wired } from './network';

describe('network', () => {
  const net = network();

  it('has every neuron of every layer, the layers side by side from left to right', () => {
    expect(net.nodes).toHaveLength(LAYERS.reduce((a, b) => a + b, 0));
    const xs = LAYERS.map((_, l) => net.nodes.find((n) => n.layer === l)?.at.x ?? NaN);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[0]).toBeCloseTo(-1.3);
    expect(xs[xs.length - 1]).toBeCloseTo(1.3);
  });

  it('connects every neuron to every neuron of the next layer', () => {
    const expected = LAYERS.slice(1).reduce((sum, n, i) => sum + n * LAYERS[i], 0);
    expect(net.edges).toHaveLength(expected);
    for (const [a, b] of net.edges) expect(net.nodes[b].layer).toBe(net.nodes[a].layer + 1);
  });
});

describe('particles and their way', () => {
  const net = network();
  const list = particles(net, 600, 6, random(4));

  it('gives every neuron its particles and scatters the rest along the connections', () => {
    expect(list).toHaveLength(600);
    expect(list.filter((p) => p.node >= 0)).toHaveLength(net.nodes.length * 6);
    expect(list.filter((p) => p.edge >= 0)).toHaveLength(600 - net.nodes.length * 6);
  });

  it('gathers at the centre for the bang, flies apart, then settles onto its place', () => {
    for (const p of list.slice(0, 40)) {
      const start = positionAt(p, 0);
      expect(start.phase).toBe('gather');
      expect(start.at).toEqual(p.start);
      const bang = positionAt(p, BANG_AT - 1).at;
      expect(Math.hypot(bang.x, bang.y, bang.z)).toBeLessThan(0.01);
      const flying = positionAt(p, BANG_AT + 300);
      expect(flying.phase).toBe('fly');
      expect(Math.hypot(flying.at.x, flying.at.y, flying.at.z)).toBeGreaterThan(0.1);
      const end = positionAt(p, SETTLED_AT);
      expect(end).toEqual({ at: p.target, settled: 1, phase: 'still' });
    }
  });

  it('draws the connections layer by layer once the particles have settled', () => {
    expect(wired(BANG_AT, 0)).toBe(0);
    expect(wired(ALIVE_AT + 2000, LAYERS.length - 2)).toBe(1);
    expect(wired(SETTLED_AT, 0)).toBeGreaterThan(wired(SETTLED_AT, 3));
  });
});
