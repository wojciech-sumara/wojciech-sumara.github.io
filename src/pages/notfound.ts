import { initShell } from '../shell/shell';
import '../styles/lost.css';

import type { TextKey } from '../content/texts';
import { onLangChange, t } from '../i18n';
import { esc, tx, ui } from '../render/html';

/**
 * The 404 page ("signal lost"). GitHub Pages serves 404.html for every missing address,
 * at any depth, so the page carries <base href="/"> (see 404.html).
 */

// with <base href="/"> a link like "#main" would lead to the home page: keep in-page links on this page
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
  a.href = `${location.pathname}${location.search}${a.getAttribute('href')}`;
});

// the address that was requested (shown as text, never as HTML)
let requested = location.pathname + location.search;
try {
  requested = decodeURI(requested);
} catch {
  /* keep it encoded */
}
if (requested.length > 90) requested = `${requested.slice(0, 87)}…`;
const pathEl = document.querySelector<HTMLElement>('[data-lost-path]');
if (pathEl) pathEl.textContent = requested;

// "did you mean …?": a part of the address that names a section or a page
const GUESSES: Array<[RegExp, string, TextKey]> = [
  [/about|o-?mnie/i, './#about', 'nav.about'],
  [/exp|career|praca|doswiad/i, './#experience', 'nav.experience'],
  [/project|projekt|portfolio/i, './#projects', 'nav.projects'],
  [/cert|course|kurs/i, './#certificates', 'nav.certificates'],
  [/goal|plan|cel/i, './#goals', 'nav.goals'],
  [/secur|bezpiecz|sekurak|hack/i, './#security', 'nav.security'],
  [/note|notat|log|dziennik|blog|writeup/i, './log/', 'nav.log'],
  [/contact|kontakt|mail/i, './#contact', 'nav.contact'],
  [/report|raport|test/i, './report/', 'report.title'],
  [/\bai\b|neural|neuron|agent|llm|gpt|siec|sieć|model/i, './ai/', 'nav.ai'],
  [/tech|stack|hood|maska|pipeline|ci-?cd/i, './tech/', 'nav.tech'],
];
const guesses = GUESSES.filter(([pattern]) => pattern.test(location.pathname)).slice(0, 2);
const suggest = document.querySelector<HTMLElement>('[data-lost-suggest]');
const suggestLinks = suggest?.querySelector<HTMLElement>('[data-lost-links]');
if (suggest && suggestLinks && guesses.length) {
  suggestLinks.innerHTML = guesses.map(([, href, key]) => `<a class="link" href="${href}">${ui(key)}</a>`).join(' · ');
  suggest.hidden = false;
}

// the "trace" log under the title
const log = document.querySelector<HTMLElement>('[data-lost-log]');
if (log) {
  const target = esc(`${location.host || 'localhost'}${requested}`);
  log.innerHTML = [
    `<span class="t-cmd">$ trace --target "${target}"</span>`,
    `<span class="t-log">[*] ${ui('lost.trace')} ........ <span class="t-err">${ui('lost.noReply')}</span></span>`,
    `<span class="t-err">[!] ${tx({ en: 'signal lost at sector 404', pl: 'utracono sygnał w sektorze 404' })}</span>`,
    `<span class="t-ok">[&gt;] ${ui('lost.advice')}</span>`,
  ]
    .map((line, i) => `<span class="lost__line" style="--i:${i}">${line}</span>`)
    .join('\n');
}

// the glitching title repeats its text in CSS (data-text), in the current language
const title = document.querySelector<HTMLElement>('[data-glitch]');
const update = () => {
  if (title) title.dataset.text = t('lost.title');
  document.title = `${t('lost.title')} · Wojciech Sumara`;
};
onLangChange(update);

initShell('lost');
update();
