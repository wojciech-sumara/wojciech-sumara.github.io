import { profile } from '../content/profile';
import { esc, ext, icons, ui } from '../render/html';
import { ROOT, type PageId } from './pages';

/** The privacy notice and the accessibility statement, linked from every page. */
const LEGAL: Array<{ page: PageId; key: 'nav.privacy' | 'nav.a11y'; href: string }> = [
  { page: 'privacy', key: 'nav.privacy', href: 'privacy/' },
  { page: 'accessibility', key: 'nav.a11y', href: 'accessibility/' },
];

/** Footer of every page: credit, the privacy notice and the accessibility statement, GitHub/LinkedIn, back to top. */
export function renderFooter(page: PageId): string {
  const { name, github, linkedin } = profile;
  const legal = LEGAL.map(
    (l) => `<li><a href="${ROOT[page]}${l.href}"${l.page === page ? ' aria-current="page"' : ''}>${ui(l.key)}</a></li>`,
  ).join('');
  return `
  <div class="footer__inner">
    <p class="footer__credit">${ui('footer.built')} <strong>${esc(name)}</strong> · ${new Date().getFullYear()}</p>
    <ul class="footer__legal">${legal}</ul>
    <div class="footer__links">
      ${github ? ext(github, `${icons.github}<span class="sr-only">GitHub</span>`, 'footer__icon') : ''}
      ${linkedin ? ext(linkedin, `${icons.linkedin}<span class="sr-only">LinkedIn</span>`, 'footer__icon') : ''}
    </div>
    ${page === 'lost' ? '' : `<a class="footer__top" href="#top">${ui('footer.top')}${icons.up}</a>`}
  </div>`;
}
