/**
 * The mini language model of the AI page: a real neural network, tiny on purpose, that learns in the browser from the
 * text of the page which word tends to follow the three before it (a word-level MLP language model, after Bengio et
 * al., 2003). Its layers: the last three words as embeddings, one hidden layer (tanh) and a probability for every word
 * of its vocabulary (softmax). It learns with backpropagation and Adam. No DOM here: it runs in a worker
 * (trainer.worker.ts), on the main thread when workers are unavailable, and in the unit tests (model.test.ts).
 */

/** The start of a sentence (it pads the context) and a word the model does not know. */
export const START = '<s>';
export const UNKNOWN = '<unk>';

export interface ModelShape {
  /** words of context, the size of a word's embedding, neurons in the hidden layer */
  context: number;
  embed: number;
  hidden: number;
}

export const SHAPE: ModelShape = { context: 3, embed: 12, hidden: 40 };

/** Words, numbers and punctuation marks, lowercased ("Agent-based, AI!" → agent-based , ai !). */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*|[.,!?;:]/gu) ?? []).map((w) => w.replace('’', "'"));
}

/** The text cut into sentences, each ending with its full stop, question or exclamation mark. */
export function sentences(text: string): string[][] {
  const out: string[][] = [];
  let current: string[] = [];
  for (const token of tokenize(text)) {
    current.push(token);
    if (token === '.' || token === '!' || token === '?') {
      out.push(current);
      current = [];
    }
  }
  if (current.length) out.push(current);
  return out;
}

export interface Vocabulary {
  words: string[];
  index: Map<string, number>;
}

/**
 * The words the model knows: those seen at least `minCount` times, the most frequent first, at most `max` of them;
 * <s> is 0 and <unk> is 1.
 */
export function buildVocabulary(corpus: string[][], minCount = 2, max = 520): Vocabulary {
  const counts = new Map<string, number>();
  for (const s of corpus) for (const w of s) counts.set(w, (counts.get(w) ?? 0) + 1);
  const kept = [...counts]
    .filter(([, n]) => n >= minCount)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, max - 2)
    .map(([w]) => w);
  const words = [START, UNKNOWN, ...kept];
  return { words, index: new Map(words.map((w, i) => [w, i])) };
}

export const idOf = (vocab: Vocabulary, word: string): number => vocab.index.get(word) ?? 1;

/**
 * Every (three words before → next word) pair of the corpus, as word ids; each sentence starts after three <s>. A
 * word the model does not know may stand among the three, but it is never the one to guess (the model would only
 * learn to say "some word I do not know").
 */
export function examples(corpus: string[][], vocab: Vocabulary, context = SHAPE.context): { x: Int32Array; y: Int32Array } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const s of corpus) {
    const ids = [...Array<number>(context).fill(0), ...s.map((w) => idOf(vocab, w))];
    for (let i = context; i < ids.length; i++) {
      if (ids[i] === 1) continue;
      xs.push(...ids.slice(i - context, i));
      ys.push(ids[i]);
    }
  }
  return { x: Int32Array.from(xs), y: Int32Array.from(ys) };
}

/** How many numbers the model learns for a vocabulary of `words` words. */
export function parameterCount(words: number, shape: ModelShape = SHAPE): number {
  const { context, embed, hidden } = shape;
  return words * embed + context * embed * hidden + hidden + hidden * words + words;
}

/** A seeded random number generator (mulberry32), so a training run can be repeated exactly. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The numbers the model learns. */
export interface Weights {
  /** embeddings: words × embed */
  emb: Float32Array;
  /** hidden layer: (context·embed) × hidden, and its biases */
  w1: Float32Array;
  b1: Float32Array;
  /** output layer: hidden × words, and its biases */
  w2: Float32Array;
  b2: Float32Array;
}

export interface Model {
  vocab: Vocabulary;
  shape: ModelShape;
  weights: Weights;
}

/** Small random starting weights. */
export function initWeights(words: number, shape: ModelShape, rnd: () => number): Weights {
  const { context, embed, hidden } = shape;
  const fill = (n: number, scale: number) => Float32Array.from({ length: n }, () => (rnd() * 2 - 1) * scale);
  return {
    emb: fill(words * embed, 0.5),
    w1: fill(context * embed * hidden, 1 / Math.sqrt(context * embed)),
    b1: new Float32Array(hidden),
    w2: fill(hidden * words, 1 / Math.sqrt(hidden)),
    b2: new Float32Array(words),
  };
}

