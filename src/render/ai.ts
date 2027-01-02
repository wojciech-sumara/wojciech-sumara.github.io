import { ai, type AiCard, type AiEvent, type EventIcon } from '../content/ai';
import type { L, Lang, Text } from '../content/types';
import { modelText } from '../ai/corpus';
import { buildVocabulary, parameterCount, sentences } from '../ai/model';
import { network } from '../ai/network';
import { run } from '../ai/playground';
import { project, rotate } from '../tech/space';
import { MAP_POINTS, PLAY_LAYOUT } from '../ai/layout';
import { delay, esc, tx, txList } from './html';

/**
 * The AI page (ai/), from src/content/ai.ts. Written into the page while building (vite.config.ts), so everything
 * there is to read is there without JavaScript; src/pages/ai.ts brings it to life: the big bang (src/ai/bigBang.ts),
 * the timeline that lights up while scrolling, the network to try, the tokenizer, the mini model and the agent.
 * What works only with JavaScript carries data-needs-js (hidden without it, public/noscript.css).
 */

const perLang = (html: (lang: Lang) => string) => `<span data-l="en">${html('en')}</span><span data-l="pl">${html('pl')}</span>`;
const num = (n: number, lang: Lang) => n.toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB').replace(/\s/g, '\u202f');

const svg = (body: string) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** The timeline's icons. */
const EVENT_ICONS: Record<EventIcon, string> = {
  neuron: '<circle cx="12" cy="12" r="3.2"/><path d="M12 8.8V3M9.2 10.4 4.5 7.5M9.2 13.6 4.5 16.5M15 12h6"/><path d="m18.5 9.5 2.5 2.5-2.5 2.5"/>',
  question: '<path d="M9 9.2a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.8v.7"/><circle cx="12" cy="17.6" r=".4" fill="currentColor"/><circle cx="12" cy="12" r="9.5"/>',
  spark: '<path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.5 3.5M15.2 15.2l3.5 3.5M5.3 18.7l3.5-3.5M15.2 8.8l3.5-3.5"/>',
  perceptron: '<circle cx="5" cy="6" r="1.8"/><circle cx="5" cy="12" r="1.8"/><circle cx="5" cy="18" r="1.8"/><circle cx="18" cy="12" r="2.6"/><path d="M6.8 6.5 15.6 11M6.8 12h8.6M6.8 17.5l8.8-4.5"/>',
  chat: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  winter: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2"/>',
  backprop: '<path d="M3 8h14l-3-3M21 16H7l3 3"/>',
  chess: '<path d="M8 21h8M9 18h6l-1-6h-4zM10 12l-1.5-3h7L14 12M12 3v3M10.5 4.5h3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="9" cy="9.5" r="1.8"/><path d="m21 16-5-5-8 9"/>',
  go: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/><circle cx="9" cy="9" r="1.8" fill="currentColor"/><circle cx="15" cy="15" r="1.8"/>',
  attention: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/><path d="M6.4 11 10.8 6.2M6.6 12h10.8M13.2 6.2l4.4 4.8M6.4 13l4.4 4.8M13.2 17.8l4.4-4.8M12 6.6v10.8"/>',
  scale: '<path d="M4 20h16M6 20v-4M10 20v-7M14 20v-10M18 20V4"/>',
  multimodal: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  reason: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  agent: '<rect x="5" y="7" width="14" height="11" rx="2.5"/><path d="M12 7V4M9.5 11.5v1M14.5 11.5v1M9.5 15h5M3 11v3M21 11v3"/><circle cx="12" cy="3.2" r=".8"/>',
};

const head = (n: number, id: string, title: Text) => `
      <header class="section__head rv">
        <span class="section__index">${String(n).padStart(2, '0')}</span>
        <h2 class="section__title" id="ai-${id}-title" data-decode>${tx(title)}</h2>
        <span class="section__rule" aria-hidden="true"></span>
      </header>`;

