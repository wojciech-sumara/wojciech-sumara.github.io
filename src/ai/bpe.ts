/**
 * A tiny tokenizer for the token demo of the AI page, learned by byte pair encoding (BPE, as in GPT models) from the
 * page's own text: start from single characters, then again and again glue together the pair of neighbours seen most
 * often, so frequent words become one token and rare ones stay in pieces. No DOM here; unit tested in bpe.test.ts.
 */

export interface Tokenizer {
  /** the pieces in the order they were learned: single characters first, then every merge */
  pieces: string[];
  /** the rank of each merge ("a b" → its place in the list), lower is learned earlier */
  ranks: Map<string, number>;
  ids: Map<string, number>;
}

export interface Token {
  text: string;
  /** its number in the tokenizer (0 for a character it has never seen) */
  id: number;
  /** a space stood before it in the text */
  space: boolean;
}

/** Words (with the space before them, as GPT tokenizers keep it) and single other characters. */
const WORDS = /\s*[\p{L}\p{N}]+|\s*[^\s\p{L}\p{N}]/gu;

const split = (text: string) => (text.match(WORDS) ?? []).map((w) => ({ space: /^\s/.test(w), word: w.trim() }));

/** Learns `merges` merges from a text. */
export function learn(text: string, merges = 400): Tokenizer {
  const steps = learning(text, merges);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/**
 * The same, one merge at a time: it pauses after each (yielding how many it has learned), so a page can learn in short
 * slices between frames instead of in one long task.
 */
export function* learning(text: string, merges = 400): Generator<number, Tokenizer> {
  const counts = new Map<string, number>();
  for (const { word } of split(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  const words = [...counts].map(([w, n]) => ({ parts: [...w], n }));
  const chars = [...new Set(words.flatMap((w) => w.parts))].sort();
  const pieces = ['<unk>', ...chars];
  const ranks = new Map<string, number>();
  for (let m = 0; m < merges; m++) {
    const pairs = new Map<string, number>();
    for (const w of words)
      for (let i = 0; i < w.parts.length - 1; i++) {
        const key = `${w.parts[i]}\u0000${w.parts[i + 1]}`;
        pairs.set(key, (pairs.get(key) ?? 0) + w.n);
      }
    let best = '';
    let most = 1;
    for (const [key, n] of pairs) if (n > most || (n === most && best && key < best)) [best, most] = [key, n];
    if (!best) break;
    const [a, b] = best.split('\u0000');
    ranks.set(best, ranks.size);
    pieces.push(a + b);
    for (const w of words) w.parts = mergeAll(w.parts, a, b);
    yield m + 1;
  }
  return { pieces, ranks, ids: new Map(pieces.map((p, i) => [p, i])) };
}

function mergeAll(parts: string[], a: string, b: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i < parts.length - 1 && parts[i] === a && parts[i + 1] === b) {
      out.push(a + b);
      i++;
    } else out.push(parts[i]);
  }
  return out;
}

/** One word in tokens: its characters, glued together by the learned merges, the earliest learned first. */
function encodeWord(tok: Tokenizer, word: string): string[] {
  let parts = [...word];
  for (;;) {
    let best = -1;
    let rank = Infinity;
    for (let i = 0; i < parts.length - 1; i++) {
      const r = tok.ranks.get(`${parts[i]}\u0000${parts[i + 1]}`);
      if (r !== undefined && r < rank) [best, rank] = [i, r];
    }
    if (best < 0) return parts;
    parts = mergeAll(parts, parts[best], parts[best + 1]);
  }
}

/** A text in tokens. */
export function encode(tok: Tokenizer, text: string): Token[] {
  return split(text).flatMap(({ space, word }) =>
    encodeWord(tok, word).map((text, i) => ({ text, id: tok.ids.get(text) ?? 0, space: space && i === 0 })),
  );
}

/** A made-up vector for a token (the same every time for the same text), numbers between −1 and 1. */
export function vectorOf(text: string, size = 8): number[] {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return Array.from({ length: size }, () => {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h % 2001) - 1000) / 1000;
  });
}
