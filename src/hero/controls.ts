/**
 * The controls of the 3D core in the hero (styles/core.css):
 *  - "Activate core" on the core's eye while it is in standby; the click starts the activation in 3D (HoloCore),
 *    its sound and voice (core/audio.ts) and a HUD label counting the progress ("Core activation 0-100%"),
 *  - then POWER (sleep) and AUDIO switches in the HUD readout (in a small tag in the hero's corner on narrow
 *    screens, where the readout is hidden), a short HUD click on every click while the sound is on,
 *  - the menu around the active core (hero/coreMenu.ts), wide screens only.
 */
import type { HoloCore } from '../core/HoloCore';
import { CoreAudio } from '../core/audio';
import { coreSpotOf } from '../core/place';
import { ARRIVE } from '../core/timing';
import { texts, type TextKey } from '../content/texts';
import { getLang } from '../i18n';
import { CoreMenu } from './coreMenu';

/** The voice line in each language (docs/voice.md). */
const VOICE = { en: 'voice/core-en.mp3', pl: 'voice/core-pl.mp3' };
/** Narrow screens: the button's label sits this far from the core's centre at most (share of the dial's radius). */
const LABEL_R = 0.47;

/** Both language versions of a text; CSS shows the one matching <html lang>. */
const both = (key: TextKey) => `<span data-l="en">${texts.en[key]}</span><span data-l="pl">${texts.pl[key]}</span>`;

/**
 * Sets up the controls of a running core in standby. shown: resolves when the page is uncovered (the boot sequence
 * is over), and the button may come in.
 */
