import { initShell } from './shell/shell';
import './styles/hero.css';
import './styles/sections.css';
import './styles/career.css';
import './styles/terminal.css';
import './styles/work.css';
import './styles/core.css';

import { profile } from './content/profile';
import { onLangChange, t } from './i18n';
import { initNavSpy, initTimeline } from './fx/reveal';
import { scramble } from './fx/scramble';
import { currentTeam, type Team } from './fx/team';
import { initTerminal } from './fx/terminal';
import { initTilt } from './fx/tilt';
import { initContact } from './contact';
import { initCertViewer } from './certificates';
import { loadReport, passedCount } from './report/data';
import { coreContext } from './core/context';
import type { TrackInfo } from './core/HoloCore';
import { playBoot } from './hero/boot';

// ---- the boot sequence over the first screen, when it is due (public/boot-gate.js decides before the first paint)
const html = document.documentElement;
const booting = html.classList.contains('is-booting');
/** Resolves when the first screen is uncovered (at once when the boot sequence does not play). */
const uncovered = playBoot();

// the sections are already in the page: written while building (src/render/home.ts), readable without JavaScript

// footer, language, header, reveal animations, starfield
initShell('home');

// ---- name in the hero
const title = document.querySelector<HTMLElement>('[data-scramble]');
if (title) {
  title.textContent = profile.name;
  // together with its reveal (index.html, --d): the name is the largest text of the first screen (LCP); after the
  // boot sequence when it plays (the reveal waits for it too)
  void uncovered.then(() => window.setTimeout(() => scramble(title, profile.name), booting ? 120 : 150));
}

// ---- animations and widgets of the sections
initTimeline();
initNavSpy();
initTilt();
initTerminal();
initContact();
initCertViewer();

// ---- HUD readout next to the core
const clock = document.querySelector<HTMLElement>('[data-clock]');
const tick = () => {
  if (clock) clock.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false });
};
tick();
window.setInterval(tick, 1000);

const modeEl = document.querySelector<HTMLElement>('[data-track-mode]');
const azEl = document.querySelector<HTMLElement>('[data-track-az]');
const elEl = document.querySelector<HTMLElement>('[data-track-el]');
const bpmEl = document.querySelector<HTMLElement>('[data-track-bpm]');
let mode: TrackInfo['mode'] = 'idle';
const renderMode = () => {
  if (!modeEl) return;
  modeEl.textContent = t(mode === 'track' ? 'hud.track' : 'hud.idle');
  modeEl.classList.toggle('is-tracking', mode === 'track');
};
onLangChange(renderMode);
renderMode();

const deg = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1).padStart(4, '0')}°`;

/** "TESTS 18/18 PASS" in the HUD: results of the CI run that built this version (report/results.json). */
async function showTests(): Promise<void> {
  const report = await loadReport('report/results.json');
  const link = document.querySelector<HTMLAnchorElement>('[data-tests-link]');
  const count = link?.querySelector<HTMLElement>('[data-tests-count]');
  const state = link?.querySelector<HTMLElement>('[data-tests-state]');
  if (!report || !link || !count || !state) return; // no report yet: the HUD row stays hidden
  const ok = report.totals.failed === 0;
  count.textContent = `${passedCount(report)}/${report.totals.total}`;
  state.textContent = ok ? 'PASS' : 'FAIL';
  link.classList.toggle('is-failed', !ok);
  link.hidden = false;
}
void showTests();

/** Start the CSS heartbeats (logo, dot) at the same moment as the core's first beat. */
function syncHeartbeat(t0: number): void {
  document.getAnimations().forEach((a) => {
    if (a instanceof CSSAnimation && a.animationName === 'heartbeat') a.startTime = t0;
  });
}

// ---- the 3D core (loaded separately so the text shows up immediately): in standby until "Activate core"
async function startCore(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-core]');
  if (!canvas) return;
  // no WebGL 2 here: the still picture at once, without loading three.js (src/core/context.ts)
  const context = coreContext(canvas);
  if (!context) {
    html.classList.add('no-webgl');
    return;
  }
  // data-state: starting, then warm once its shaders are compiled (that can hold up the page for a moment;
  // the system tests wait for it before they click: e2e/pages/home_page.py)
  canvas.dataset.state = 'starting';
  try {
    const [{ HoloCore }, { initCoreControls }] = await Promise.all([import('./core/HoloCore'), import('./hero/controls')]);
    const core = new HoloCore({
      canvas,
      context,
      standby: true,
      // during the boot sequence the tower's rings fly in when it uncovers the page
      assembleLater: html.classList.contains('is-booting'),
      onTrack: (info) => {
        if (azEl) azEl.textContent = deg(info.azimuth);
        if (elEl) elEl.textContent = deg(info.elevation);
        if (bpmEl) bpmEl.textContent = String(info.bpm);
        if (info.mode !== mode) {
          mode = info.mode;
          renderMode();
        }
      },
    });
    void uncovered.then(() => core.assemble());
    // the button comes in a moment after the boot sequence (with the hero's own entrance)
    initCoreControls(core, uncovered.then(() => new Promise((r) => window.setTimeout(r, booting ? 900 : 0))));
    syncHeartbeat(core.t0);
    // hidden terminal commands "redteam" / "blueteam" recolour the core too
    window.addEventListener('site:team', (e) => core.setTeam((e as CustomEvent<Team>).detail === 'red'));
    if (currentTeam() === 'red') core.setTeam(true);
    html.classList.add('core-ready');
    void core.warm.then(() => {
      canvas.dataset.state = 'warm';
    });
  } catch (err) {
    console.warn('3D core unavailable, showing the static fallback.', err);
    delete canvas.dataset.state;
    html.classList.add('no-webgl');
  }
}
void startCore();
