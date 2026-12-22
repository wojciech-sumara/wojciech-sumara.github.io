import { texts, type TextKey } from './content/texts';

export type Lang = keyof typeof texts;

const STORAGE_KEY = 'portfolio.lang';
let current: Lang = 'en';
const listeners = new Set<(lang: Lang) => void>();

function isLang(v: unknown): v is Lang {
  return v === 'en' || v === 'pl';
}

/** ?lang=pl in the URL wins, then the saved choice, then English. */
export function initialLang(): Lang {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (isLang(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {
    /* storage blocked: fall through */
  }
  return 'en';
}

export function t(key: TextKey): string {
  return texts[current][key] ?? texts.en[key] ?? key;
}

export function getLang(): Lang {
  return current;
}

export function onLangChange(fn: (lang: Lang) => void): void {
  listeners.add(fn);
}

export function setLang(lang: Lang, persist = true): void {
  current = lang;
  document.documentElement.lang = lang;

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const value = (texts[lang] as Record<string, string>)[el.dataset.i18n ?? ''];
    if (value !== undefined) el.textContent = value;
  });
  document.querySelectorAll<HTMLElement>('[data-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
  });

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url);
    }
  }
  listeners.forEach((fn) => fn(lang));
}

export function bindLangButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      if (isLang(lang) && lang !== current) setLang(lang);
    });
  });
}
