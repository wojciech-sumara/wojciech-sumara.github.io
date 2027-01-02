import { about, skills } from '../content/about';
import { agentLog, aiQa } from '../content/aiQa';
import { experience } from '../content/experience';
import { profile } from '../content/profile';
import { security, terminalScript, type Course } from '../content/security';
import { texts } from '../content/texts';
import type { LList } from '../content/types';
import { TERMINAL_EXTRAS, TERMINAL_HELP, type TerminalCommand } from '../terminal/help';
import { delay, esc, icons, sectionHead, tx, ui } from './html';
import { timeline } from './timeline';

function paragraphs(v: LList): string {
  const block = (items: string[], lang: string) =>
    `<div data-l="${lang}">${items.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`;
  return block(v.en, 'en') + block(v.pl, 'pl');
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function renderAbout(index: number): string {
  const photo = profile.photo
    ? `<img src="${esc(profile.photo)}" alt="${esc(profile.name)}" width="320" height="380" loading="lazy" />`
    : `<div class="id-card__placeholder" aria-hidden="true">${esc(initials(profile.name))}</div>`;

  const fields = about.idCard
    .map((f, i) => `<div class="id-card__row rv" ${delay(i, 80, 250)}><dt>${tx(f.label)}</dt><dd>${tx(f.value)}</dd></div>`)
    .join('');

  const stats = about.stats
    .map(
      (s, i) => `
      <div class="stat rv" ${delay(i, 110)}>
        <span class="stat__value"><span data-count="${s.value}">${s.value}</span>${esc(s.suffix ?? '')}</span>
        <span class="stat__label">${tx(s.label)}</span>
      </div>`,
    )
    .join('');

  const groups = skills
    .map(
      (g, gi) => `
      <div class="skill-group panel rv" ${delay(gi, 90)}>
        <h4 class="skill-group__title">${tx(g.title)}</h4>
        <ul class="chips">${g.items.map((s, i) => `<li class="chip rv" ${delay(i, 45, 200 + gi * 90)}>${tx(s)}</li>`).join('')}</ul>
      </div>`,
    )
    .join('');

  return `
  <section class="section" id="about">
    ${sectionHead(index, 'sec.about')}
    <div class="about">
      <aside class="id-card panel rv">
        <div class="id-card__head"><span>${ui('about.id')}</span><span class="id-card__code">ID·0001</span></div>
        <div class="id-card__photo">
          ${photo}
          <span class="id-card__ring" aria-hidden="true"></span>
          <span class="id-card__scan" aria-hidden="true"></span>
        </div>
        <dl class="id-card__fields">${fields}</dl>
        <div class="id-card__barcode" aria-hidden="true"></div>
      </aside>
      <div class="about__main">
        <div class="about__bio rv">${paragraphs(about.bio)}</div>
        <div class="stats">${stats}</div>
        <h3 class="subhead rv">${ui('about.skills')}</h3>
        <div class="skills">${groups}</div>
      </div>
    </div>
  </section>`;
}

export function renderExperience(index: number): string {
  const entries = experience.map((j) => ({
    title: j.role,
    org: j.company,
    meta: j.place ? tx(j.place) : undefined,
    period: j.period,
    points: j.points,
    tags: j.tags,
  }));

  return `
  <section class="section" id="experience">
    ${sectionHead(index, 'sec.experience')}
    ${timeline(entries)}
  </section>`;
}

const STATUS_KEY = { done: 'status.done', progress: 'status.progress', planned: 'status.planned' } as const;

function course(c: Course, i: number): string {
  const value = c.status === 'done' ? 1 : c.status === 'planned' ? 0 : (c.progress ?? 0) / 100;
  return `
    <li class="course panel rv" data-status="${c.status}" ${delay(i, 90)}>
      <div class="course__top">
        <span class="course__status">${ui(STATUS_KEY[c.status])}</span>
        <span class="course__provider">${esc(c.provider)}${c.year ? ` · ${esc(c.year)}` : ''}</span>
      </div>
      <p class="course__name">${tx(c.name)}</p>
      <span class="bar"><span class="bar__fill" style="--v:${value}"></span></span>
    </li>`;
}

/** The "i" button of the terminal and its list of commands (shown on hover, focus or tap). */
function terminalHelp(): string {
  const items = (list: TerminalCommand[]) =>
    list
      .map(
        ({ cmd, args, desc }) => `
          <li><button type="button" class="term-help__cmd" data-term-run="${cmd}"><code>${esc(args ? `${cmd} ${args}` : cmd)}</code></button><span class="term-help__desc">${tx(desc)}</span></li>`,
      )
      .join('');
  return `
      <div class="term-help" data-term-help>
        <button type="button" class="term-help__btn" data-term-help-btn aria-expanded="false" aria-controls="term-help">
          <span aria-hidden="true">i</span><span class="sr-only">${ui('term.info')}</span>
        </button>
        <div class="term-help__pop" id="term-help">
          <p class="term-help__title">${ui('term.info')}</p>
          <ul class="term-help__list">${items(TERMINAL_HELP)}
          </ul>
          <p class="term-help__title term-help__title--extra">${ui('term.extra')}</p>
          <ul class="term-help__list">${items(TERMINAL_EXTRAS)}
          </ul>
          <p class="term-help__foot">${ui('term.run')}</p>
        </div>
      </div>`;
}

/**
 * "AI and AI agents in testing": built like the Cybersecurity section (focus areas, the learning path, a link), with
 * an agent's log in place of the terminal. Its lines type themselves in once it scrolls into view (CSS, career.css).
 */
export function renderAiQa(index: number): string {
  const focus = aiQa.focus.map((f, i) => `<li class="chip chip--ai rv" ${delay(i, 50, 150)}>${tx(f)}</li>`).join('');
  // when each line starts and how long it types (s): a pause after each one, a longer one after an action
  let at = 0.4;
  const lines = agentLog
    .map(({ step, text }) => {
      const typing = 0.15 + text.length * 0.012;
      const start = at;
      at += typing + (step === 'act' ? 0.55 : 0.35);
      return { step, text, start, typing };
    })
    .map(
      ({ step, text, start, typing }) => `
            <li class="agent-log__line agent-log__line--${step}" style="--at: ${start.toFixed(2)}s; --typing: ${typing.toFixed(2)}s">
              <span class="agent-log__step">${step === 'run' ? '$' : step === 'done' ? 'OK' : step}</span>
              <span class="agent-log__text">${esc(text)}</span>
            </li>`,
    )
    .join('');

  return `
  <section class="section section--aiqa" id="ai-qa">
    ${sectionHead(index, 'sec.aiqa')}
    <div class="aiqa">
      <div class="aiqa__info">
        <p class="aiqa__intro rv">${tx(aiQa.intro)}</p>
        <h3 class="subhead rv">${ui('aiqa.focus')}</h3>
        <ul class="chips">${focus}</ul>
        <h3 class="subhead rv">${ui('aiqa.path')}</h3>
        <ul class="courses">${aiQa.courses.map(course).join('')}</ul>
        <a class="notes-cta panel rv" href="ai/">
          <span class="notes-cta__icon" aria-hidden="true">${icons.neural}</span>
          <span class="notes-cta__body">
            <span class="notes-cta__title">${ui('aiqa.pageTitle')}</span>
            <span class="notes-cta__text">${ui('aiqa.pageText')}</span>
          </span>
          <span class="notes-cta__go" aria-hidden="true">${icons.arrow}</span>
        </a>
      </div>
      <div class="terminal agent-log panel rv" data-agent-log>
        <div class="terminal__bar">
          <span class="terminal__dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="terminal__title">qa-agent — zsh</span>
          <span class="agent-log__live" aria-hidden="true">agent</span>
        </div>
        <ol class="agent-log__lines">${lines}
        </ol>
      </div>
    </div>
  </section>`;
}

export function renderSecurity(index: number): string {
  const focus = security.focus.map((f, i) => `<li class="chip chip--sec rv" ${delay(i, 50, 150)}>${tx(f)}</li>`).join('');

  return `
  <section class="section section--security" id="security">
    ${sectionHead(index, 'sec.security')}
    <div class="security">
      <div class="security__info">
        <p class="security__intro rv">${tx(security.intro)}</p>
        <h3 class="subhead rv">${ui('security.focus')}</h3>
        <ul class="chips">${focus}</ul>
        <h3 class="subhead rv">${ui('security.path')}</h3>
        <ul class="courses">${security.courses.map(course).join('')}</ul>
        <a class="notes-cta panel rv" href="log/">
          <span class="notes-cta__icon" aria-hidden="true">${icons.notes}</span>
          <span class="notes-cta__body">
            <span class="notes-cta__title">${ui('security.notesTitle')}</span>
            <span class="notes-cta__text">${ui('security.notesText')}</span>
          </span>
          <span class="notes-cta__go" aria-hidden="true">${icons.arrow}</span>
        </a>
      </div>
      <div class="terminal panel rv" data-terminal>
        <div class="terminal__bar">
          <span class="terminal__dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="terminal__title">sec-check — zsh</span>
          ${terminalHelp()}
        </div>
        <div class="terminal__screen" data-terminal-screen>
          <pre class="terminal__body" aria-hidden="true"><code data-terminal-out></code><span class="terminal__caret"></span></pre>
          <noscript><p class="terminal__noscript">${ui('noscript.terminal')}</p></noscript>
          <div class="terminal__log" data-terminal-log role="log" aria-live="polite"></div>
          <form class="terminal__prompt" data-terminal-form hidden>
            <span class="t-ps1" aria-hidden="true">$</span>
            <input class="terminal__input" data-terminal-input type="text" placeholder=" " maxlength="120"
              autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send"
              aria-label="${esc(texts.en['term.input'])}" />
            <span class="terminal__ghost" aria-hidden="true"></span>
          </form>
          <p class="terminal__hint" data-terminal-hint hidden>${ui('term.hint')}</p>
        </div>
        <p class="sr-only">${esc(terminalScript.join(' '))}</p>
      </div>
    </div>
  </section>`;
}
