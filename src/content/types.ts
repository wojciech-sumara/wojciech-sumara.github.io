export type Lang = 'en' | 'pl';

/** A text in both languages. */
export interface L {
  en: string;
  pl: string;
}

/** One text for both languages ('Playwright') or separate versions ({ en, pl }). */
export type Text = string | L;

/** A list of texts in both languages (e.g. bullet points). */
export interface LList {
  en: string[];
  pl: string[];
}
