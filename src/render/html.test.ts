import { describe, expect, it } from 'vitest';
import { esc, ext, tx } from './html';

describe('esc', () => {
  it('turns the five HTML special characters into entities', () => {
    expect(esc(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });

  it('leaves ordinary text as it is, Polish letters included', () => {
    expect(esc('Zażółć gęślą jaźń 123')).toBe('Zażółć gęślą jaźń 123');
  });

  it('makes an XSS payload inert text', () => {
    const out = esc('<img src=x onerror=alert(1)>');
    expect(out).not.toContain('<');
    expect(out).toBe('&lt;img src=x onerror=alert(1)&gt;');
  });
});

describe('tx', () => {
  it('writes a plain string once, escaped', () => {
    expect(tx('a < b')).toBe('a &lt; b');
  });

  it('writes both languages, each in its own span, when they differ', () => {
    expect(tx({ en: 'Hello', pl: 'Cześć' })).toBe('<span data-l="en">Hello</span><span data-l="pl">Cześć</span>');
  });

  it('writes the text once when both languages are the same', () => {
    expect(tx({ en: 'QA', pl: 'QA' })).toBe('QA');
  });

  it('escapes both language versions', () => {
    expect(tx({ en: '<b>', pl: '"pl"' })).toBe('<span data-l="en">&lt;b&gt;</span><span data-l="pl">&quot;pl&quot;</span>');
  });
});

describe('ext', () => {
  it('opens in a new tab that cannot reach back (rel="noopener noreferrer")', () => {
    const link = ext('https://github.com/', 'GitHub');
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
  });

  it('escapes the address, so it cannot break out of the attribute', () => {
    expect(ext('https://x.test/"onmouseover="alert(1)', 'x')).toContain('href="https://x.test/&quot;onmouseover=&quot;alert(1)"');
  });
});