/**
 * The forward pass for one context: the hidden layer's activity and the probability of every word next.
 * `into`, when given, receives the input (the context's embeddings side by side) for the backward pass.
 */
export function forward(model: Model, context: ArrayLike<number>, into?: { input: Float32Array; h: Float32Array; p: Float32Array }) {
  const { embed, hidden } = model.shape;
  const words = model.vocab.words.length;
  const { emb, w1, b1, w2, b2 } = model.weights;
  const n = context.length * embed;
  const input = into?.input ?? new Float32Array(n);
  for (let c = 0; c < context.length; c++) input.set(emb.subarray(context[c] * embed, context[c] * embed + embed), c * embed);
  const h = into?.h ?? new Float32Array(hidden);
  for (let j = 0; j < hidden; j++) h[j] = b1[j];
  for (let i = 0; i < n; i++) {
    const v = input[i];
    const row = i * hidden;
    for (let j = 0; j < hidden; j++) h[j] += v * w1[row + j];
  }
  for (let j = 0; j < hidden; j++) h[j] = Math.tanh(h[j]);
  const p = into?.p ?? new Float32Array(words);
  for (let k = 0; k < words; k++) p[k] = b2[k];
  for (let j = 0; j < hidden; j++) {
    const v = h[j];
    const row = j * words;
    for (let k = 0; k < words; k++) p[k] += v * w2[row + k];
  }
  let max = -Infinity;
  for (let k = 0; k < words; k++) if (p[k] > max) max = p[k];
  let sum = 0;
  for (let k = 0; k < words; k++) sum += p[k] = Math.exp(p[k] - max);
  for (let k = 0; k < words; k++) p[k] /= sum;
  return { input, h, p };
}

export interface TrainOptions {
  seed?: number;
  /** examples per step, learning rate (Adam) */
  batch?: number;
  rate?: number;
  /** the planned number of steps: the learning rate falls gently toward a fifth of itself by the last one */
  steps?: number;
}

/**
 * Learning, one step at a time: each step takes a random batch of examples, measures the loss (cross-entropy: how
 * surprised the model is by the real next word), works out by backpropagation how much every weight is to blame and
 * moves every weight a little (Adam).
 */
export class Trainer {
  readonly model: Model;
  readonly data: { x: Int32Array; y: Int32Array };
  steps = 0;
  private readonly rnd: () => number;
  private readonly batch: number;
  private readonly rate: number;
  private readonly planned: number;
  private readonly grads: Weights;
  private readonly m: Weights;
  private readonly v: Weights;
  private readonly buf: { input: Float32Array; h: Float32Array; p: Float32Array };
  private readonly dh: Float32Array;
  private readonly dInput: Float32Array;

  constructor(corpus: string[][], vocab: Vocabulary, options: TrainOptions = {}, shape: ModelShape = SHAPE) {
    this.rnd = random(options.seed ?? 7);
    this.batch = options.batch ?? 24;
    this.rate = options.rate ?? 0.015;
    this.planned = options.steps ?? 0;
    const words = vocab.words.length;
    this.model = { vocab, shape, weights: initWeights(words, shape, this.rnd) };
    this.data = examples(corpus, vocab, shape.context);
    const zeros = (): Weights => ({
      emb: new Float32Array(words * shape.embed),
      w1: new Float32Array(shape.context * shape.embed * shape.hidden),
      b1: new Float32Array(shape.hidden),
      w2: new Float32Array(shape.hidden * words),
      b2: new Float32Array(words),
    });
    this.grads = zeros();
    this.m = zeros();
    this.v = zeros();
    this.buf = { input: new Float32Array(shape.context * shape.embed), h: new Float32Array(shape.hidden), p: new Float32Array(words) };
    this.dh = new Float32Array(shape.hidden);
    this.dInput = new Float32Array(shape.context * shape.embed);
  }

  get size(): number {
    return this.data.y.length;
  }

