import { statement, type StatementSection } from '../content/accessibility';
import type { Lang } from '../content/types';
import { esc, icons, tx, txList, ui } from './html';

/** Both language versions; CSS shows the one matching <html lang>. */
const perLang = (html: (lang: Lang) => string) => `<span data-l="en">${html('en')}</span><span data-l="pl">${html('pl')}</span>`;
export const date = (iso: string, withTime = false) =>
  perLang((lang) =>
    esc(
      new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'long' }).format(
        new Date(iso),
      ),
    ),
  );

function head(): string {
  return `
    <header class="page__head">
      <p class="page__kicker rv">${ui('a11y.kicker')}</p>
      <h1 class="page__title rv"><span data-decode>${ui('nav.a11y')}</span></h1>
      <p class="page__lead rv">${tx(statement.lead)}</p>
    </header>`;
}

/** The automated checks of the published version, filled in once report/results.json has loaded (same size before and after). */
function livePanel(): string {
  return `
    <section class="a11y-live panel rv" aria-labelledby="a11y-live-title" data-a11y-live>
      <h2 class="a11y-live__title" id="a11y-live-title">${ui('a11y.live')}</h2>
      <p class="a11y-live__score"><span class="a11y-live__value" data-a11y-score>—</span><span class="a11y-live__label">${ui('a11y.passed')}</span></p>
      <p class="a11y-live__meta" data-a11y-meta>WCAG 2.2 A + AA</p>
      <a class="link" href="../report/">${ui('a11y.report')}${icons.arrow}</a>
    </section>`;
}

function part(s: StatementSection, i: number): string {
  const id = `a11y-part-${i}`;
  return `
    <section class="statement__part rv" aria-labelledby="${id}">
      <h2 class="subhead" id="${id}">${tx(s.title)}</h2>
      ${(s.paragraphs ?? []).map((p) => `<p>${tx(p)}</p>`).join('')}
      ${s.list ? txList(s.list, 'statement__list') : ''}
      ${s.contact ? `<p><a class="btn" href="../#contact">${ui('hero.ctaContact')}</a></p>` : ''}
    </section>`;
}

/**
 * The accessibility statement (accessibility/): the latest automated checks, then the statement itself. Written into
 * the page while building (vite.config.ts), so it can be read without JavaScript; src/pages/accessibility.ts fills in
 * the checks.
 */
export function renderStatement(): string {
  return `${head()}
    <div class="statement">
      ${livePanel()}
      ${statement.sections.map(part).join('')}
      <p class="statement__dates rv">${ui('a11y.prepared')} ${date(statement.prepared)} · ${ui('a11y.reviewed')} ${date(statement.reviewed)}</p>
    </div>`;
}
