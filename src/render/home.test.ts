import { describe, expect, it } from 'vitest';
import { emailAddress } from '../content/profile';
import { NAV } from '../shell/header';
import { renderFooter } from '../shell/footer';
import { renderHomeSections } from './home';
import { renderPrivacy } from './privacy';
import { renderStatement } from './statement';

/** What the build writes into the pages (vite.config.ts): it must hold for every page, readable without JavaScript. */
describe('the HTML written while building', () => {
  const written = [renderHomeSections(), renderStatement(), renderPrivacy(), renderFooter('home')];

  it('never contains the whole contact e-mail (address-harvesting bots read the HTML)', () => {
    const email = emailAddress();
    expect(email).not.toBe('');
    for (const html of written) expect(html).not.toContain(email);
  });

  it('has the sections of the home page in the order of the menu, then "More"', () => {
    const ids = [...renderHomeSections().matchAll(/<section class="section[^"]*" id="([\w-]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual([...NAV.map((n) => n.href.slice(1)), 'more']);
  });

  it('holds the final values of the counters (the script counts up to them)', () => {
    for (const [, target, shown] of renderHomeSections().matchAll(/data-count="(\d+)">(\d+)</g)) expect(shown).toBe(target);
  });

  it('lets the contact form post to Formspree by itself', () => {
    expect(renderHomeSections()).toMatch(/<form class="form panel rv" data-form action="https:\/\/formspree\.io\/f\/\w+" method="post"/);
  });
});

describe('renderFooter', () => {
  it.each([
    ['home', ''],
    ['log', '../'],
    ['privacy', '../'],
    ['lost', './'],
  ] as const)('on the %s page links the privacy notice and the accessibility statement from "%s"', (page, root) => {
    const html = renderFooter(page);
    expect(html).toContain(`href="${root}privacy/"`);
    expect(html).toContain(`href="${root}accessibility/"`);
  });

  it('marks the link of the page it is on', () => {
    expect(renderFooter('privacy')).toMatch(/href="\.\.\/privacy\/" aria-current="page"/);
    expect(renderFooter('home')).not.toContain('aria-current');
  });
});
