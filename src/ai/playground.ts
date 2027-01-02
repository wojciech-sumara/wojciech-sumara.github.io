/**
 * The small network you can try on the AI page: three inputs (how strongly each is true, 0 to 1), four hidden neurons
 * and two answers. Does a failing test point at a real bug or at a flaky test? Its weights are set by hand, so each
 * hidden neuron stands for an idea a real network might find by itself. No DOM here; unit tested in
 * playground.test.ts.
 */

/** Inputs: fails on every run, the code changed recently, fails only under load. */
export type Inputs = [number, number, number];

/** What each hidden neuron stands for: a steady failure, a fresh change, timing, chance. */
export const W1: number[][] = [
  [5, 0, -1],
  [0, 5, 0],
  [-2, 0, 5],
  [-4, -1.5, 2.5],
];
export const B1 = [-2.5, -2.5, -2, 0.5];

/** The answers: a real bug, a flaky test. */
export const W2: number[][] = [
  [1.8, 1.32, -0.96, -1.08],
  [-1.32, -0.36, 1.44, 1.32],
];
export const B2 = [-0.24, 0.12];

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export interface Pass {
  inputs: Inputs;
  /** the hidden neurons' activity (0 to 1) */
  hidden: number[];
  /** the answers' probabilities (they add up to 1) */
  out: number[];
  /** how much each connection adds to the neuron it leads to: weight × the activity it carries */
  flow1: number[][];
  flow2: number[][];
}

/** The signal through the network for these inputs. */
export function run(inputs: Inputs): Pass {
  const x = inputs.map((v) => Math.min(1, Math.max(0, v))) as Inputs;
  const hidden = W1.map((w, j) => sigmoid(w.reduce((s, wi, i) => s + wi * x[i], B1[j])));
  const logits = W2.map((w, k) => w.reduce((s, wj, j) => s + wj * hidden[j], B2[k]));
  const max = Math.max(...logits);
  const exp = logits.map((l) => Math.exp(l - max));
  const sum = exp.reduce((a, b) => a + b, 0);
  return {
    inputs: x,
    hidden,
    out: exp.map((e) => e / sum),
    flow1: W1.map((w) => w.map((wi, i) => wi * x[i])),
    flow2: W2.map((w) => w.map((wj, j) => wj * hidden[j])),
  };
}

/** The index of the likelier answer. */
export const verdict = (pass: Pass): number => (pass.out[0] >= pass.out[1] ? 0 : 1);
