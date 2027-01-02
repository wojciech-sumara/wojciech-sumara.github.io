import { describe, expect, it } from 'vitest';

import { corpusText } from './corpus';
import { encode, learn, vectorOf } from './bpe';
import { pointsLitBy } from './layout';
import { tokenize } from './model';

const TEXT = 'test tests tester testing. the test runs. the tester tests the tests.';

describe('learn', () => {
  it('starts from single characters and glues the most frequent pairs first', () => {
    const tok = learn(TEXT, 10);
    expect(tok.pieces[0]).toBe('<unk>');
    expect(tok.pieces).toContain('t');
    // "t" + "e" and "e" + "s" and "s" + "t" are the most frequent pairs: "test" is learned early
    expect(tok.pieces).toContain('test');
    expect(tok.ids.get('test')).toBe(tok.pieces.indexOf('test'));
  });

  it('stops when no pair is seen twice', () => {
    expect(learn('ab', 50).pieces).toEqual(['<unk>', 'a', 'b']);
  });
});

describe('encode', () => {
  const tok = learn(TEXT, 30);

  it('keeps a frequent word whole and cuts a rare one into pieces it knows', () => {
    const tokens = encode(tok, 'the tests');
    expect(tokens.map((t) => t.text)).toEqual(['the', 'tests']);
    const rare = encode(tok, 'testers');
    expect(rare.length).toBeGreaterThan(1);
    expect(rare.map((t) => t.text).join('')).toBe('testers');
  });

  it('marks the tokens that had a space before them and gives unknown characters id 0', () => {
    const tokens = encode(tok, 'test Ω!');
    expect(tokens.map((t) => t.space)).toEqual([false, true, false]);
    expect(tokens[1]).toMatchObject({ text: 'Ω', id: 0 });
  });

  it('cuts the page’s own words into few tokens in both languages', () => {
    for (const [lang, sentence] of [['en', 'An agent is a language model'], ['pl', 'Agent to model językowy']] as const) {
      const page = learn(corpusText(lang));
      const tokens = encode(page, sentence);
      expect(tokens.length).toBeLessThanOrEqual(sentence.split(' ').length + 3);
    }
  });
});

describe('vectorOf', () => {
  it('is the same for the same text, different for another, between -1 and 1', () => {
    expect(vectorOf('agent')).toEqual(vectorOf('agent'));
    expect(vectorOf('agent')).not.toEqual(vectorOf('token'));
    expect(vectorOf('agent')).toHaveLength(8);
    expect(vectorOf('agent').every((v) => v >= -1 && v <= 1)).toBe(true);
  });
});

describe('the map of meanings', () => {
  it('lights up the words of the sample sentence in both languages, word forms included', () => {
    expect(pointsLitBy(tokenize('Agents test the login page automatically.'), 'en')).toEqual(['agent', 'test', 'automation', 'page', 'login']);
    expect(pointsLitBy(tokenize('Agenci automatycznie testują stronę logowania.'), 'pl')).toEqual(['agent', 'test', 'automation', 'page', 'login']);
    expect(pointsLitBy(tokenize('Kot i psy'), 'pl')).toEqual(['cat', 'dog']);
    expect(pointsLitBy(tokenize('nothing here'), 'en')).toEqual([]);
  });
});
