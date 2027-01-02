import { ai } from '../content/ai';
import type { Lang } from '../content/types';

/**
 * Every sentence of the AI page (src/content/ai.ts) in one language, in the order of the page: what the tokenizer and
 * the mini model learn from. Labels and short bits (buttons, names, tool calls) are left out: only texts of at least
 * six words count.
 */
export function pageTexts(lang: Lang, value: unknown = ai): string[] {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.pl === 'string') return void out.push(o[lang] as string);
    if (Array.isArray(o.en) && Array.isArray(o.pl)) return void out.push(...(o[lang] as string[]));
    Object.values(o).forEach(walk);
  };
  walk(value);
  return out.filter((t) => t.trim().split(/\s+/).length >= 6);
}

/** The page's text in one language as one string: what the tokenizer learns its pieces from. */
export const corpusText = (lang: Lang): string => pageTexts(lang).join('\n');

/**
 * What the mini model learns from: the page without the stories of the timeline. Their names, dates and numbers would
 * almost double its vocabulary, make it learn slower and muddle what it says about how AI works.
 */
export const modelText = (lang: Lang): string => pageTexts(lang, { ...ai, history: { ...ai.history, events: [] } }).join('\n');