export function initCoreControls(core: HoloCore, shown: Promise<void>): void {
  const html = document.documentElement;
  const hero = document.querySelector<HTMLElement>('.hero');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-core]');
  const readout = document.querySelector<HTMLElement>('.hud-readout');
  if (!hero || !canvas) return;
  const spot = () => coreSpotOf(canvas);

  const activate = document.createElement('button');
  activate.type = 'button';
  activate.className = 'core-activate';
  activate.innerHTML = `
    <span class="core-activate__ring" aria-hidden="true"></span>
    <span class="core-activate__label">
      <span class="core-activate__name">${both('core.activate')}</span>
      <span class="core-activate__hint">${both('core.withSound')}</span>
    </span>`;

  const powerRow = document.createElement('button');
  powerRow.type = 'button';
  powerRow.className = 'hud-readout__row core-switch core-switch--power';
  powerRow.hidden = true;
  powerRow.innerHTML = `
    <span class="hud-readout__label" aria-hidden="true">POWER</span>
    <span class="core-switch__chip" aria-hidden="true">
      <svg viewBox="0 0 12 12"><path d="M6 1.2v4.3M3.4 2.9a4 4 0 1 0 5.2 0" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
      ${both('core.sleep')}
    </span>
    <span class="sr-only">${both('core.sleepLabel')}</span>`;

  const audioRow = document.createElement('button');
  audioRow.type = 'button';
  audioRow.className = 'hud-readout__row core-switch core-switch--audio';
  audioRow.hidden = true;
  audioRow.setAttribute('aria-pressed', 'true');
  audioRow.innerHTML = `
    <span class="hud-readout__label" aria-hidden="true">AUDIO</span>
    <span class="hud-readout__value" aria-hidden="true" data-audio-state>ON</span>
    <span class="sr-only">${both('core.audioLabel')}</span>`;

  /** On narrow screens (no readout) both switches sit in a small HUD tag in the top corner of the hero. */
  const floatBox = document.createElement('div');
  floatBox.className = 'core-switches';

  // the HUD label of the activation: "CORE ACTIVATION 0-100%", then "CORE ONLINE"
  const progress = document.createElement('div');
  progress.className = 'core-progress';
  progress.setAttribute('aria-hidden', 'true');
  progress.innerHTML = `
    <span class="core-progress__name core-progress__name--busy">${both('core.activating')}</span>
    <span class="core-progress__name core-progress__name--done">${both('core.online')}</span>
    <span class="core-progress__value" data-progress>0%</span>
    <span class="core-progress__bar"><i data-progress-bar></i></span>`;
  hero.append(activate, progress);

  const menu = new CoreMenu(hero, spot);
  const wideLayout = window.matchMedia('(min-width: 900px) and (min-aspect-ratio: 21/20)');

  /** The button sits on the core's eye; the switches go to the readout or to the corner tag. */
  function place(): void {
    if (!hero) return;
    const at = spot();
    const box = hero.getBoundingClientRect();
    activate.style.left = `${at.x - box.left}px`;
    activate.style.top = `${at.y - box.top}px`;
    const size = Math.max(92, at.radius * 0.46);
    activate.style.setProperty('--size', `${size}px`);
    // narrow screens, label above the core: clear of its centre when there is room under the top bar
    // (offset sizes: the bar slides in with a transform at load, its final place is what counts)
    const topbar = document.querySelector<HTMLElement>('.topbar');
    const bar = topbar ? topbar.offsetTop + topbar.offsetHeight : 64;
    const label = activate.querySelector<HTMLElement>('.core-activate__label')?.offsetHeight ?? 70;
    const room = at.y - bar - label - 10;
    activate.style.setProperty('--label-gap', `${Math.max(size / 2 + 14, Math.min(at.radius * LABEL_R + 16, room))}px`);
    menu.layout();
    if (wideLayout.matches && readout) {
      for (const row of [powerRow, audioRow]) {
        if (row.parentElement !== readout) readout.insertBefore(row, readout.querySelector('[data-tests-link]'));
      }
      floatBox.remove();
    } else {
      if (floatBox.parentElement !== hero) hero.append(floatBox);
      if (powerRow.parentElement !== floatBox) floatBox.append(powerRow, audioRow);
    }
  }
  place();
  const placing = new ResizeObserver(place);
  placing.observe(hero);
  // the label and the top bar change their height when the web font arrives
  for (const box of [activate.querySelector('.core-activate__label'), document.querySelector('.topbar')]) if (box) placing.observe(box);
  void document.fonts.ready.then(place);
  wideLayout.addEventListener('change', place);
  void shown.then(() => activate.classList.add('is-shown'));

  // ---- the activation's HUD label
  let progressRun = 0;
  function showProgress(): void {
    if (!hero) return;
    const at = spot();
    const box = hero.getBoundingClientRect();
    progress.style.left = `${at.x - box.left}px`;
    progress.style.top = `${at.y - box.top + at.radius * 0.93}px`;
    progress.classList.remove('is-done');
    progress.classList.add('is-on');
    const value = progress.querySelector<HTMLElement>('[data-progress]');
    const bar = progress.querySelector<HTMLElement>('[data-progress-bar]');
    const run = ++progressRun;
    const start = performance.now();
    const tick = () => {
      if (run !== progressRun) return;
      const k = Math.min(1, (performance.now() - start) / 1000 / ARRIVE);
      const done = 1 - (1 - k) ** 1.7;
      if (value) value.textContent = `${Math.round(100 * done)}%`;
      if (bar) bar.style.transform = `scaleX(${done})`;
      if (k < 1) {
        requestAnimationFrame(tick);
        return;
      }
      progress.classList.add('is-done');
      // "core online" for a moment, then the label goes and the text comes back (on a phone they share the place)
      window.setTimeout(() => {
        if (run !== progressRun) return;
        progress.classList.remove('is-on');
        html.classList.remove('core-activating');
        menu.show();
      }, 1100);
    };
    tick();
  }
  function hideProgress(): void {
    progressRun++;
    progress.classList.remove('is-on', 'is-done');
    html.classList.remove('core-activating');
  }

  // ---- sound: made on the first activation (browsers allow sound only after a click); a browser without the Web
  // Audio API, or one that refuses it, gets the same core without sound and without the AUDIO switch
  let audio: CoreAudio | null = null;
  let silent = !CoreAudio.supported;
  function sound(): CoreAudio | null {
    if (!audio && !silent) {
      try {
        const made = new CoreAudio();
        core.setVoice(() => made.voiceLevel());
        audio = made;
        presence();
      } catch {
        silent = true;
      }
    }
    return audio;
  }

  function setAudioState(on: boolean): void {
    audioRow.setAttribute('aria-pressed', String(on));
    const state = audioRow.querySelector('[data-audio-state]');
    if (state) state.textContent = on ? 'ON' : 'OFF';
    audioRow.classList.toggle('is-off', !on);
  }

  activate.addEventListener('click', () => {
    const animated = core.activate();
    activate.classList.add('is-gone');
    html.classList.add('core-online');
    if (animated) {
      html.classList.add('core-activating');
      showProgress();
    } else {
      menu.show(); // reduced motion: online at once
    }
    const audible = sound();
    audible?.powerUp(VOICE[getLang()]);
    powerRow.hidden = false;
    audioRow.hidden = !audible;
    if (audible) setAudioState(true);
    // keyboard users: the button is gone, the focus goes to the new controls
    if (document.activeElement === activate) powerRow.focus({ preventScroll: true });
  });

  audioRow.addEventListener('click', () => {
    if (!audio) return;
    const on = audioRow.getAttribute('aria-pressed') !== 'true';
    setAudioState(on);
    audio.setMuted(!on);
  });

  powerRow.addEventListener('click', () => {
    core.sleep();
    hideProgress();
    menu.hide();
    html.classList.remove('core-online');
    activate.classList.remove('is-gone');
    // keyboard users: the controls go, the focus moves to the button that wakes the core again
    const focused = powerRow.contains(document.activeElement) || audioRow.contains(document.activeElement);
    powerRow.hidden = audioRow.hidden = true;
    if (focused) activate.focus({ preventScroll: true });
    if (audio?.enabled) audio.powerDown();
  });

  // a HUD click on every click, from its side; silent when the core is off screen or the tab is hidden
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !audio || activate.contains(e.target as Node)) return;
      audio.clickAt((e.clientX / window.innerWidth) * 2 - 1);
    },
    { passive: true },
  );
  let onScreen = true;
  function presence(): void {
    audio?.setPresent(onScreen && !document.hidden);
  }
  document.addEventListener('visibilitychange', presence);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    presence();
  }).observe(canvas);
}