  /** One step of learning; returns the batch's average loss. */
  step(): number {
    const { model, data, grads, buf, dh, dInput } = this;
    const { context, embed, hidden } = model.shape;
    const words = model.vocab.words.length;
    const { w1, w2 } = model.weights;
    for (const g of Object.values(grads) as Float32Array[]) g.fill(0);
    const { emb: gEmb, w1: gW1, b1: gB1, w2: gW2, b2: gB2 } = grads;
    const n = context * embed;
    let loss = 0;
    for (let b = 0; b < this.batch; b++) {
      const e = Math.floor(this.rnd() * data.y.length);
      const ctx = data.x.subarray(e * context, e * context + context);
      const target = data.y[e];
      const { input, h, p } = forward(model, ctx, buf);
      loss -= Math.log(Math.max(1e-9, p[target]));
      // output layer: the gradient of softmax with cross-entropy is p − 1 at the right word, p elsewhere
      p[target] -= 1;
      dh.fill(0);
      for (let j = 0; j < hidden; j++) {
        const hv = h[j];
        const row = j * words;
        let acc = 0;
        for (let k = 0; k < words; k++) {
          gW2[row + k] += hv * p[k];
          acc += w2[row + k] * p[k];
        }
        dh[j] = acc * (1 - hv * hv); // through tanh
      }
      for (let k = 0; k < words; k++) gB2[k] += p[k];
      // hidden layer and the embeddings of the context's words
      for (let j = 0; j < hidden; j++) gB1[j] += dh[j];
      for (let i = 0; i < n; i++) {
        const v = input[i];
        const row = i * hidden;
        let acc = 0;
        for (let j = 0; j < hidden; j++) {
          gW1[row + j] += v * dh[j];
          acc += w1[row + j] * dh[j];
        }
        dInput[i] = acc;
      }
      for (let c = 0; c < context; c++) {
        const at = ctx[c] * embed;
        for (let d = 0; d < embed; d++) gEmb[at + d] += dInput[c * embed + d];
      }
    }
    this.adam();
    this.steps++;
    return loss / this.batch;
  }

  /** Adam: each weight moves by its own running average of gradients, scaled by their running size. */
  private adam(): void {
    const t = this.steps + 1;
    const b1 = 0.9;
    const b2 = 0.999;
    const fix1 = 1 - Math.pow(b1, t);
    const fix2 = 1 - Math.pow(b2, t);
    const scale = 1 / this.batch;
    const done = this.planned ? Math.min(1, this.steps / this.planned) : 0;
    const rate = this.rate * (0.2 + 0.8 * 0.5 * (1 + Math.cos(Math.PI * done)));
    for (const key of Object.keys(this.grads) as Array<keyof Weights>) {
      const g = this.grads[key];
      const m = this.m[key];
      const v = this.v[key];
      const w = this.model.weights[key];
      for (let i = 0; i < g.length; i++) {
        const gi = g[i] * scale;
        if (gi === 0 && m[i] === 0) continue; // a word that has not come up yet: nothing to move
        m[i] = b1 * m[i] + (1 - b1) * gi;
        v[i] = b2 * v[i] + (1 - b2) * gi * gi;
        w[i] -= (rate * (m[i] / fix1)) / (Math.sqrt(v[i] / fix2) + 1e-8);
      }
    }
  }

  /** The average loss over (up to `limit`) examples, the same ones every time. */
  evaluate(limit = 600): number {
    const { model, data, buf } = this;
    const context = model.shape.context;
    const count = Math.min(limit, data.y.length);
    const stride = data.y.length / count;
    let loss = 0;
    for (let i = 0; i < count; i++) {
      const e = Math.floor(i * stride);
      const { p } = forward(model, data.x.subarray(e * context, e * context + context), buf);
      loss -= Math.log(Math.max(1e-9, p[data.y[e]]));
    }
    return loss / count;
  }
}

export interface Candidate {
  word: string;
  p: number;
}

export interface GeneratedWord {
  word: string;
  /** the words the model weighed at this step, the most likely first */
  candidates: Candidate[];
}

/** The most likely next words after a context (never <s> or <unk>). */
export function candidatesAfter(model: Model, context: number[], top = 5, temperature = 1): Candidate[] {
  return scaled(model, context, temperature)
    .map((p, i) => ({ word: model.vocab.words[i], p }))
    .filter((c) => c.word !== START && c.word !== UNKNOWN)
    .sort((a, b) => b.p - a.p)
    .slice(0, top);
}