const part = (n: number, id: string, title: Text, body: string) => `
    <section class="tech-part ai-part" id="${id}" aria-labelledby="ai-${id}-title">
      ${head(n, id, title)}
      ${body}
    </section>`;

const lead = (text: Text) => `<p class="tech-part__lead rv">${tx(text)}</p>`;

function cards(list: AiCard[], cls = ''): string {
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

/** Numbered steps one after another (how a network learns, how a language model writes). */
function steps(list: AiCard[], cls: string): string {
  return `<ol class="ai-steps ${cls}">${list
    .map(
      (s, i) => `
        <li class="ai-step panel rv" ${delay(i, 110)}>
          <span class="ai-step__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <h3 class="ai-step__title">${tx(s.title)}</h3>
          <p class="ai-step__text">${tx(s.text)}</p>
        </li>`,
    )
    .join('')}</ol>`;
}

/** The mini model's size in each language (its vocabulary comes from the page's text in that language). */
export function miniModelSize(lang: Lang): { words: number; params: number } {
  const words = buildVocabulary(sentences(modelText(lang))).words.length;
  return { words, params: parameterCount(words) };
}

// ---------------------------------------------------------------------------------------------------------- the top

/** The network of the big bang as a still picture: shown without JavaScript (or a canvas) in its place. */
function stillNetwork(): string {
  const net = network();
  const w = 640;
  const h = 360;
  const at = net.nodes.map((n) => {
    const p = project(rotate(n.at, 0.55, 0.42, -0.08), 4.2);
    return { x: w / 2 + p.x * 190, y: h / 2 + p.y * 190, s: p.scale };
  });
  const lines = net.edges.map(([a, b]) => `M${at[a].x.toFixed(1)} ${at[a].y.toFixed(1)}L${at[b].x.toFixed(1)} ${at[b].y.toFixed(1)}`).join('');
  const dots = at.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(4 * p.s).toFixed(1)}"/>`).join('');
  return `<svg class="ai-hero__still" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ai-hero__still-lines" d="${lines}"/><g class="ai-hero__still-dots">${dots}</g></svg>`;
}

function hero(): string {
  return `
    <section class="ai-hero" aria-labelledby="ai-title">
      <div class="ai-hero__stage" data-bang>
        ${stillNetwork()}
        <canvas class="ai-hero__canvas" aria-hidden="true" data-bang-canvas></canvas>
        <button class="ai-hero__replay" type="button" data-bang-replay data-needs-js hidden>${svg('<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>')}<span>${tx(ai.replay)}</span></button>
      </div>
      <header class="page__head ai-hero__head">
        <p class="page__kicker rv">${tx(ai.kicker)}</p>
        <h1 class="page__title rv" id="ai-title"><span data-decode>${tx(ai.title)}</span></h1>
        <p class="page__lead rv">${tx(ai.lead)}</p>
        <p class="sr-only">${tx(ai.intro)}</p>
      </header>
    </section>`;
}

function stats(): string {
  const s = ai.stats;
  const stat = (value: string, label: Text, i: number) =>
    `<li class="stat tech-stat rv" ${delay(i, 90)}><span class="stat__value">${value}</span><span class="stat__label">${tx(label)}</span></li>`;
  return `
    <ul class="tech-stats ai-stats">
      ${stat('<span data-count="1943">1943</span>', s.neuron, 0)}
      ${stat(`<span data-count="175">175</span><span class="stat__unit">${tx(s.gpt3Unit)}</span>`, s.gpt3, 1)}
      ${stat(perLang((lang) => `<span data-count="${miniModelSize(lang).params}">${miniModelSize(lang).params}</span>`), s.mini, 2)}
      ${stat('0', s.servers, 3)}
    </ul>`;
}

const PARTS = [ai.history, ai.basics, ai.language, ai.model, ai.growth, ai.agents, ai.testing, ai.glossary];

