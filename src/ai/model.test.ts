import { describe, expect, it } from 'vitest';

import { corpusText, modelText, pageTexts } from './corpus';
import {
  buildVocabulary,
  candidatesAfter,
  examples,
  forward,
  generate,
  parameterCount,
  promptOf,
  random,
  sentenceOf,
  sentences,
  SHAPE,
  START,
  tokenize,
  Trainer,
  UNKNOWN,
  writtenForms,
} from './model';

const TINY = sentences('The cat sat on the mat. The dog sat on the rug. The cat saw the dog. A bird sang.');

describe('tokenize', () => {
  it('lowercases words and keeps punctuation as tokens of its own', () => {
    expect(tokenize('Agent-based, AI!')).toEqual(['agent-based', ',', 'ai', '!']);
  });

  it('keeps Polish letters and straightens apostrophes', () => {
    expect(tokenize('Sieć neuronowa: today’s model.')).toEqual(['sieć', 'neuronowa', ':', "today's", 'model', '.']);
  });

  it('drops characters that are neither words nor punctuation', () => {
    expect(tokenize('run_tests("x") → ok')).toEqual(['run', 'tests', 'x', 'ok']);
  });
});

describe('sentences', () => {
  it('cuts a text after full stops, question and exclamation marks', () => {
    expect(sentences('One two. Three? Four! Five')).toEqual([['one', 'two', '.'], ['three', '?'], ['four', '!'], ['five']]);
  });
});

describe('buildVocabulary', () => {
  it('starts with <s> and <unk>, then the words seen often enough, the most frequent first', () => {
    const vocab = buildVocabulary(TINY);
    expect(vocab.words.slice(0, 3)).toEqual([START, UNKNOWN, 'the']);
    expect(vocab.words).toContain('cat');
    expect(vocab.words).not.toContain('bird');
    expect(vocab.index.get('cat')).toBe(vocab.words.indexOf('cat'));
  });

  it('keeps at most the given number of words', () => {
    expect(buildVocabulary(TINY, 1, 5).words).toHaveLength(5);
  });
});

describe('examples', () => {
  it('pairs the three words before with the next one, starting each sentence after three <s>', () => {
    const corpus = [['a', 'b', 'c']];
    const vocab = buildVocabulary(corpus, 1);
    const { x, y } = examples(corpus, vocab);
    const id = (w: string) => vocab.index.get(w) ?? -1;
    expect(Array.from(y)).toEqual([id('a'), id('b'), id('c')]);
    expect(Array.from(x.subarray(0, 3))).toEqual([0, 0, 0]);
    expect(Array.from(x.subarray(6, 9))).toEqual([0, id('a'), id('b')]);
  });

  it('never asks the model to guess a word it does not know', () => {
    const vocab = buildVocabulary(TINY);
    const { y } = examples(TINY, vocab);
    expect(Array.from(y)).not.toContain(1);
    expect(y.length).toBeLessThan(TINY.flat().length);
  });
});

describe('parameterCount', () => {
  it('counts the embeddings, both layers and their biases', () => {
    const { context, embed, hidden } = SHAPE;
    expect(parameterCount(100)).toBe(100 * embed + context * embed * hidden + hidden + hidden * 100 + 100);
  });
});

