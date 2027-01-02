import { texts, type TextKey } from '../content/texts';
import type { LList, Text } from '../content/types';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

/**
 * Bilingual text → both versions in the page; CSS shows the one matching <html lang>.
 * Switching the language is then instant and needs no re-rendering.
 */
export function tx(v: Text): string {
  if (typeof v === 'string') return esc(v);
  if (v.en === v.pl) return esc(v.en);
  return `<span data-l="en">${esc(v.en)}</span><span data-l="pl">${esc(v.pl)}</span>`;
}

/** Interface text by key, in both languages. */
export const ui = (key: TextKey): string => tx({ en: texts.en[key], pl: texts.pl[key] });

/** A bilingual bullet list (one <ul> per language unless both are equal). */
export function txList(v: LList, cls: string): string {
  const ul = (items: string[], lang?: string) =>
    `<ul class="${cls}"${lang ? ` data-l="${lang}"` : ''}>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  return v.en.join('\n') === v.pl.join('\n') ? ul(v.en) : ul(v.en, 'en') + ul(v.pl, 'pl');
}

/** A link that opens in a new tab (with rel="noopener noreferrer"). */
export const ext = (href: string, inner: string, cls = 'link'): string =>
  `<a${cls ? ` class="${cls}"` : ''} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;

/** Inline delay for staggered reveal animations. */
export const delay = (i: number, step = 70, base = 0): string => `style="--d:${base + i * step}ms"`;

/** Section heading: number, title that "decodes" on scroll, animated rule. */
export function sectionHead(index: number, key: TextKey): string {
  return `
    <header class="section__head rv">
      <span class="section__index">${String(index).padStart(2, '0')}</span>
      <h2 class="section__title" data-decode>${ui(key)}</h2>
      <span class="section__rule" aria-hidden="true"></span>
    </header>`;
}

const svg = (body: string, view = '0 0 24 24', filled = false) =>
  `<svg class="icon" viewBox="${view}" aria-hidden="true" ${
    filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'
  }>${body}</svg>`;

export const icons = {
  github: svg(
    '<path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>',
    '0 0 16 16',
    true,
  ),
  linkedin: svg(
    '<path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/>',
    '0 0 24 24',
    true,
  ),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>'),
  external: svg('<path d="M7 17 17 7M9 7h8v8"/>'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  notes: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>'),
  pulse: svg('<path d="M3 12h4l2-5 4 10 2-5h6"/>'),
  neural: svg(
    '<circle cx="5" cy="7" r="2"/><circle cx="5" cy="17" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="7" r="2"/><circle cx="19" cy="17" r="2"/><path d="M6.8 7.9 10.2 11M6.8 16.1l3.4-3.1M13.8 11l3.4-3.1M13.8 13l3.4 3.1"/>',
  ),
  chip: svg('<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5"/>'),
  access: svg('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="7.2" r="1.3"/><path d="M7.5 10h9M12 10v4.2l-2.6 4.3M12 14.2l2.6 4.3"/>'),
};