function contents(): string {
  return `
    <nav class="tech-toc rv" aria-labelledby="ai-toc-title">
      <p class="tech-toc__title" id="ai-toc-title">${tx(ai.contents)}</p>
      <ol class="tech-toc__list">${PARTS.map((p, i) => `<li><a href="#${p.id}"><span class="tech-toc__n">${String(i + 1).padStart(2, '0')}</span>${tx(p.title)}</a></li>`).join('')}</ol>
    </nav>`;
}

// ------------------------------------------------------------------------------------------------------ the history

function event(e: AiEvent, i: number): string {
  return `
          <li class="ai-event${e.winter ? ' ai-event--winter' : ''}${i % 2 ? ' ai-event--right' : ''}" data-year="${e.year}">
            <span class="ai-event__node" aria-hidden="true">${svg(EVENT_ICONS[e.icon])}<span class="ai-event__burst"></span></span>
            <div class="ai-event__card panel">
              <p class="ai-event__year"><time datetime="${e.year}">${e.year}</time>${e.winter ? `<span class="ai-event__chip">${tx(ai.history.winterLabel)}</span>` : ''}</p>
              <h3 class="ai-event__title">${tx(e.title)}</h3>
              <p class="ai-event__text">${tx(e.text)}</p>
            </div>
          </li>`;
}

function history(n: number): string {
  const h = ai.history;
  return part(
    n,
    h.id,
    h.title,
    `${lead(h.lead)}
      <div class="ai-timeline" data-ai-timeline>
        <div class="ai-timeline__year" aria-hidden="true" data-needs-js><span class="ai-timeline__year-label">${tx(h.yearLabel)}</span><span class="ai-timeline__year-value" data-ai-year>${h.events[0].year}</span></div>
        <span class="ai-timeline__rail" aria-hidden="true"><span class="ai-timeline__fill"></span><span class="ai-timeline__comet"></span></span>
        <ol class="ai-timeline__list">${h.events.map(event).join('')}</ol>
      </div>`,
  );
}

// --------------------------------------------------------------------------------------------------- how it works

/** The network to try: sliders for its inputs, the network drawn with its signal, its answer. */
function playground(): string {
  const p = ai.basics.playground;
  const start: [number, number, number] = [0.8, 0.7, 0.1];
  const pass = run(start);
  const L = PLAY_LAYOUT;
  const edges = [
    ...L.inputs.flatMap((a, i) => L.hidden.map((b, j) => `<line class="ai-play__edge" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" data-edge="1-${i}-${j}"/>`)),
    ...L.hidden.flatMap((a, j) => L.outputs.map((b, k) => `<line class="ai-play__edge" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" data-edge="2-${j}-${k}"/>`)),
  ].join('');
  const node = (x: number, y: number, attr: string) => `<g class="ai-play__node" ${attr}><circle class="ai-play__halo" cx="${x}" cy="${y}" r="15"/><circle class="ai-play__dot" cx="${x}" cy="${y}" r="9"/></g>`;
  const nodes = [
    ...L.inputs.map((a, i) => node(a.x, a.y, `data-node="in-${i}"`)),
    ...L.hidden.map((a, j) => node(a.x, a.y, `data-node="hidden-${j}"`)),
    ...L.outputs.map((a, k) => node(a.x, a.y, `data-node="out-${k}"`)),
  ].join('');
  const pulses = `<g class="ai-play__pulses" data-play-pulses></g>`;
  const sliders = p.inputs
    .map(
      (label, i) => `
            <label class="ai-slider">
              <span class="ai-slider__name">${tx(label)}</span>
              <input class="ai-slider__input" type="range" min="0" max="100" step="1" value="${Math.round(start[i] * 100)}" data-play-input="${i}" />
              <output class="ai-slider__value" data-play-value="${i}">${Math.round(start[i] * 100)}%</output>
            </label>`,
    )
    .join('');
  const outputs = p.outputs
    .map(
      (label, k) => `
            <div class="ai-out${k === 0 ? ' is-top' : ''}" data-play-out="${k}">
              <span class="ai-out__name">${tx(label)}</span>
              <span class="bar ai-out__bar"><span class="bar__fill" style="--v:${pass.out[k].toFixed(3)}"></span></span>
              <span class="ai-out__p" data-play-p>${Math.round(pass.out[k] * 100)}%</span>
            </div>`,
    )
    .join('');
  return `
      <div class="ai-play panel rv" data-playground data-needs-js>
        <div class="ai-play__intro">
          <h3 class="ai-play__title">${tx(p.title)}</h3>
          <p class="ai-play__text">${tx(p.text)}</p>
        </div>
        <div class="ai-play__body">
          <div class="ai-play__inputs">${sliders}
          </div>
          <svg class="ai-play__net" viewBox="0 0 ${L.width} ${L.height}" aria-hidden="true" data-play-net>${edges}${pulses}${nodes}</svg>
          <div class="ai-play__outputs">
            <p class="ai-play__answer">${tx(p.answer)}</p>${outputs}
            <p class="sr-only" aria-live="polite" data-play-live></p>
          </div>
        </div>
        <p class="ai-note">${tx(p.note)}</p>
      </div>`;
}

