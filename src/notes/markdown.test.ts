import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('shows HTML written in a note as text: a quoted payload never runs', () => {
    const html = renderMarkdown('Payload: <img src=x onerror=alert(1)>\n\n<script>alert(1)</script>');
    expect(html).not.toMatch(/<img|<script/i);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it.each(['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', 'data:text/html,<b>x</b>'])(
    'keeps only the text of a link to %j',
    (href) => {
      const html = renderMarkdown(`[click me](${href})`);
      expect(html).not.toContain('<a');
      expect(html).toContain('click me');
    },
  );

  it('opens links to other sites in a new tab that cannot reach back', () => {
    expect(renderMarkdown('[OWASP](https://owasp.org/)')).toContain(
      '<a href="https://owasp.org/" target="_blank" rel="noopener noreferrer">OWASP</a>',
    );
  });

  it('keeps links within the site in the same tab', () => {
    const html = renderMarkdown('[report](../report/)');
    expect(html).toContain('<a href="../report/">report</a>');
    expect(html).not.toContain('target=');
  });

  it('makes a heading of any level at least <h2>: the note title is the only <h1>', () => {
    expect(renderMarkdown('# Title')).toBe('<h2>Title</h2>\n');
  });

  it('escapes code in code blocks and names its language', () => {
    const html = renderMarkdown('```html\n<script>alert(1)</script>\n```');
    expect(html).toContain('<code>&lt;script&gt;alert(1)&lt;/script&gt;</code>');
    expect(html).toContain('<span class="code__lang">html</span>');
  });

  it('drops an image with an unsafe address, keeping its description', () => {
    const html = renderMarkdown('![a diagram](javascript:alert(1))');
    expect(html).not.toContain('<img');
    expect(html).toContain('a diagram');
  });
});
