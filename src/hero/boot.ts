/**
 * The boot sequence over the first screen (styles/core.css; the overlay is in index.html): a system log typed where
 * the hero text is about to appear, a glow in the core, then a scan line runs down and uncovers the page (~1.5 s;
 * any key, click, wheel or touch skips it). public/boot-gate.js decides before the first paint whether it plays:
 * once per tab session, not for a link to a section (/#projects), not with reduced motion.
 */
import { coreSpotOf } from '../core/place';
import { loadReport, passedCount } from '../report/data';

/** The log's timetable (ms): a new line every LINE_EVERY, each typed in TYPE; the scan starts PAUSE after the last. */
const LINE_EVERY = 190;
const TYPE = 140;
const PAUSE = 380;

/** Plays the boot sequence if it is due; resolves when the page is uncovered (at once when it is not due). */
export async function playBoot(): Promise<void> {
  const html = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('[data-boot]');
  if (!overlay || !html.classList.contains('is-booting')) {
    overlay?.remove();
    return;
  }
  // a window onto the core, which boots up behind the overlay
  const canvas = document.querySelector('[data-core]');
  if (canvas) {
    const spot = coreSpotOf(canvas);
    overlay.style.setProperty('--cx', `${spot.x}px`);
    overlay.style.setProperty('--cy', `${spot.y}px`);
    overlay.style.setProperty('--r', `${spot.radius}px`);
  }
  // the log is typed where the hero text is about to appear (its top line)
  const anchor = document.querySelector('.hero__kicker')?.getBoundingClientRect();
  if (anchor) {
    overlay.style.setProperty('--log-x', `${anchor.left}px`);
    overlay.style.setProperty('--log-y', `${Math.max(80, anchor.top)}px`);
  }

  let skipped = false;
  const skip = () => (skipped = true);
  for (const type of ['keydown', 'pointerdown', 'wheel', 'touchstart']) window.addEventListener(type, skip, { once: true, passive: true });

  // the site's own test results, if they come quickly
  const report = await Promise.race([loadReport('report/results.json'), new Promise<null>((r) => window.setTimeout(() => r(null), 300))]);
  const now = new Date();
  const lines = [
    `WS//PORTFOLIO · BOOT ${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`,
    'LINK ............ OK',
    'SENSORS ......... OK',
    ...(report ? [`TESTS ........... ${passedCount(report)}/${report.totals.total} ${report.totals.failed ? 'FAIL' : 'PASS'}`] : []),
    'CORE ............ STANDBY',
  ];
  const log = overlay.querySelector<HTMLElement>('.boot__log');
  const rows = lines.map(() => Object.assign(document.createElement('span'), { className: 'boot__line' }));
  const typed = (lines.length - 1) * LINE_EVERY + TYPE;

  // driven by the clock, not by the number of frames: a busy browser shows fewer steps but ends on time
  const begin = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = skipped ? Infinity : performance.now() - begin;
      lines.forEach((line, i) => {
        const k = (elapsed - i * LINE_EVERY) / TYPE;
        if (k <= 0) return;
        if (!rows[i].isConnected) log?.append(rows[i]);
        rows[i].textContent = line.slice(0, Math.ceil(Math.min(1, k) * line.length));
      });
      if (elapsed >= typed) overlay.classList.add('is-igniting');
      if (elapsed >= typed + PAUSE) resolve();
      else window.setTimeout(tick, 16);
    };
    tick();
  });

  // the scan line runs down and uncovers the page; the hero starts its own entrance under it
  overlay.classList.add('is-revealing');
  html.classList.remove('is-booting');
  window.setTimeout(() => overlay.remove(), 650);
}
