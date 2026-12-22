import type { Lang } from '../content/types';
import { esc, tx } from '../render/html';

/**
 * Notes ("what I learned") are Markdown files in src/content/notes, one per language:
 * <slug>.en.md and/or <slug>.pl.md, each starting with a short header, e.g.
 *
 *   ---
 *   title: How I test for IDOR
 *   date: 2026-12-01
 *   tags: security, api
 *   summary: One or two sentences shown on the list of notes.
 *   draft: true            (optional: shown only while developing, not on the published site)
 *   ---
 */
export interface NoteVersion {
  title: string;
  summary: string;
  /** Markdown */
  body: string;
  minutes: number;
  draft: boolean;
}

export interface Note {
  slug: string;
  /** YYYY-MM-DD ('' if missing) */
  date: string;
  tags: string[];
  versions: Partial<Record<Lang, NoteVersion>>;
}

const files = import.meta.glob<string>('../content/notes/*.md', { query: '?raw', import: 'default', eager: true });

/** The header between the two "---" lines: "key: value" pairs. */
function frontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
  if (!m) return { meta: {}, body: raw };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^\s*([A-Za-z]+)\s*:\s*(.*?)\s*$/.exec(line);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return { meta, body: raw.slice(m[0].length) };
}

/** "security, api" or "[security, api]" → ['security', 'api'] */
const tagList = (value = ''): string[] =>
  value
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((s) => s.trim().replace(/^(['"])(.*)\1$/, '$2').toLowerCase())
    .filter(Boolean);

const minutes = (markdown: string) => Math.max(1, Math.round(markdown.split(/\s+/).filter(Boolean).length / 200));

const notes: Note[] = (() => {
  const bySlug = new Map<string, Note>();
  for (const [path, raw] of Object.entries(files)) {
    const name = /\/([^/]+)\.(en|pl)\.md$/.exec(path);
    if (!name) {
      if (import.meta.env.DEV) console.warn(`${path}: name notes <slug>.en.md or <slug>.pl.md`);
      continue;
    }
    const slug = name[1];
    const lang = name[2] as Lang;
    const { meta, body } = frontmatter(raw);
    const draft = meta.draft === 'true';
    if (draft && import.meta.env.PROD) continue;

    const note = bySlug.get(slug) ?? { slug, date: '', tags: [], versions: {} };
    if (!note.date && /^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? '')) note.date = meta.date;
    note.tags = [...new Set([...note.tags, ...tagList(meta.tags)])];
    note.versions[lang] = { title: meta.title || slug, summary: meta.summary ?? '', body, minutes: minutes(body), draft };
    bySlug.set(slug, note);
  }
  // newest first; notes without a date go last
  return [...bySlug.values()].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
})();

/** All notes, newest first (drafts only while developing). */
export const publishedNotes = (): Note[] => notes;

/** A field of the note in both languages (or the only version there is), as HTML. */
export function both(note: Note, field: 'title' | 'summary'): string {
  const { en, pl } = note.versions;
  if (en && pl) return tx({ en: en[field], pl: pl[field] });
  return esc((en ?? pl)?.[field] ?? '');
}

export const titleHtml = (note: Note): string => both(note, 'title');

/** The note's date in a language, e.g. "1 Dec 2026" / "1 gru 2026". */
export function formatDate(date: string, lang: Lang): string {
  if (!date) return '';
  const d = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}
