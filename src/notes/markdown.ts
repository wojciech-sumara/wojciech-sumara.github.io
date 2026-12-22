import { Marked } from 'marked';
import { esc, icons, ui } from '../render/html';

/**
 * Link targets allowed in notes: web pages, e-mail and links within the site.
 * Anything else (javascript:, data: …) becomes plain text.
 */
function safeUrl(raw: string): string | null {
  const probe = raw.replace(/[\u0000-\u0020\u007f-\u009f]/g, '').toLowerCase();
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(probe)?.[1];
  if (scheme && scheme !== 'http' && scheme !== 'https' && scheme !== 'mailto') return null;
  try {
    return encodeURI(raw.trim()).replace(/%25/g, '%');
  } catch {
    return null;
  }
}

const md = new Marked({
  gfm: true,
  renderer: {
    // HTML written in a note is shown as text and never runs: notes about XSS can quote payloads freely
    html({ text, block }) {
      return block ? `<p>${esc(text.trim())}</p>\n` : esc(text);
    },
    // "#" and "##" both become <h2>: the note's title is the page's only <h1>
    heading({ tokens, depth }) {
      const level = Math.min(6, Math.max(2, depth));
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const url = safeUrl(href);
      if (!url) return text;
      const external = /^(https?:)?\/\//i.test(url);
      return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}${
        external ? ' target="_blank" rel="noopener noreferrer"' : ''
      }>${text}</a>`;
    },
    image({ href, title, text }) {
      const url = safeUrl(href);
      if (!url || /^mailto:/i.test(url)) return esc(text);
      return `<img src="${esc(url)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy" decoding="async" />`;
    },
    code({ text, lang }) {
      const language = (lang ?? '').trim().split(/\s+/)[0] || 'text';
      return `<figure class="code">
  <figcaption class="code__bar"><span class="code__lang">${esc(language)}</span><button type="button" class="code__copy" data-code-copy>${icons.copy}<span data-copy-label>${ui('contact.copy')}</span></button></figcaption>
  <pre class="code__body"><code>${esc(text)}</code></pre>
</figure>\n`;
    },
  },
});

/** Markdown → HTML for the notes page. */
export function renderMarkdown(markdown: string): string {
  return md.parse(markdown, { async: false });
}
