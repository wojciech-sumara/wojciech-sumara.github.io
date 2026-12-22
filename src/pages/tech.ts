import { initShell } from '../shell/shell';
import '../styles/sections.css';
import '../styles/tech.css';

import { initReveal } from '../fx/reveal';
import { initTilt } from '../fx/tilt';
import { onLangChange, t } from '../i18n';
import { esc } from '../render/html';
import { date } from '../render/statement';
import { areaScore, loadReport, passedCount, type TestArea } from '../report/data';
import { initMiniCore } from '../tech/miniCore';
import { initPipeline } from '../tech/pipeline';

/**
 * "Under the hood" (tech/): its text is written into the page while building (src/render/tech.ts). Here it comes to
 * life: the pipeline and the core build themselves from particles, and the numbers of the run that published this version arrive
 * from report/results.json (they count up, the gauge and the bars fill in when they come into view).
 */
const root = document.querySelector<HTMLElement>('[data-tech]');

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs fn once the element is on screen. */
function whenSeen(el: Element, fn: () => void): void {
  const io = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    io.disconnect();
    fn();
  });
  io.observe(el);
}

/** A number that arrives after the page: counts up from 0 once it is on screen (at once with reduced motion). */
function countTo(el: HTMLElement, value: number): void {
  el.style.minWidth = `${String(value).length}ch`;
  if (reducedMotion()) {
    el.textContent = String(value);
    return;
  }
  el.textContent = '0';
  whenSeen(el, () => {
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 1500);
      el.textContent = String(Math.round(value * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function showTests(): Promise<void> {
  const board = root?.querySelector<HTMLElement>('[data-tests-board]');
  if (!root || !board) return;
  const report = await loadReport('../report/results.json');
  if (!report) {
    board.classList.add('is-pending');
    return;
  }
  const total = report.totals.total;
  const passed = passedCount(report);
  const ok = report.totals.failed === 0;

  const stat = root.querySelector<HTMLElement>('[data-tests-total]');
  if (stat) countTo(stat, total);
  const value = board.querySelector<HTMLElement>('[data-tests-passed]');
  if (value) countTo(value, passed);
  const of = board.querySelector<HTMLElement>('[data-tests-of]');
  if (of) of.textContent = `/${total}`;
  const meta = board.querySelector<HTMLElement>('[data-tests-meta]');
  // "Run of" in both languages, written into the page while building (the texts stay out of this script)
  const label = board.querySelector<HTMLTemplateElement>('[data-run-label]')?.innerHTML ?? '';
  if (meta) meta.innerHTML = `${label} ${date(report.generated, true)} · ${esc(report.projects.map((p) => p.name).join(' + '))}`;
  board.classList.toggle('is-failed', !ok);
  board.classList.add('is-set');
  const gauge = board.querySelector<HTMLElement>('.gauge');
  if (gauge) whenSeen(gauge, () => gauge.style.setProperty('--p', String(total ? passed / total : 0)));

  // the bars: how many tests each area has, against the biggest one (red when one of them failed)
  const areas = [...board.querySelectorAll<HTMLElement>('[data-area]')];
  const scores = areas.map((el) => areaScore(report, el.dataset.area as TestArea));
  const most = Math.max(1, ...scores.map((s) => s.total));
  areas.forEach((el, i) => {
    const s = scores[i];
    const count = el.querySelector<HTMLElement>('[data-area-count]');
    if (count) count.textContent = s.total ? `${s.passed}/${s.total}` : '—';
    el.classList.toggle('is-failed', s.failed > 0);
    el.querySelector<HTMLElement>('.bar__fill')?.style.setProperty('--v', String(s.total / most));
  });
}

function start(): void {
  if (!root) return;
  initShell('tech');
  initReveal(root);
  initTilt();
  const pipeline = root.querySelector<HTMLElement>('[data-pipeline]');
  if (pipeline) initPipeline(pipeline);
  const core = root.querySelector<HTMLElement>('[data-mini-core]');
  if (core) initMiniCore(core);
  void showTests();
}

const updateTitle = () => (document.title = `${t('nav.tech')} · Wojciech Sumara`);
onLangChange(updateTitle);
updateTitle();
start();