function basics(n: number): string {
  const b = ai.basics;
  return part(n, b.id, b.title, `${lead(b.lead)}${steps(b.steps, 'ai-steps--three')}${playground()}`);
}

// ------------------------------------------------------------------------------------------------- language models

function tokens(): string {
  const t = ai.language.tokens;
  const points = MAP_POINTS.map(
    (p) => `
            <g class="ai-map__point ai-map__point--${p.group}" data-map-point="${p.id}" transform="translate(${p.x} ${p.y})">
              <circle class="ai-map__ring" r="11"/><circle class="ai-map__dot" r="3.6"/>
              <text class="ai-map__label" y="-9">${perLangSvg(p.label)}</text>
            </g>`,
  ).join('');
  return `
      <div class="ai-tokens panel rv" data-tokens data-needs-js>
        <h3 class="ai-tokens__title">${tx(t.title)}</h3>
        <label class="ai-field">
          <span class="ai-field__label">${tx(t.label)}</span>
          <input class="ai-field__input" type="text" maxlength="160" spellcheck="false" autocomplete="off" value="${esc(t.sample.en)}" data-tokens-input data-sample-en="${esc(t.sample.en)}" data-sample-pl="${esc(t.sample.pl)}" />
        </label>
        <p class="ai-tokens__count"><span class="ai-tokens__n" data-tokens-count>0</span> ${tx(t.count)}</p>
        <ol class="ai-tokens__list" data-tokens-list></ol>
        <p class="ai-tokens__vectors">${tx(t.vectors)}</p>
        <div class="ai-map">
          <p class="ai-map__title">${tx(t.map)}</p>
          <svg class="ai-map__svg" viewBox="0 0 400 240" aria-hidden="true" data-tokens-map>${points}</svg>
          <p class="ai-map__note">${tx(t.mapNote)}</p>
        </div>
        <p class="ai-note">${tx(t.note)}</p>
      </div>`;
}

/** Both languages in SVG text: one <tspan> each, shown by the same CSS as the rest of the page. */
function perLangSvg(v: L): string {
  return v.en === v.pl ? esc(v.en) : `<tspan data-l="en">${esc(v.en)}</tspan><tspan data-l="pl">${esc(v.pl)}</tspan>`;
}

function language(n: number): string {
  const l = ai.language;
  return part(n, l.id, l.title, `${lead(l.lead)}${steps(l.steps, 'ai-steps--flow')}${tokens()}`);
}

// ------------------------------------------------------------------------------------------------------ mini model