describe('random', () => {
  it('repeats the same numbers for the same seed, between 0 and 1', () => {
    const a = random(42);
    const b = random(42);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
    expect(first.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(random(43)()).not.toBe(first[0]);
  });
});

describe('Trainer', () => {
  it('gives probabilities that add up to 1', () => {
    const vocab = buildVocabulary(TINY, 1);
    const { p } = forward(new Trainer(TINY, vocab).model, [0, 0, 0]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });

  it('learns: the loss falls and the model goes on with a sentence it has read', () => {
    const vocab = buildVocabulary(TINY, 1);
    const trainer = new Trainer(TINY, vocab, { seed: 1, steps: 400 });
    const before = trainer.evaluate();
    for (let i = 0; i < 400; i++) trainer.step();
    expect(trainer.steps).toBe(400);
    expect(trainer.evaluate()).toBeLessThan(before / 3);
    const words = generate(trainer.model, ['a', 'bird'], { temperature: 0.05, rnd: random(5) }).map((w) => w.word);
    expect(words).toEqual(['sang', '.']);
  });

  it('is the same for the same seed', () => {
    const vocab = buildVocabulary(TINY, 1);
    const run = () => {
      const trainer = new Trainer(TINY, vocab, { seed: 9 });
      for (let i = 0; i < 20; i++) trainer.step();
      return trainer.evaluate();
    };
    expect(run()).toBe(run());
  });
});

describe('generate and candidatesAfter', () => {
  const vocab = buildVocabulary(TINY, 1);
  const trainer = new Trainer(TINY, vocab, { seed: 2 });
  for (let i = 0; i < 200; i++) trainer.step();

  it('writes only words of the vocabulary, never <s> or <unk>, and stops after a full stop', () => {
    const out = generate(trainer.model, ['the'], { max: 40, rnd: random(3) });
    for (const w of out) {
      expect(vocab.words).toContain(w.word);
      expect([START, UNKNOWN]).not.toContain(w.word);
      expect(w.candidates.length).toBeGreaterThan(0);
      expect(w.candidates.length).toBeLessThanOrEqual(5);
    }
    const stops = out.findIndex((w) => w.word === '.');
    expect(stops === -1 ? out.length : stops + 1).toBe(out.length);
  });

  it('lists the likeliest next words first, with probabilities', () => {
    const list = candidatesAfter(trainer.model, [0, 0, vocab.index.get('the') ?? 0]);
    expect(list).toHaveLength(5);
    expect(list.map((c) => c.p)).toEqual([...list.map((c) => c.p)].sort((a, b) => b - a));
    expect(list.reduce((a, c) => a + c.p, 0)).toBeLessThanOrEqual(1.000001);
  });
});

describe('promptOf', () => {
  it.each([
    ['What is an agent?', ['an', 'agent']],
    ['what are tokens', ['tokens']],
    ['How does attention work?', ['attention']],
    ['Tell me about the Transformer', ['the', 'transformer']],
    ['Czym jest agent?', ['agent']],
    ['Co to jest sieć neuronowa?', ['sieć', 'neuronowa']],
    ['Jak działa uwaga?', ['uwaga']],
    ['A neural network', ['a', 'neural', 'network']],
  ])('%s → %j', (question, prompt) => {
    expect(promptOf(question)).toEqual(prompt);
  });
});

describe('sentenceOf', () => {
  it('starts with a capital and puts no space before punctuation', () => {
    expect(sentenceOf(['an', 'agent', 'is', 'a', 'model', ',', 'in', 'a', 'loop', '.'])).toBe('An agent is a model, in a loop.');
  });

  it('writes words as the page writes them', () => {
    const forms = writtenForms('AI is here. We like AI, and GPT-3 too. The end of AI');
    expect([...forms]).toEqual([
      ['ai', 'AI'],
      ['gpt-3', 'GPT-3'],
    ]);
    expect(sentenceOf(['the', 'ai', 'and', 'gpt-3', '.'], forms)).toBe('The AI and GPT-3.');
  });
});

describe('the corpus of the AI page', () => {
  it('holds the sentences of the page in both languages, without labels', () => {
    for (const lang of ['en', 'pl'] as const) {
      const texts = pageTexts(lang);
      expect(texts.length).toBeGreaterThan(80);
      expect(texts.every((t) => t.split(/\s+/).length >= 6)).toBe(true);
    }
    expect(corpusText('en')).toContain('An agent is a language model with tools and a goal');
    expect(corpusText('pl')).toContain('Agent to model językowy z narzędziami i celem');
  });

  it('lets the model learn from the page without the stories of the timeline', () => {
    expect(corpusText('en')).toContain('Walter Pitts');
    expect(modelText('en')).not.toContain('Walter Pitts');
    expect(modelText('pl')).not.toContain('Walter Pitts');
    expect(modelText('en')).toContain('An agent is a language model with tools and a goal');
    expect(modelText('pl')).toContain('Agent to model językowy z narzędziami i celem');
  });

  it('gives the model a vocabulary of a few hundred words', () => {
    for (const lang of ['en', 'pl'] as const) {
      const size = buildVocabulary(sentences(modelText(lang))).words.length;
      expect(size).toBeGreaterThan(150);
      expect(size).toBeLessThanOrEqual(520);
    }
  });
});