/** The probabilities after a context, sharpened (temperature < 1) or flattened (> 1), without <s> and <unk>. */
function scaled(model: Model, context: number[], temperature: number): number[] {
  const { p } = forward(model, context);
  const t = Math.max(0.05, temperature);
  const out = Array.from(p, (v, i) => (i < 2 ? 0 : Math.pow(Math.max(v, 1e-12), 1 / t)));
  const sum = out.reduce((a, b) => a + b, 0) || 1;
  return out.map((v) => v / sum);
}

/**
 * Goes on with a text: word after word, each picked at random by its probability (after the temperature), until a
 * full stop or `max` words. `rnd`: where the randomness comes from (seeded in the tests).
 */
export function generate(model: Model, prompt: string[], options: { temperature?: number; max?: number; rnd?: () => number } = {}): GeneratedWord[] {
  const { temperature = 0.7, max = 28, rnd = Math.random } = options;
  const size = model.shape.context;
  const ids = [...Array<number>(size).fill(0), ...prompt.map((w) => idOf(model.vocab, w))];
  const out: GeneratedWord[] = [];
  for (let n = 0; n < max; n++) {
    const context = ids.slice(-size);
    const probs = scaled(model, context, temperature);
    const candidates = probs
      .map((p, i) => ({ word: model.vocab.words[i], p }))
      .filter((c) => c.p > 0)
      .sort((a, b) => b.p - a.p)
      .slice(0, 5);
    let r = rnd();
    let pick = probs.length - 1;
    for (let i = 0; i < probs.length; i++) {
      r -= probs[i];
      if (r <= 0 && probs[i] > 0) {
        pick = i;
        break;
      }
    }
    const word = model.vocab.words[pick];
    out.push({ word, candidates });
    ids.push(pick);
    if (word === '.' || word === '!' || word === '?') break;
  }
  return out;
}

/**
 * A question turned into the start of a sentence, so the model (which only goes on with texts) can answer it:
 * "What is an agent?" → an agent, "Czym jest token?" → token, "How does attention work?" → attention.
 */
export function promptOf(question: string): string[] {
  let q = question.trim().toLowerCase().replace(/[?!.]+$/u, '').trim();
  const rules: Array<[RegExp, string]> = [
    [/^(?:so\s+|and\s+)?(?:what|who)\s+(?:is|are|was|were)\s+/u, ''],
    [/^(?:what's|whats)\s+/u, ''],
    [/^how\s+(?:does|do|did)\s+(.+?)\s+work$/u, '$1'],
    [/^(?:tell me about|explain|define|describe)\s+/u, ''],
    [/^(?:a\s+)?(?:co to (?:jest|są)|co to|czym (?:jest|są)|kim (?:jest|są)|co znaczy|co oznacza)\s+/u, ''],
    [/^jak\s+działa(?:ją)?\s+/u, ''],
    [/^(?:opowiedz o|wyjaśnij|wytłumacz|zdefiniuj)\s+/u, ''],
  ];
  for (const [pattern, to] of rules) q = q.replace(pattern, to);
  return tokenize(q).filter((w) => w !== '?' && w !== '!');
}

/**
 * How words are written inside sentences of a text (AI, GPT-3, Turing), so the model's lowercase words can be shown
 * the way the page writes them. Only the words whose usual spelling is not all lowercase are kept.
 */
export function writtenForms(text: string): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  let start = true;
  for (const [token] of text.matchAll(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*|[.!?\n]/gu)) {
    if (/^[.!?\n]$/.test(token)) {
      start = true;
      continue;
    }
    if (!start) {
      const form = token.replace('’', "'");
      const lower = form.toLowerCase();
      const forms = counts.get(lower) ?? new Map<string, number>();
      forms.set(form, (forms.get(form) ?? 0) + 1);
      counts.set(lower, forms);
    }
    start = false;
  }
  const out = new Map<string, string>();
  for (const [lower, forms] of counts) {
    const usual = [...forms].sort((a, b) => b[1] - a[1])[0][0];
    if (usual !== lower) out.set(lower, usual);
  }
  return out;
}

/** Words joined into a sentence: written as the page writes them, a capital first letter, no space before punctuation. */
export function sentenceOf(words: string[], forms: Map<string, string> = new Map()): string {
  const text = words.map((w) => forms.get(w) ?? w).reduce((acc, w) => (/^[.,!?;:]$/.test(w) || !acc ? acc + w : `${acc} ${w}`), '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