/** Labels the scripts put on the page later, in both languages (they copy them from here: no texts in the scripts). */
function labels(): string {
  const m = ai.model;
  const keys: Record<string, Text> = {
    train: m.train,
    retrain: m.retrain,
    training: m.training,
    trained: m.trained,
    idle: m.idle,
    step: m.step,
    needsTraining: m.needsTraining,
    hello: m.hello,
    done: ai.agents.loop.done,
  };
  return `<div hidden data-ai-labels>${Object.entries(keys)
    .map(([key, text]) => `<span data-label="${key}">${tx(text)}</span>`)
    .join('')}</div>`;
}

function lab(n: number): string {
  const m = ai.model;
  const size = (key: 'words' | 'params') => perLang((lang) => num(miniModelSize(lang)[key], lang));
  const chips = perLang((lang) =>
    m.suggestions[lang].map((s) => `<button class="ai-chip" type="button" data-chat-suggest="${esc(s)}">${esc(s)}</button>`).join(''),
  );
  return part(
    n,
    m.id,
    m.title,
    `${lead(m.lead)}
      <div class="ai-lab" data-lab data-needs-js>
        <div class="ai-lab__trainer panel rv">
          <div class="ai-lab__top">
            <button class="btn btn--primary ai-lab__train" type="button" data-train>${tx(m.train)}</button>
            <p class="ai-lab__status" data-train-status aria-live="polite">${tx(m.idle)}</p>
          </div>
          <dl class="ai-lab__facts">
            <div><dt>${tx(m.params)}</dt><dd>${size('params')}</dd></div>
            <div><dt>${tx(m.vocabulary)}</dt><dd>${size('words')}</dd></div>
            <div><dt>${tx(m.step)}</dt><dd><span data-lab-step>0</span> / <span data-lab-planned>2500</span></dd></div>
          </dl>
          <figure class="ai-loss">
            <figcaption class="ai-loss__caption">${tx(m.loss)} <span class="ai-loss__value" data-loss-value>—</span></figcaption>
            <svg class="ai-loss__chart" viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden="true">
              <path class="ai-loss__grid" d="M0 27.5H300M0 55H300M0 82.5H300"/>
              <path class="ai-loss__area" data-loss-area d=""/>
              <polyline class="ai-loss__line" data-loss-line points=""/>
            </svg>
          </figure>
          <div class="ai-samples">
            <p class="ai-samples__title">${tx(m.samples)}</p>
            <ol class="ai-samples__list" data-samples></ol>
          </div>
          <p class="ai-note">${tx(m.layers)}</p>
        </div>
        <div class="ai-lab__chat panel rv" ${delay(1, 120)}>
          <h3 class="ai-chat__title">${tx(m.chat)}</h3>
          <div class="ai-chat__log" role="log" aria-live="polite" data-chat-log>
            <p class="ai-msg ai-msg--bot">${tx(m.hello)}</p>
          </div>
          <div class="ai-chat__chips">${chips}</div>
          <form class="ai-chat__form" data-chat-form>
            <label class="sr-only" for="ai-question">${tx(m.chat)}</label>
            <input class="ai-field__input ai-chat__input" id="ai-question" type="text" maxlength="120" autocomplete="off" spellcheck="false" placeholder="${esc(m.placeholder.en)}" data-placeholder-en="${esc(m.placeholder.en)}" data-placeholder-pl="${esc(m.placeholder.pl)}" data-chat-input />
            <button class="btn btn--primary ai-chat__send" type="submit">${tx(m.send)}</button>
          </form>
          <label class="ai-slider ai-temp">
            <span class="ai-slider__name">${tx(m.temperature)}</span>
            <input class="ai-slider__input" type="range" min="10" max="150" step="5" value="70" data-temp />
            <output class="ai-slider__value" data-temp-value>0.70</output>
          </label>
          <div class="ai-cands" data-cands hidden>
            <p class="ai-cands__title">${tx(m.candidates)} <q class="ai-cands__word" data-cands-word></q></p>
            <ol class="ai-cands__list" data-cands-list></ol>
          </div>
        </div>
        <p class="ai-note ai-lab__honest rv">${tx(m.honest)}</p>
        ${labels()}
      </div>`,
  );
}

