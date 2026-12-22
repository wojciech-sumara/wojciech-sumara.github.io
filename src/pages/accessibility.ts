import { initShell } from '../shell/shell';
import '../styles/sections.css';
import '../styles/statement.css';

import { initReveal } from '../fx/reveal';
import { onLangChange, t } from '../i18n';
import { esc, ui } from '../render/html';
import { date } from '../render/statement';
import { areaScore, loadReport } from '../report/data';

/** The accessibility statement (accessibility/): written while building (src/render/statement.ts); here the latest checks. */
const root = document.querySelector<HTMLElement>('[data-statement]');

async function showChecks(): Promise<void> {
  const panel = root?.querySelector<HTMLElement>('[data-a11y-live]');
  const score = panel?.querySelector<HTMLElement>('[data-a11y-score]');
  const meta = panel?.querySelector<HTMLElement>('[data-a11y-meta]');
  if (!panel || !score || !meta) return;
  const report = await loadReport('../report/results.json');
  const checks = report ? areaScore(report, 'accessibility') : null;
  if (!report || !checks?.total) {
    panel.classList.add('is-pending');
    meta.innerHTML = ui('a11y.none');
    return;
  }
  score.textContent = `${checks.passed}/${checks.total}`;
  score.classList.add('is-set');
  panel.classList.toggle('is-failed', checks.failed > 0);
  meta.innerHTML = `WCAG 2.2 A + AA · ${esc(report.projects.map((p) => p.name).join(' + '))} · ${date(report.generated, true)}`;
}

function start(): void {
  if (!root) return;
  initShell('accessibility');
  initReveal(root);
  void showChecks();
}

const updateTitle = () => (document.title = `${t('nav.a11y')} · Wojciech Sumara`);
onLangChange(updateTitle);
updateTitle();
start();
