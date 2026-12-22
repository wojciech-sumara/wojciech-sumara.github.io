/**
 * The test report written by the pytest suite (e2e/helpers/site_report.py) at the end of every
 * full run, next to the built site (dist/report/results.json). Until the first run,
 * public/report/results.json holds { "pending": true }, so the file always exists.
 */
export type TestStatus = 'passed' | 'failed' | 'flaky' | 'skipped';

/** The kind of test: the folder of the test in e2e/tests (ui_tests, security_tests …). */
export type TestArea = 'ui' | 'security' | 'accessibility' | 'performance' | 'api';

export interface TestRow {
  /** first line of the test's docstring */
  title: string;
  area?: TestArea;
  /** parameters other than the device, e.g. the page an accessibility test checks */
  variant?: string;
  /** device (desktop, mobile); empty for tests that run without a browser */
  project: string;
  status: TestStatus;
  /** milliseconds */
  duration: number;
  retries: number;
  /** what a performance test measured (e2e: the record_measurement fixture) */
  measured?: Measured;
}

/** Values of the performance tests, named like the budgets (e2e/config/performance.yaml). */
export interface Measured {
  web_vitals?: { lcp_ms: number; cls: number; fcp_ms: number };
  page_weight?: { total_kb: number; script_kb: number; style_kb: number; font_kb: number; image_kb: number; other_kb: number; requests: number };
  /** WebGL drawing calls per second of the 3D core */
  core_draws?: { on_screen: number; off_screen: number };
}

/** The performance budgets of the run (e2e/config/performance.yaml); pages by the id of their test. */
export interface Budgets {
  web_vitals: { lcp_ms: number; cls: number };
  page_weight: Record<string, { total_kb: number; script_kb: number; requests: number }>;
}

export interface Report {
  /** ISO date of the run */
  generated: string;
  /** milliseconds, the whole run */
  duration: number;
  totals: { total: number; passed: number; failed: number; flaky: number; skipped: number };
  /** versions of the tools that ran the tests */
  runner?: { pytest?: string; playwright?: string; python?: string };
  ci: boolean;
  commit?: string;
  commitUrl?: string;
  runUrl?: string;
  runNumber?: string;
  projects: Array<{ name: string; device?: string; viewport?: string }>;
  budgets?: Budgets;
  tests: TestRow[];
}

/** The report, or null while there is none yet (or it cannot be read). */
export async function loadReport(url: string): Promise<Report | null> {
  try {
    // revalidate: a new deployment replaces the file
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const report = data as Partial<Report> & { pending?: boolean };
    if (!report || report.pending || !Array.isArray(report.tests) || !report.totals) return null;
    return report as Report;
  } catch {
    return null;
  }
}

/** The tests of one area (e.g. accessibility): how many passed (a retry included), failed, and all of them. */
export function areaScore(r: Report, area: TestArea): { passed: number; failed: number; total: number } {
  const tests = r.tests.filter((x) => (x.area ?? 'ui') === area);
  return {
    passed: tests.filter((x) => x.status === 'passed' || x.status === 'flaky').length,
    failed: tests.filter((x) => x.status === 'failed').length,
    total: tests.length,
  };
}

/** Tests that passed, including those that needed a retry. */
export const passedCount = (r: Report): number => r.totals.passed + r.totals.flaky;
