import { initShell } from '../shell/shell';
import '../styles/sections.css';
import '../styles/notes.css';

import { texts } from '../content/texts';
import type { Lang } from '../content/types';
import { initReveal } from '../fx/reveal';
import { getLang, onLangChange, t } from '../i18n';
import { renderMarkdown } from '../notes/markdown';
import { both, formatDate, publishedNotes, titleHtml, type Note, type NoteVersion } from '../notes/notes';
import { delay, esc, icons, ui } from '../render/html';

/** The learning log: the list of notes (log/) and one note (log/?note=<slug>), without reloading the page. */
const root = document.querySelector<HTMLElement>('[data-notes]');
const notes = publishedNotes();
const other = (lang: Lang): Lang => (lang === 'en' ? 'pl' : 'en');
/** The version in a language, or the other one when it is missing. */
const pick = (note: Note, lang: Lang) => (note.versions[lang] ?? note.versions[other(lang)]) as NoteVersion;
/** HTML for each language; CSS shows the current one. */
const perLang = (html: (lang: Lang) => string) => `<span data-l="en">${html('en')}</span><span data-l="pl">${html('pl')}</span>`;
/** The only language of a note written in one language, otherwise null. */
const onlyLang = (note: Note): Lang | null => (note.versions.en && note.versions.pl ? null : note.versions.en ? 'en' : 'pl');

const dateHtml = (date: string) =>
  date ? `<time datetime="${esc(date)}">${perLang((lang) => esc(formatDate(date, lang)))}</time>` : '';
const minutesHtml = (note: Note) => perLang((lang) => `${pick(note, lang).minutes} ${esc(texts[lang]['notes.min'])}`);
const draftHtml = (note: Note) =>
  Object.values(note.versions).some((v) => v?.draft) ? `<span class="note-badge note-badge--draft">${ui('notes.draft')}</span>` : '';

// ---------------------------------------------------------------- list

function card(note: Note, i: number): string {
  const only = onlyLang(note);
  return `
    <li class="note-grid__item rv" data-tags="${esc(note.tags.join(' '))}" ${delay(i % 6, 80)}>
      <a class="note-card panel" href="?note=${encodeURIComponent(note.slug)}" data-note-link>
        <span class="note-card__meta">
          ${dateHtml(note.date)}<span>${minutesHtml(note)}</span>
          ${only ? `<span class="note-badge" data-l="${other(only)}">${only.toUpperCase()}</span>` : ''}${draftHtml(note)}
        </span>
        <h2 class="note-card__title">${both(note, 'title')}</h2>
        <p class="note-card__summary">${both(note, 'summary')}</p>
        ${note.tags.length ? `<ul class="tags">${note.tags.map((tag) => `<li>${esc(tag)}</li>`).join('')}</ul>` : ''}
        <span class="note-card__go">${ui('notes.read')}${icons.arrow}</span>
      </a>
    </li>`;
}

function renderList(): string {
  const tags = [...new Set(notes.flatMap((n) => n.tags))].sort();
  const filter = tags.length
    ? `
    <div class="note-filter rv" role="group" aria-labelledby="note-topics">
      <span class="note-filter__label" id="note-topics">${ui('notes.topics')}</span>
      ${['', ...tags]
        .map((tag) => `<button type="button" class="chip note-chip" data-tag="${esc(tag)}" aria-pressed="false">${tag ? `#${esc(tag)}` : ui('notes.all')}</button>`)
        .join('')}
    </div>`
    : '';

  return `
    <header class="page__head">
      <p class="page__kicker rv">${ui('notes.kicker')}</p>
      <h1 class="page__title rv" tabindex="-1" data-page-title><span data-decode>${ui('notes.title')}</span></h1>
      <p class="page__lead rv">${ui('notes.lead')}</p>
    </header>
    ${
      notes.length
        ? `${filter}
    <ul class="note-grid">${notes.map(card).join('')}</ul>
    <p class="note-empty" data-note-none hidden>${ui('notes.none')}</p>`
        : `<p class="note-empty panel rv">${ui('notes.empty')}</p>`
    }`;
}

/** Shows only the notes with a tag ('' = all) and keeps it in the address (?tag=…). */
function applyFilter(tag: string): void {
  if (!root) return;
  let shown = 0;
  root.querySelectorAll<HTMLElement>('[data-tags]').forEach((item) => {
    const match = !tag || (item.dataset.tags ?? '').split(' ').includes(tag);
    item.hidden = !match;
    if (match) shown++;
  });
  root.querySelectorAll<HTMLButtonElement>('[data-tag]').forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.tag === tag)));
  const none = root.querySelector<HTMLElement>('[data-note-none]');
  if (none) none.hidden = shown > 0;
}

// ---------------------------------------------------------------- one note

