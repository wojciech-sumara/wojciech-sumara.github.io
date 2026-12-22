// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLang, initialLang, onLangChange, setLang, t } from './i18n';

const STORAGE_KEY = 'portfolio.lang';
const openAt = (address: string) => history.replaceState(null, '', address);

beforeEach(() => {
  localStorage.clear();
  openAt('/');
  document.body.innerHTML = '';
  setLang('en', false);
});

describe('initialLang', () => {
  it('starts in English', () => {
    expect(initialLang()).toBe('en');
  });

  it('remembers the language chosen before', () => {
    localStorage.setItem(STORAGE_KEY, 'pl');
    expect(initialLang()).toBe('pl');
  });

  it('takes ?lang= in the address over the remembered choice (a link to the Polish version)', () => {
    localStorage.setItem(STORAGE_KEY, 'en');
    openAt('/?lang=pl');
    expect(initialLang()).toBe('pl');
  });

  it('ignores a language the site does not have', () => {
    localStorage.setItem(STORAGE_KEY, 'de');
    openAt('/?lang=<script>');
    expect(initialLang()).toBe('en');
  });

  it('starts in English when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(initialLang()).toBe('en');
  });
});

describe('setLang', () => {
  it('switches the page: <html lang>, the texts marked data-i18n and the pressed language button', () => {
    document.body.innerHTML = `
      <p data-i18n="form.send">Transmit message</p>
      <button data-lang="en" aria-pressed="true"></button><button data-lang="pl" aria-pressed="false"></button>`;
    setLang('pl');
    expect(document.documentElement.lang).toBe('pl');
    expect(document.querySelector('[data-i18n]')?.textContent).toBe('Wyślij wiadomość');
    expect(document.querySelector('[data-lang="pl"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-lang="en"]')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('remembers the choice and keeps ?lang= in the address in step with it', () => {
    openAt('/?lang=en#contact');
    setLang('pl');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('pl');
    expect(location.search).toBe('?lang=pl');
    expect(location.hash).toBe('#contact');
  });

  it('does not remember a language set only for this page view', () => {
    setLang('pl', false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(getLang()).toBe('pl');
  });

  it('tells every listener the new language', () => {
    const heard: string[] = [];
    onLangChange((lang) => heard.push(lang));
    setLang('pl');
    expect(heard.at(-1)).toBe('pl');
  });
});

describe('t', () => {
  it('gives a text in the current language', () => {
    expect(t('form.send')).toBe('Transmit message');
    setLang('pl', false);
    expect(t('form.send')).toBe('Wyślij wiadomość');
  });
});
