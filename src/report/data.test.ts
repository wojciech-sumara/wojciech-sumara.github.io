import { describe, expect, it, vi } from 'vitest';
import { areaScore, loadReport, passedCount, type Report, type TestRow } from './data';

const row = (status: TestRow['status'], area?: TestRow['area']): TestRow =>
  ({ title: 't', area, variant: '', project: 'desktop', status, duration: 1, retries: 0 }) as TestRow;

const report = (tests: TestRow[]): Report =>
  ({
    generated: '2026-12-22T08:00:00Z',
    duration: 1000,
    totals: { total: tests.length, passed: 3, failed: 1, flaky: 2, skipped: 0 },
    projects: [{ name: 'desktop', device: 'Desktop Chrome' }],
    tests,
  }) as unknown as Report;

const answer = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });

describe('passedCount', () => {
  it('counts the tests that passed after a retry (flaky) as passed', () => {
    expect(passedCount(report([]))).toBe(5);
  });
});

describe('areaScore', () => {
  const r = report([row('passed', 'security'), row('flaky', 'security'), row('failed', 'security'), row('passed', 'ui'), row('passed')]);

  it('scores one area: passed (a retry included), failed and all', () => {
    expect(areaScore(r, 'security')).toEqual({ passed: 2, failed: 1, total: 3 });
  });

  it('takes a test without an area as a UI test', () => {
    expect(areaScore(r, 'ui')).toEqual({ passed: 2, failed: 0, total: 2 });
  });

  it('scores an area without tests as zero of zero', () => {
    expect(areaScore(r, 'performance')).toEqual({ passed: 0, failed: 0, total: 0 });
  });
});

describe('loadReport', () => {
  it('returns the report the run wrote', async () => {
    const written = report([row('passed')]);
    vi.stubGlobal('fetch', answer(200, written));
    await expect(loadReport('report/results.json')).resolves.toEqual(written);
  });

  it('asks the server whether the file changed (a new deployment replaces it)', async () => {
    const fetch = answer(200, report([]));
    vi.stubGlobal('fetch', fetch);
    await loadReport('report/results.json');
    expect(fetch).toHaveBeenCalledWith('report/results.json', { cache: 'no-cache' });
  });

  it.each([
    ['the file is missing', answer(404, null)],
    ['the run has not written it yet', answer(200, { pending: true })],
    ['it has no tests', answer(200, { totals: {} })],
    ['it is not JSON', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.reject(new SyntaxError('bad')) })],
    ['the network fails', vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))],
  ])('returns null when %s', async (_, fetch) => {
    vi.stubGlobal('fetch', fetch);
    await expect(loadReport('report/results.json')).resolves.toBeNull();
  });
});