function article(note: Note, lang: Lang, dual: boolean): string {
  const v = note.versions[lang] as NoteVersion;
  const only = onlyLang(note);
  const notice =
    only === 'pl'
      ? `<p class="note__notice" data-l="en">${esc(texts.en['notes.onlyPl'])}</p>`
      : only === 'en'
        ? `<p class="note__notice" data-l="pl">${esc(texts.pl['notes.onlyEn'])}</p>`
        : '';
  return `
    <article class="note" lang="${lang}"${dual ? ` data-l="${lang}"` : ''}>
      ${notice}
      <header class="note__head">
        <p class="note__meta">${dateHtml(note.date)}<span>${v.minutes} ${esc(texts[lang]['notes.min'])}</span>${draftHtml(note)}</p>
        <h1 class="note__title rv" tabindex="-1" data-page-title>${esc(v.title)}</h1>
        ${v.summary ? `<p class="note__summary rv">${esc(v.summary)}</p>` : ''}
        ${note.tags.length ? `<ul class="tags">${note.tags.map((tag) => `<li>${esc(tag)}</li>`).join('')}</ul>` : ''}
      </header>
      <div class="prose">${renderMarkdown(v.body)}</div>
    </article>`;
}

function renderNote(slug: string): string {
  const back = `<a class="note-back link" href="./" data-note-link>${icons.back}${ui('notes.back')}</a>`;
  const i = notes.findIndex((n) => n.slug === slug);
  const note = notes[i];
  if (!note) {
    return `${back}
    <div class="note-missing panel">
      <p class="page__kicker">404</p>
      <h1 class="note__title" tabindex="-1" data-page-title>${ui('notes.missing')}</h1>
    </div>`;
  }

  const { en, pl } = note.versions;
  const body = en && pl ? article(note, 'en', true) + article(note, 'pl', true) : article(note, en ? 'en' : 'pl', false);
  const older = notes[i + 1];
  const newer = notes[i - 1];
  const pager = (n: Note | undefined, label: string, cls: string) =>
    n
      ? `<a class="note-pager__link panel ${cls}" href="?note=${encodeURIComponent(n.slug)}" data-note-link>
          <span class="note-pager__dir">${label}</span><span class="note-pager__title">${titleHtml(n)}</span></a>`
      : '<span></span>';

  return `${back}${body}
    <nav class="note-pager">
      ${pager(older, `${icons.back}${ui('notes.older')}`, 'note-pager__link--older')}
      ${pager(newer, `${ui('notes.newer')}${icons.arrow}`, 'note-pager__link--newer')}
    </nav>`;
}

// ---------------------------------------------------------------- page

const currentSlug = () => new URLSearchParams(location.search).get('note');

function updateTitle(): void {
  const slug = currentSlug();
  const note = slug ? notes.find((n) => n.slug === slug) : undefined;
  const parts = note ? [pick(note, getLang()).title, t('notes.title')] : [t('notes.title')];
  document.title = [...parts, 'Wojciech Sumara'].join(' · ');
}

function render(): void {
  if (!root) return;
  const slug = currentSlug();
  root.innerHTML = slug !== null ? renderNote(slug) : renderList();
  root.dataset.view = slug !== null ? 'note' : 'list';
  if (slug === null) applyFilter(new URLSearchParams(location.search).get('tag') ?? '');
  initReveal(root);
  updateTitle();
}

/** After moving to another view: the visible heading gets the focus (screen readers announce it). */
function focusTitle(): void {
  const title = [...(root?.querySelectorAll<HTMLElement>('[data-page-title]') ?? [])].find((el) => el.offsetParent !== null);
  title?.focus({ preventScroll: true });
}

root?.addEventListener('click', async (e) => {
  const target = e.target as Element;

  const link = target.closest<HTMLAnchorElement>('a[data-note-link]');
  if (link) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e as MouseEvent).button !== 0) return; // new tab etc.
    e.preventDefault();
    history.pushState(null, '', link.href);
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    focusTitle();
    return;
  }

  const chip = target.closest<HTMLButtonElement>('[data-tag]');
  if (chip) {
    const tag = chip.dataset.tag ?? '';
    const url = new URL(location.href);
    if (tag) url.searchParams.set('tag', tag);
    else url.searchParams.delete('tag');
    history.replaceState(null, '', url);
    applyFilter(tag);
    return;
  }

  const copy = target.closest<HTMLButtonElement>('[data-code-copy]');
  if (copy) {
    const code = copy.closest('.code')?.querySelector('code')?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      return;
    }
    const label = copy.querySelector<HTMLElement>('[data-copy-label]');
    if (!label) return;
    label.innerHTML = ui('contact.copied');
    copy.classList.add('is-done');
    window.setTimeout(() => {
      label.innerHTML = ui('contact.copy');
      copy.classList.remove('is-done');
    }, 1800);
  }
});

window.addEventListener('popstate', render);
onLangChange(updateTitle);

render();
initShell('log');
