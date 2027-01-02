import type { Lang } from '../content/types';
import { getLang, onLangChange } from '../i18n';
import { encode, learning, vectorOf, type Tokenizer } from './bpe';
import { corpusText } from './corpus';
import { pointsLitBy } from './layout';
import { tokenize } from './model';

/**
 * The token demo: the sentence in the field cut into tokens by a tokenizer learned from the page's text (src/ai/bpe.ts)
 * as you type. Every token shows its number and a made-up vector; words the map of meanings knows light up on it.
 * The tokenizer learns in short slices once the demo comes near the screen, so the page never stalls.
 */
export function initTokens(root: HTMLElement): void {
  const input = root.querySelector<HTMLInputElement>('[data-tokens-input]');
  const list = root.querySelector<HTMLElement>('[data-tokens-list]');
  const count = root.querySelector<HTMLElement>('[data-tokens-count]');
  const map = root.querySelector<SVGSVGElement>('[data-tokens-map]');
  if (!input || !list || !count) return;
  const field: HTMLInputElement = input;
  const chips: HTMLElement = list;
  const counter: HTMLElement = count;
  const tokenizers: Partial<Record<Lang, Tokenizer>> = {};
  const learningNow: Partial<Record<Lang, boolean>> = {};
  let shown = '';

  /** Learns the tokenizer of a language a few merges at a time, between frames. */
  function learn(lang: Lang): void {
    if (tokenizers[lang] || learningNow[lang]) return;
    learningNow[lang] = true;
    const steps = learning(corpusText(lang));
    const slice = () => {
      const until = performance.now() + 8;
      for (;;) {
        const next = steps.next();
        if (next.done) {
          tokenizers[lang] = next.value;
          learningNow[lang] = false;
          if (lang === getLang()) show(true);
          return;
        }
        if (performance.now() > until) break;
      }
      setTimeout(slice, 0);
    };
    slice();
  }

  function show(force = false): void {
    const lang = getLang();
    const text = field.value;
    const tok = tokenizers[lang];
    if (map) {
      const lit = new Set(pointsLitBy(tokenize(text), lang));
      map.querySelectorAll<SVGGElement>('[data-map-point]').forEach((p) => p.classList.toggle('is-lit', lit.has(p.dataset.mapPoint ?? '')));
    }
    if (!tok) {
      counter.textContent = '…';
      return learn(lang);
    }
    const key = `${lang}\u0000${text}`;
    if (key === shown && !force) return;
    const before = new Set([...chips.children].map((c) => c.getAttribute('data-key')));
    shown = key;
    const tokens = encode(tok, text);
    counter.textContent = String(tokens.length);
    chips.replaceChildren(
      ...tokens.map((t, i) => {
        const li = document.createElement('li');
        li.className = `ai-token${t.space ? ' is-spaced' : ''}${t.id === 0 ? ' is-unknown' : ''}`;
        const chipKey = `${i}:${t.text}`;
        li.dataset.key = chipKey;
        if (!before.has(chipKey)) li.classList.add('is-new');
        li.style.setProperty('--h', String((t.id * 47) % 360));
        li.style.setProperty('--i', String(Math.min(i, 20)));
        const word = document.createElement('span');
        word.className = 'ai-token__text';
        word.textContent = t.text;
        const id = document.createElement('span');
        id.className = 'ai-token__id';
        id.textContent = String(t.id);
        const vec = document.createElement('span');
        vec.className = 'ai-token__vec';
        vec.setAttribute('aria-hidden', 'true');
        for (const v of vectorOf(t.text)) {
          const bar = document.createElement('span');
          bar.style.setProperty('--v', v.toFixed(2));
          vec.append(bar);
        }
        li.append(word, id, vec);
        return li;
      }),
    );
  }

  field.addEventListener('input', () => show());
  onLangChange((lang) => {
    // the sample sentence follows the language, unless it has been changed
    const other = lang === 'pl' ? field.dataset.sampleEn : field.dataset.samplePl;
    if (field.value === other) field.value = (lang === 'pl' ? field.dataset.samplePl : field.dataset.sampleEn) ?? field.value;
    show(true);
  });
  new IntersectionObserver(
    ([entry], io) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      if (getLang() === 'pl' && field.value === field.dataset.sampleEn) field.value = field.dataset.samplePl ?? field.value;
      show(true);
    },
    { rootMargin: '400px 0px' },
  ).observe(root);
}