// ---------------------------------------------------------------------------------------------- growth and agents

function agents(n: number): string {
  const a = ai.agents;
  const l = a.loop;
  const stations = (['plan', 'act', 'observe', 'decide'] as const)
    .map((s) => `<span class="ai-loop__station ai-loop__station--${s}" data-station="${s}"><span class="ai-loop__dot"></span><span class="ai-loop__name">${tx(l.stations[s])}</span></span>`)
    .join('');
  const lines = l.lines
    .map(
      (line) => `
            <li class="ai-line ai-line--${line.station}${line.tool ? ' ai-line--tool' : ''}" data-line-station="${line.station}">
              <span class="ai-line__tag">${tx(l.stations[line.station])}</span>
              ${line.tool ? `<code class="ai-line__text">${tx(line.text)}</code>` : `<span class="ai-line__text">${tx(line.text)}</span>`}
            </li>`,
    )
    .join('');
  return part(
    n,
    a.id,
    a.title,
    `${lead(a.lead)}
      <div class="tech-split ai-agents">
        <div class="tech-split__main rv">${txList(a.list, 'tech-list')}</div>
        <div class="ai-agent panel rv" data-agent>
          <p class="ai-agent__title">${tx(l.title)}</p>
          <p class="ai-agent__goal">${tx(l.goal)}</p>
          <div class="ai-loop" aria-hidden="true" data-loop>
            <svg class="ai-loop__ring" viewBox="0 0 200 200"><circle class="ai-loop__track" cx="100" cy="100" r="78"/><circle class="ai-loop__run" cx="100" cy="100" r="78" pathLength="100" data-loop-run/></svg>
            <span class="ai-loop__spark" data-loop-spark></span>
            ${stations}
          </div>
          <ol class="ai-agent__log" data-agent-log>${lines}
          </ol>
          <p class="ai-agent__done" data-agent-done>${svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>')}${tx(l.done)}</p>
          <button class="btn ai-agent__replay" type="button" data-agent-replay data-needs-js hidden>${tx(l.replay)}</button>
        </div>
      </div>`,
  );
}

function testing(n: number): string {
  const t = ai.testing;
  const groups = t.groups
    .map(
      (g, i) => `
      <div class="ai-group ai-group--${i ? 'agentic' : 'qa'}">
        <h3 class="ai-group__title rv">${tx(g.title)}</h3>
        <p class="ai-group__text rv">${tx(g.text)}</p>
        ${cards(g.cards)}
      </div>`,
    )
    .join('');
  return part(n, t.id, t.title, `${lead(t.lead)}${groups}`);
}

function glossary(n: number): string {
  const g = ai.glossary;
  const items = g.terms
    .map(
      (t, i) => `
        <div class="ai-term panel rv" ${delay(i % 3, 80)}>
          <dt class="ai-term__name">${tx(t.term)}</dt>
          <dd class="ai-term__text">${tx(t.text)}</dd>
        </div>`,
    )
    .join('');
  return part(n, g.id, g.title, `<dl class="ai-glossary">${items}</dl>`);
}

/** The whole page. */
export function renderAi(): string {
  let n = 0;
  return `${hero()}
    ${stats()}
    <noscript><p class="ai-noscript panel">${tx(ai.noscript)}</p></noscript>
    ${contents()}
    <div class="tech ai">
      ${history(++n)}
      ${basics(++n)}
      ${language(++n)}
      ${lab(++n)}
      ${part(++n, ai.growth.id, ai.growth.title, `${lead(ai.growth.lead)}${cards(ai.growth.cards)}`)}
      ${agents(++n)}
      ${testing(++n)}
      ${glossary(++n)}
    </div>`;
}
