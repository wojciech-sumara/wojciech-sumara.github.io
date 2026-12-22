import { tech, type PipelineStage, type TechCard, type TechSection, type TestedDevice } from '../content/tech';
import type { Lang, Text } from '../content/types';
import { delay, esc, ext, icons, tx, txList, ui } from './html';

/**
 * "Under the hood" (tech/), from src/content/tech.ts. Written into the page while building (vite.config.ts), so it
 * can be read without JavaScript; src/pages/tech.ts brings it to life: the pipeline builds itself from particles
 * (src/tech/pipeline.ts) and the numbers of the latest test run arrive from report/results.json.
 */

/** The latest Vitest run (.vitest/results.json, written by npm test before the build), or null without one. */
export interface UnitRun {
  total: number;
  passed: number;
  files: number;
}

const perLang = (html: (lang: Lang) => string) => `<span data-l="en">${html('en')}</span><span data-l="pl">${html('pl')}</span>`;
const say = (v: Text, lang: Lang) => (typeof v === 'string' ? v : v[lang]);

const svg = (body: string, view = '0 0 24 24') =>
  `<svg class="icon" viewBox="${view}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** The icons of the pipeline's stages (their strokes draw in when a node has gathered: pathLength 1). */
const STAGE_ICONS: Record<PipelineStage['icon'], string> = {
  trigger: '<path pathLength="1" d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/>',
  checks: '<path pathLength="1" d="M4 6h10M4 12h7M4 18h5"/><path pathLength="1" d="m13.5 16 2.5 2.5 5-5.5"/>',
  unit: '<path pathLength="1" d="M9 3h6M10 3v6l-5.4 9.4A1.7 1.7 0 0 0 6.1 21h11.8a1.7 1.7 0 0 0 1.5-2.6L14 9V3"/><path pathLength="1" d="M7.4 15h9.2"/>',
  build: '<path pathLength="1" d="M12 2.8 20 7v10l-8 4.2L4 17V7z"/><path pathLength="1" d="m4 7 8 4.2L20 7M12 11.2v10"/>',
  e2e: '<path pathLength="1" d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 9h18"/><path pathLength="1" d="m9 14.5 2 2 4-4"/>',
  speed: '<path pathLength="1" d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path pathLength="1" d="m12 13 3.5-4"/>',
  deploy: '<path pathLength="1" d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 10.4 3.8 3.8 0 0 1 17.5 18"/><path pathLength="1" d="M12 12v8M9 15l3-3 3 3"/>',
};

/** Outlines of the emulated devices, drawn stroke by stroke when they scroll in. */
const DEVICE_ART: Record<TestedDevice['kind'], string> = {
  desktop:
    '<path class="device__frame" pathLength="1" d="M16 8h88a4 4 0 0 1 4 4v48a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z"/>' +
    '<path class="device__frame" pathLength="1" d="M52 64v8M68 64v8M42 74h36"/>' +
    '<path class="device__ui" pathLength="1" d="M22 18h30M22 27h76M22 35h60M22 43h68M22 51h40"/>',
  phone:
    '<path class="device__frame" pathLength="1" d="M48 4h24a6 6 0 0 1 6 6v60a6 6 0 0 1-6 6H48a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6z"/>' +
    '<path class="device__frame" pathLength="1" d="M55 10h10"/>' +
    '<path class="device__ui" pathLength="1" d="M48 20h14M48 28h24M48 35h20M48 42h24M48 49h16M48 56h22"/>',
};

const link = (l: { label: Text; href: string; external?: boolean }) =>
  l.external ? ext(l.href, `${tx(l.label)}${icons.external}`) : `<a class="link" href="${esc(l.href)}">${tx(l.label)}${icons.arrow}</a>`;

const links = (list?: Array<{ label: Text; href: string; external?: boolean }>) =>
  list?.length ? `<ul class="tech-links rv">${list.map((l) => `<li>${link(l)}</li>`).join('')}</ul>` : '';

/** A part's heading: its number, its title (decoded when it scrolls in) and a rule that draws itself. */
const head = (n: number, id: string, title: Text) => `
      <header class="section__head rv">
        <span class="section__index">${String(n).padStart(2, '0')}</span>
        <h2 class="section__title" id="tech-${id}-title" data-decode>${tx(title)}</h2>
        <span class="section__rule" aria-hidden="true"></span>
      </header>`;

const part = (n: number, id: string, title: Text, body: string, cls = '') => `
    <section class="tech-part${cls ? ` ${cls}` : ''}" id="${id}" aria-labelledby="tech-${id}-title">
      ${head(n, id, title)}
      ${body}
    </section>`;

const lead = (text: Text) => `<p class="tech-part__lead rv">${tx(text)}</p>`;

function cards(list: TechCard[], cls = ''): string {
  return `<ul class="tech-cards${cls ? ` ${cls}` : ''}">${list
    .map(
      (c, i) => `
        <li class="tech-card panel rv" ${delay(i % 4, 90)} data-tilt>
          <span class="tech-card__glare" aria-hidden="true"></span>
          <span class="tech-card__scan" aria-hidden="true"></span>
          <h3 class="tech-card__title">${tx(c.title)}</h3>
          <p class="tech-card__text">${tx(c.text)}</p>
          ${c.tag ? `<span class="tech-card__tag">${tx(c.tag)}</span>` : ''}
        </li>`,
    )
    .join('')}</ul>`;
}

/** A part with a list and optional tiles. */
const plain = (n: number, s: TechSection, aside = '') =>
  part(
    n,
    s.id,
    s.title,
    `${lead(s.lead)}
      <div class="tech-split${aside ? '' : ' tech-split--single'}">
        <div class="tech-split__main rv">${s.list ? txList(s.list, 'tech-list') : ''}</div>
        ${aside}
      </div>
      ${s.cards ? cards(s.cards) : ''}
      ${links(s.links)}`,
  );

function head1(): string {
  return `
    <header class="page__head">
      <p class="page__kicker rv">${ui('tech.kicker')}</p>
      <h1 class="page__title rv"><span data-decode>${ui('nav.tech')}</span></h1>
      <p class="page__lead rv">${tx(tech.lead)}</p>
    </header>`;
}

function stats(unit: UnitRun | null): string {
  const s = tech.stats;
  const stat = (value: string, label: Text, attrs: string, i: number) =>
    `<li class="stat tech-stat rv" ${delay(i, 90)}><span class="stat__value"><span ${attrs}>${value}</span></span><span class="stat__label">${tx(label)}</span></li>`;
  return `
    <ul class="tech-stats">
      ${stat('—', s.e2e, 'data-tests-total', 0)}
      ${stat(unit ? String(unit.total) : '—', s.unit, unit ? `data-count="${unit.total}" data-unit-total` : 'data-unit-total', 1)}
      ${stat(String(s.engines.value), s.engines.label, `data-count="${s.engines.value}"`, 2)}
      ${stat(String(s.devices.value), s.devices.label, `data-count="${s.devices.value}"`, 3)}
      ${stat(String(s.cost.value), s.cost.label, '', 4)}
    </ul>`;
}

const PARTS = [tech.pipeline, tech.stack, tech.core, tech.tests, tech.devices, tech.form, tech.security, tech.privacy, tech.seo, tech.extras, tech.lost];

function contents(): string {
  return `
    <nav class="tech-toc rv" aria-labelledby="tech-toc-title" data-toc>
      <p class="tech-toc__title" id="tech-toc-title">${tx(tech.contents)}</p>
      <ol class="tech-toc__list">${PARTS.map((p, i) => `<li><a href="#${p.id}"><span class="tech-toc__n">${String(i + 1).padStart(2, '0')}</span>${tx(p.title)}</a></li>`).join('')}</ol>
    </nav>`;
}

function pipeline(n: number): string {
  const p = tech.pipeline;
  const stages = p.stages
    .map(
      (s, i) => `
          <li class="pipeline__stage" data-stage="${i}">
            <span class="pipeline__node" aria-hidden="true">${svg(STAGE_ICONS[s.icon])}</span>
            <span class="pipeline__body">
              <span class="pipeline__step">${String(i + 1).padStart(2, '0')}</span>
              <span class="pipeline__name">${tx(s.name)}</span>
              <span class="pipeline__detail">${tx(s.detail)}</span>
            </span>
          </li>`,
    )
    .join('');
  return part(
    n,
    p.id,
    p.title,
    `${lead(p.lead)}
      <div class="pipeline" data-pipeline>
        <canvas class="pipeline__canvas" aria-hidden="true" data-pipeline-canvas></canvas>
        <ol class="pipeline__stages">${stages}</ol>
      </div>`,
  );
}

function core(n: number): string {
  const art = `
        <div class="mini-core rv" aria-hidden="true" data-mini-core>
          <canvas class="mini-core__canvas" data-mini-core-canvas></canvas>
          <span class="mini-core__halo"></span>
          <span class="mini-core__ring mini-core__ring--a"></span>
          <span class="mini-core__ring mini-core__ring--b"></span>
          <span class="mini-core__ring mini-core__ring--c"></span>
          <span class="mini-core__dial"></span>
          <span class="mini-core__eye"></span>
        </div>`;
  return plain(n, tech.core, art);
}

function unitLine(unit: UnitRun | null): string {
  if (!unit) return `<span class="unit-strip__line">${tx(tech.tests.unitPending)}</span>`;
  return `<span class="unit-strip__line">${perLang(
    (lang) => `${unit.passed}/${unit.total} ${esc(say(tech.tests.passed, lang))} · ${lang === 'pl' ? `${esc(say(tech.tests.files, lang))}: ${unit.files}` : `${unit.files} ${esc(say(tech.tests.files, lang))}`}`,
  )}</span>`;
}

function tests(n: number, unit: UnitRun | null): string {
  const t = tech.tests;
  const areas = (Object.keys(t.areas) as Array<keyof typeof t.areas>)
    .map(
      (key, i) => `
          <li class="area rv" data-area="${key}" ${delay(i, 90)}>
            <span class="area__top"><span class="area__name">${tx(t.areas[key].name)}</span><span class="area__count" data-area-count>—</span></span>
            <span class="bar area__bar"><span class="bar__fill" style="--v:0"></span></span>
            <span class="area__text">${tx(t.areas[key].text)}</span>
          </li>`,
    )
    .join('');
  return part(
    n,
    t.id,
    t.title,
    `${lead(t.lead)}
      <div class="tests-board" data-tests-board>
        <div class="tests-board__gauge panel rv">
          <div class="gauge" style="--p:0">
            <svg class="gauge__svg" viewBox="0 0 120 120" aria-hidden="true">
              <path class="gauge__track" d="M60 8a52 52 0 1 1 0 104a52 52 0 1 1 0-104"/>
              <path class="gauge__ticks" d="M60 2v8M118 60h-8M60 118v-8M2 60h8"/>
              <path class="gauge__fill" pathLength="100" d="M60 8a52 52 0 1 1 0 104a52 52 0 1 1 0-104"/>
            </svg>
            <span class="gauge__value"><span data-tests-passed>—</span><span class="gauge__total" data-tests-of></span></span>
          </div>
          <p class="gauge__label">${tx(t.gauge)}</p>
          <p class="tests-board__meta" data-tests-meta>${tx(t.pending)}</p>
          <template data-run-label>${tx(t.run)}</template>
        </div>
        <ul class="tests-board__areas">${areas}</ul>
      </div>
      <div class="unit-strip panel rv" data-unit>
        <span class="unit-strip__value"${unit ? ` data-count="${unit.total}"` : ''}>${unit ? unit.total : '—'}</span>
        <span class="unit-strip__body">
          <span class="unit-strip__name">${tx(t.unit.name)} · Vitest</span>
          ${unitLine(unit)}
          <span class="unit-strip__text">${tx(t.unit.text)}</span>
        </span>
      </div>
      ${links(t.links)}`,
  );
}

function devices(n: number): string {
  const d = tech.devices;
  const list = d.list
    .map(
      (x, i) => `
        <li class="device device--${x.kind} rv" ${delay(i, 140)} data-device="${esc(x.name)}">
          <svg class="device__art" viewBox="0 0 120 80" aria-hidden="true">${DEVICE_ART[x.kind]}</svg>
          <span class="device__name">${esc(x.name)}</span>
          <span class="device__engine" data-engine>${esc(x.engine)}</span>
          <span class="device__meta"><span data-viewport>${esc(x.viewport)}</span>${x.touch ? ` · ${tx(d.touch)}` : ''}</span>
        </li>`,
    )
    .join('');
  return part(n, d.id, d.title, `${lead(d.lead)}<ul class="devices">${list}</ul>`);
}

function form(n: number): string {
  const f = tech.formFlow;
  const steps = f.steps.map((s) => `<span class="flow__node">${tx(s)}</span>`);
  const flow = `
        <div class="flow-box panel rv">
          <div class="flow" aria-hidden="true">${steps.join('<span class="flow__line"><span class="flow__dot"></span></span>')}</div>
          <p class="flow__quota"><span class="flow__limit" data-count="${f.limit}">${f.limit}</span> ${tx(f.quota)}</p>
        </div>`;
  return plain(n, tech.form, flow);
}

function security(n: number): string {
  const s = tech.security;
  return part(n, s.id, s.title, `${lead(s.lead)}${cards(s.cards ?? [], 'tech-cards--layers')}${links(s.links)}`);
}

function extras(n: number): string {
  const s = tech.extras;
  return part(n, s.id, s.title, `${lead(s.lead)}${cards(s.cards ?? [])}${links(s.links)}`);
}

function lost(n: number): string {
  const l = tech.lost;
  const address = l.href.replace(/^\.\.\//, '/');
  return part(
    n,
    l.id,
    l.title,
    `<div class="lost-card panel rv">
        <div class="mini-radar" aria-hidden="true"><span class="mini-radar__sweep"></span><span class="mini-radar__blip"></span><span class="mini-radar__blip mini-radar__blip--b"></span></div>
        <div class="lost-card__body">
          <p class="tech-part__lead">${tx(l.lead)}</p>
          <p class="lost-card__address"><span class="glitch" data-text="${esc(address)}">${esc(address)}</span></p>
          <a class="btn btn--primary" href="${esc(l.href)}" data-lost-link>${tx(l.link)}${icons.arrow}</a>
        </div>
      </div>`,
  );
}

/** The whole page. `unit`: the latest unit test run, read while building (null without one). */
export function renderTech(unit: UnitRun | null): string {
  let n = 0;
  return `${head1()}
    ${stats(unit)}
    ${contents()}
    <div class="tech">
      ${pipeline(++n)}
      ${part(++n, tech.stack.id, tech.stack.title, `${lead(tech.stack.lead)}${cards(tech.stack.cards ?? [])}`)}
      ${core(++n)}
      ${tests(++n, unit)}
      ${devices(++n)}
      ${form(++n)}
      ${security(++n)}
      ${plain(++n, tech.privacy)}
      ${plain(++n, tech.seo)}
      ${extras(++n)}
      ${lost(++n)}
    </div>`;
}
