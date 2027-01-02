import type { Lang } from '../content/types';
import { modelText } from './corpus';
import { buildVocabulary, generate, parameterCount, random, sentenceOf, sentences, Trainer, writtenForms, type ModelShape, type Weights } from './model';

/**
 * One training run of the mini model, in slices of a few milliseconds, so it can run in a worker
 * (trainer.worker.ts) or, without one, on the page between frames. What it reports is what the page shows: the loss
 * falling, and what the model writes at a few moments while it learns.
 */

/**
 * Steps of learning (the learning rate falls gently until the last). It always takes all of them, however long they
 * take: the same model then comes out on every device, and a slow one only learns for longer.
 */
export const PLANNED_STEPS = 2500;
/** When it writes a sample sentence: before learning anything, then along the way (and once more at the end). */
const SAMPLE_AT = [150, 500, 1100, 1800];
/** The start of its sample sentences. */
const SAMPLE_PROMPT: Record<Lang, string[]> = { en: ['a', 'neural', 'network'], pl: ['sieć', 'neuronowa'] };

export interface Sample {
  step: number;
  text: string;
}

export type TrainingMessage =
  | { type: 'start'; words: number; params: number; examples: number; planned: number; sample: Sample }
  | { type: 'progress'; step: number; loss: number; points: Array<[number, number]>; sample?: Sample }
  | {
      type: 'done';
      step: number;
      loss: number;
      points: Array<[number, number]>;
      sample: Sample;
      words: string[];
      /** how the page writes the words that are not all lowercase (AI, GPT-3) */
      forms: Array<[string, string]>;
      shape: ModelShape;
      weights: Weights;
    };

export interface TrainingSession {
  start: TrainingMessage;
  /** learns for about `budget` ms */
  tick(budget: number): TrainingMessage;
  readonly finished: boolean;
  result(): Extract<TrainingMessage, { type: 'done' }>;
}

export function trainingSession(lang: Lang, seed = 7): TrainingSession {
  const text = modelText(lang);
  const corpus = sentences(text);
  const forms = writtenForms(text);
  const vocab = buildVocabulary(corpus);
  const trainer = new Trainer(corpus, vocab, { seed, steps: PLANNED_STEPS });
  const prompt = SAMPLE_PROMPT[lang];
  let smooth = NaN;
  let pending: Array<[number, number]> = [];

  const sample = (): Sample => ({
    step: trainer.steps,
    text: sentenceOf([...prompt, ...generate(trainer.model, prompt, { temperature: 0.6, max: 16, rnd: random(seed + trainer.steps) }).map((w) => w.word)], forms),
  });
  const finished = () => trainer.steps >= PLANNED_STEPS;

  return {
    start: { type: 'start', words: vocab.words.length, params: parameterCount(vocab.words.length), examples: trainer.size, planned: PLANNED_STEPS, sample: sample() },
    tick(budget) {
      const until = performance.now() + budget;
      let written: Sample | undefined;
      while (!finished() && performance.now() < until) {
        const loss = trainer.step();
        smooth = Number.isNaN(smooth) ? loss : smooth * 0.96 + loss * 0.04;
        if (trainer.steps % 10 === 0) pending.push([trainer.steps, smooth]);
        if (SAMPLE_AT.includes(trainer.steps)) {
          written = sample();
          break;
        }
      }
      const points = pending;
      pending = [];
      return { type: 'progress', step: trainer.steps, loss: smooth, points, sample: written };
    },
    get finished() {
      return finished();
    },
    result() {
      const points = pending;
      pending = [];
      return {
        type: 'done',
        step: trainer.steps,
        loss: smooth,
        points,
        sample: sample(),
        words: vocab.words,
        forms: [...forms],
        shape: trainer.model.shape,
        weights: trainer.model.weights,
      };
    },
  };
}
