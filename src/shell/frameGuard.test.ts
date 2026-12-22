// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { setLang } from '../i18n';
import { showFrameGuard } from './frameGuard';

beforeEach(() => {
  document.documentElement.className = '';
  document.body.innerHTML = '<main>the page</main>';
  setLang('en', false);
});

describe('showFrameGuard', () => {
  it('does nothing on a page in its own tab', () => {
    expect(showFrameGuard()).toBe(false);
    expect(document.querySelector('.frame-guard')).toBeNull();
  });

  it('inside a frame (marked by public/frame-guard.js) shows a link that opens the page in its own tab', () => {
    document.documentElement.classList.add('is-framed');
    expect(showFrameGuard()).toBe(true);
    const link = document.querySelector<HTMLAnchorElement>('.frame-guard a');
    expect(link?.getAttribute('href')).toBe(location.href);
    expect(link?.target).toBe('_top');
    expect(document.querySelector('.frame-guard')?.getAttribute('role')).toBe('alert');
  });
});
