// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { corePlace, isWide, NARROW } from './place';

describe('isWide', () => {
  it.each([
    [1920, 1080, true],
    [1280, 720, true],
    [900, 800, true],
    [899, 600, false],
    [1000, 1000, false],
    [412, 915, false],
  ])('%i × %i px: core beside the text = %s', (w, h, wide) => {
    expect(isWide(w, h)).toBe(wide);
  });
});

describe('corePlace', () => {
  it.each([
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
    [768, 1024],
  ])('narrow %i × %i: centred, its dial right under the top bar and in the upper half', (w, h) => {
    const spot = corePlace(w, h);
    const top = h / 2 + spot.y - NARROW.reach * spot.radius;
    expect(spot.x).toBe(0);
    expect(top).toBeCloseTo(NARROW.bar * 16);
    expect(h / 2 + spot.y + NARROW.reach * spot.radius).toBeLessThan(0.6 * h);
    expect(spot.radius).toBeLessThanOrEqual(w * 0.44);
    expect(spot.radius).toBeLessThanOrEqual(h * 0.23);
  });

  it.each([
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ])('wide %i × %i: right of the middle by 8–21%% of the width, vertically centred', (w, h) => {
    const spot = corePlace(w, h);
    expect(spot.y).toBe(0);
    expect(spot.x).toBeGreaterThanOrEqual(0.08 * w - 0.001);
    expect(spot.x).toBeLessThanOrEqual(0.21 * w + 0.001);
    expect(spot.radius).toBeLessThanOrEqual(h * 0.45);
  });

  it('on a large screen moves the core nearer the middle than on a laptop (as a share of the width)', () => {
    expect(corePlace(1920, 1080).x / 1920).toBeLessThan(corePlace(1366, 768).x / 1366);
  });
});
