import { profile } from '../content/profile';
import { texts, type TextKey } from '../content/texts';
import { esc, icons } from '../render/html';
import { pageOf, ROOT, sectionLink, type PageId } from './pages';

/**
 * The menu, in page order: links to the sections of the home page (the section numbers 01, 02 …
 * follow the order in src/main.ts). The subpages are under "More" (MORE below).
 */
export const NAV: Array<{ key: TextKey; href: string }> = [
  { key: 'nav.about', href: '#about' },
  { key: 'nav.experience', href: '#experience' },
  { key: 'nav.projects', href: '#projects' },
  { key: 'nav.certificates', href: '#certificates' },
  { key: 'nav.goals', href: '#goals' },
  { key: 'nav.aiqa', href: '#ai-qa' },
  { key: 'nav.security', href: '#security' },
  { key: 'nav.contact', href: '#contact' },
];

/** "More" in the menu: the subpages and the source code (the menu around the core shows them too). */
export const MORE: Array<{
  key: TextKey;
  /** short description in the menu */
  desc: TextKey;
  href: string;
  icon: string;
  page?: PageId;
  external?: boolean;
}> = [
  { key: 'nav.log', desc: 'nav.logD', href: 'log/', icon: icons.notes, page: 'log' },
  { key: 'nav.ai', desc: 'nav.aiD', href: 'ai/', icon: icons.neural, page: 'ai' },
  { key: 'nav.report', desc: 'nav.reportD', href: 'report/', icon: icons.pulse, page: 'report' },
  { key: 'nav.tech', desc: 'nav.techD', href: 'tech/', icon: icons.chip, page: 'tech' },
  { key: 'nav.a11y', desc: 'nav.a11yD', href: 'accessibility/', icon: icons.access, page: 'accessibility' },
];

const text = (key: TextKey) => `<span data-i18n="${key}">${esc(texts.en[key])}</span>`;

/** The "More" button with its list (opened by src/shell/shell.ts). */
function moreMenu(page: PageId): string {
  const items = MORE.filter(({ href }) => href)
    .map(({ key, desc, href, icon, page: target, external }) => {
      const current = target === page;
      const attrs = external
        ? `href="${esc(href)}" target="_blank" rel="noopener noreferrer"`
        : `href="${ROOT[page]}${href}"${current ? ' aria-current="page"' : ''}`;
      return `<a class="more-menu__item${current ? ' is-active' : ''}" ${attrs}>
            <span class="more-menu__icon" aria-hidden="true">${icon}</span>
            <span class="more-menu__body">
              <span class="more-menu__title">${text(key)}${external ? icons.external : ''}</span>
              <span class="more-menu__desc">${text(desc)}</span>
            </span>
          </a>`;
    })
    .join('\n          ');
  const onSubpage = MORE.some(({ page: target }) => target === page);

  return `<div class="nav__more" data-more>
          <button type="button" class="nav__more-btn${onSubpage ? ' is-active' : ''}" data-more-btn aria-expanded="false" aria-controls="more-menu">
            ${text('nav.more')}<svg class="nav__chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="more-menu" id="more-menu" data-more-menu>
          <span class="more-menu__label" aria-hidden="true">${text('nav.more')}</span>
          ${items}
          </div>
        </div>`;
}

/**
 * The header of every page: skip link, logo, menu, language switch.
 * vite.config.ts writes it into each HTML file in place of <!--header--> while building,
 * so the header is part of the page from the first paint. The texts are the English ones;
 * src/i18n.ts switches them (data-i18n) when the page runs.
 */
export function header(path: string): string {
  const page = pageOf(path);
  const links = NAV.map(({ key, href }) => `<a href="${sectionLink(page, href)}" data-i18n="${key}">${esc(texts.en[key])}</a>`).join(
    '\n        ',
  );

  return `<a class="skip-link" href="#main" data-i18n="skip">${esc(texts.en.skip)}</a>

    <header class="topbar" data-topbar>
      <a class="brand" href="${page === 'home' ? '#top' : ROOT[page]}">
        <span class="brand__mark" aria-hidden="true"></span>
        <span class="brand__text">${esc(profile.name)}</span>
      </a>
      <nav class="nav" data-nav>
        ${links}
        ${moreMenu(page)}
      </nav>
      <div class="lang" role="group" aria-label="Language">
        <button type="button" class="lang__btn" data-lang="en" aria-pressed="true">EN</button>
        <span class="lang__sep" aria-hidden="true">/</span>
        <button type="button" class="lang__btn" data-lang="pl" aria-pressed="false">PL</button>
      </div>
      <button type="button" class="menu-btn" data-menu-btn aria-expanded="false" aria-label="Menu">
        <span></span><span></span>
      </button>
    </header>`;
}
