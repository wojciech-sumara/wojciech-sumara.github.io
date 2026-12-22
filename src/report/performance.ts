import { profile } from '../content/profile';
import type { TextKey } from '../content/texts';
import { delay, esc, ext, icons, ui } from '../render/html';
import type { Budgets, Measured, Report, TestRow } from './data';

/** The pages of the performance tests, by the id of their test (e2e/tests/performance_tests), in page order. */
const PAGE_NAMES: Record<string, TextKey> = {
  home: 'nav.home',
  'learning-log': 'nav.log',
  report: 'nav.report',
  accessibility: 'nav.a11y',
};

interface Meter {
  label: TextKey;
  /** the device of a browser measurement (desktop, mobile) */
  device?: string;
  value: number;
  budget: number;
  unit?: string;
  /** decimals; 0 = whole numbers, which count up when the card appears */
  decimals?: number;
}

const amount = (value: number, unit = '', decimals = 0) => `${value.toFixed(decimals)}${unit ? `\u00a0${unit}` : ''}`;

/** A value against its budget: the bar is the share of the budget it uses (amber above 90%, red above 100%). */
function meter(m: Meter, i: number): string {
  const share = m.budget > 0 ? m.value / m.budget : 0;
  const state = share > 1 ? ' is-over' : share > 0.9 ? ' is-warn' : '';
  const decimals = m.decimals ?? 0;
  const value = decimals ? esc(m.value.toFixed(decimals)) : `<span data-count="${m.value}">0</span>`;
  return `
        <li class="meter${state}" style="--p:${Math.min(share, 1).toFixed(3)};--i:${i}">
          <span class="meter__label">${ui(m.label)}${m.device ? ` <span class="meter__device">${esc(m.device)}</span>` : ''}</span>
          <span class="meter__value">${value}${m.unit ? `\u00a0${esc(m.unit)}` : ''}<span class="meter__budget"><span class="sr-only">, ${ui('perf.budget')}</span> / ${esc(amount(m.budget, m.unit, decimals ? 1 : 0))}</span></span>
          <span class="meter__bar" aria-hidden="true"></span>
        </li>`;
}

function pageCard(page: string, rows: TestRow[], budgets: Budgets, devices: string[], i: number): string {
  const vitals = (device: string) => rows.find((x) => x.project === device && x.measured?.web_vitals)?.measured?.web_vitals;
  const weight = rows.find((x) => x.measured?.page_weight)?.measured?.page_weight;
  const weightBudget = budgets.page_weight[page];
  const meters: Meter[] = [
    ...devices.flatMap((device) => {
      const v = vitals(device);
      return v ? [{ label: 'perf.lcp' as const, device, value: v.lcp_ms, budget: budgets.web_vitals.lcp_ms, unit: 'ms' }] : [];
    }),
    ...devices.flatMap((device) => {
      const v = vitals(device);
      return v ? [{ label: 'perf.cls' as const, device, value: v.cls, budget: budgets.web_vitals.cls, decimals: 3 }] : [];
    }),
    ...(weight && weightBudget
      ? [
          { label: 'perf.weight' as const, value: weight.total_kb, budget: weightBudget.total_kb, unit: 'KB' },
          { label: 'perf.scripts' as const, value: weight.script_kb, budget: weightBudget.script_kb, unit: 'KB' },
          { label: 'perf.requests' as const, value: weight.requests, budget: weightBudget.requests },
        ]
      : []),
  ];
  const name = PAGE_NAMES[page] ? ui(PAGE_NAMES[page]) : esc(page);
  return `
      <li class="perf-card panel rv" data-perf-page="${esc(page)}" ${delay(i, 90)}>
        <h3 class="perf-card__title">${name}</h3>
        <ul class="perf-card__meters">${meters.map(meter).join('')}
        </ul>
      </li>`;
}

/** The 3D core: drawing calls per second on screen, and after scrolling away (0 = it rests). */
function coreCard(rows: TestRow[], devices: string[]): string {
  const draws = devices
    .map((device) => [device, rows.find((x) => x.project === device)?.measured?.core_draws] as const)
    .filter((entry): entry is readonly [string, NonNullable<Measured['core_draws']>] => Boolean(entry[1]));
  if (!draws.length) return '';
  const rests = draws.every(([, d]) => d.off_screen === 0);
  const lines = draws
    .map(
      ([device, d]) => `
          <li class="core-draws__row">
            <span class="meter__device">${esc(device)}</span>
            <span class="core-draws__wave" aria-hidden="true"><svg viewBox="0 0 120 24" preserveAspectRatio="none"><path d="M0 12h22l5-9 6 18 6-14 4 5h22l5-9 6 18 6-14 4 5h29"/></svg></span>
            <span class="core-draws__value"><span data-count="${d.on_screen}">0</span><span class="sr-only"> ${ui('perf.onScreen')}</span></span>
            <span class="core-draws__arrow" aria-hidden="true">→</span>
            <span class="core-draws__flat" aria-hidden="true"></span>
            <span class="core-draws__value core-draws__value--off">${d.off_screen}<span class="sr-only"> ${ui('perf.offScreen')}</span></span>
          </li>`,
    )
    .join('');
  return `
    <div class="perf-card perf-card--core panel rv" data-perf-core>
      <h3 class="perf-card__title">${ui('perf.core')}</h3>
      <p class="core-draws__legend">${ui('perf.draws')}: ${ui('perf.onScreen')} → ${ui('perf.offScreen')}</p>
      <ul class="core-draws">${lines}
      </ul>
      <p class="core-draws__state${rests ? '' : ' is-over'}"><span class="report-status__dot" aria-hidden="true"></span>${ui(rests ? 'perf.rests' : 'perf.busy')}</p>
    </div>`;
}

/** The performance panel of the report: what the performance stage measured, against the budgets. Empty without it. */
export function performancePanel(r: Report): string {
  const measured = r.tests.filter((x) => x.measured);
  if (!measured.length || !r.budgets) return '';
  const budgets = r.budgets;
  const devices = r.projects.map((p) => p.name);
  const measuredPages = new Set(measured.filter((x) => x.measured?.web_vitals || x.measured?.page_weight).map((x) => x.variant ?? ''));
  // known pages in page order, then any other
  const pages = [...Object.keys(PAGE_NAMES).filter((page) => measuredPages.has(page)), ...[...measuredPages].filter((page) => !PAGE_NAMES[page])];
  const cards = pages.map((page, i) => pageCard(page, measured.filter((x) => (x.variant ?? '') === page), budgets, devices, i)).join('');
  const budgetsLink = profile.repo ? ext(`${profile.repo}/blob/main/e2e/config/performance.yaml`, `${ui('perf.budgets')}${icons.external}`) : '';
  return `
    <section class="perf" aria-labelledby="report-perf">
      <h2 class="subhead rv" id="report-perf">${ui('perf.title')}</h2>
      <p class="perf__lead rv">${ui('perf.lead')} ${budgetsLink}</p>
      <ul class="perf-grid">${cards}
      </ul>
      ${coreCard(measured.filter((x) => x.measured?.core_draws), devices)}
    </section>`;
}
