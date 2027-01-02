import { describe, expect, it } from 'vitest';

import { run, verdict, W1, W2, type Inputs } from './playground';

describe('the network to try', () => {
  it.each<[string, Inputs, number]>([
    ['fails every time right after a change: a real bug', [1, 1, 0], 0],
    ['fails every time, nothing changed: still a real bug', [1, 0, 0], 0],
    ['fails only under load: a flaky test', [0, 0, 1], 1],
    ['fails now and then, nothing changed: a flaky test', [0.2, 0, 0.3], 1],
  ])('%s', (_, inputs, answer) => {
    const pass = run(inputs);
    expect(verdict(pass)).toBe(answer);
    expect(pass.out[answer]).toBeGreaterThan(0.75);
  });

  it('gives answers that add up to 1 and hidden activity between 0 and 1', () => {
    for (const inputs of [[0, 0, 0], [0.5, 0.5, 0.5], [1, 1, 1]] as Inputs[]) {
      const pass = run(inputs);
      expect(pass.out[0] + pass.out[1]).toBeCloseTo(1, 10);
      expect(pass.hidden.every((h) => h > 0 && h < 1)).toBe(true);
    }
  });

  it('keeps inputs between 0 and 1', () => {
    expect(run([2, -1, 0.5]).inputs).toEqual([1, 0, 0.5]);
  });

  it('tells how much every connection adds: weight times the activity it carries', () => {
    const pass = run([1, 0, 0.5]);
    expect(pass.flow1[0]).toEqual([W1[0][0] * 1, W1[0][1] * 0, W1[0][2] * 0.5]);
    expect(pass.flow2[1][2]).toBeCloseTo(W2[1][2] * pass.hidden[2], 12);
  });
});
