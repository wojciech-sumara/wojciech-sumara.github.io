import { privacy, type PrivacySection } from '../content/privacy';
import { ext, icons, tx, txList, ui } from './html';
import { date } from './statement';

function part(s: PrivacySection, i: number): string {
  const id = `privacy-part-${i}`;
  const links = s.links?.length
    ? `<ul class="statement__links">${s.links.map((l) => `<li>${ext(l.href, `${tx(l.label)}${icons.external}`)}</li>`).join('')}</ul>`
    : '';
  return `
    <section class="statement__part rv" aria-labelledby="${id}">
      <h2 class="subhead" id="${id}">${tx(s.title)}</h2>
      ${(s.paragraphs ?? []).map((p) => `<p>${tx(p)}</p>`).join('')}
      ${s.list ? txList(s.list, 'statement__list') : ''}
      ${(s.closing ?? []).map((p) => `<p>${tx(p)}</p>`).join('')}
      ${links}
      ${s.contact ? `<p><a class="btn" href="../#contact">${ui('hero.ctaContact')}</a></p>` : ''}
    </section>`;
}

/**
 * The privacy notice (privacy/), from src/content/privacy.ts. Written into the page while building (vite.config.ts):
 * it is plain text, readable without JavaScript.
 */
export function renderPrivacy(): string {
  return `
    <header class="page__head">
      <p class="page__kicker rv">${ui('privacy.kicker')}</p>
      <h1 class="page__title rv"><span data-decode>${ui('nav.privacy')}</span></h1>
      <p class="page__lead rv">${tx(privacy.lead)}</p>
    </header>
    <div class="statement">
      ${privacy.sections.map(part).join('')}
      <p class="statement__dates rv">${ui('privacy.updated')} ${date(privacy.updated)}</p>
    </div>`;
}
