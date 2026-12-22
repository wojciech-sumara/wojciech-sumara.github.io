import { scramble } from './scramble';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Bilingual titles hold one <span data-l> per language: decode the visible one. */
function decodeTitle(title: HTMLElement): void {
  const lang = document.documentElement.lang;
  const target = title.querySelector<HTMLElement>(`[data-l="${lang}"]`) ?? title;
  scramble(target, target.textContent ?? '', 900);
}

/** A number that counts up takes the width of its final value from the start, so nothing around it moves
 * (a label next to it would wrap to another line as the number grows). Digits are of equal width (CSS).
 * The page holds the final value (what a browser without JavaScript shows); it counts from 0 when it scrolls in. */
function reserveWidth(el: HTMLElement): void {
  el.style.minWidth = `${String(Number(el.dataset.count) || 0).length}ch`;
  if (!reducedMotion()) el.textContent = '0';
}

function countUp(el: HTMLElement): void {
  const target = Number(el.dataset.count) || 0;
  if (reducedMotion()) {
    el.textContent = String(target);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / 1600);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 4))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let revealer: IntersectionObserver | undefined;

/**
 * Elements with class "rv" get "is-in" when they scroll into view (CSS does the animation).
 * Call again with the new part of the page after rendering more content.
 */
export function initReveal(root: ParentNode = document): void {
  const io = (revealer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.classList.add('is-in');
        io.unobserve(el);
        el.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
        const title = el.querySelector<HTMLElement>('[data-decode]');
        if (title) decodeTitle(title);
      }
    },
    // An element appears once its top edge is above 88% of the screen height, whatever its size.
    // A threshold such as "12% of the element is visible" never fires for an element many screens tall
    // (the table of a long test report), so it would stay hidden.
    { threshold: 0, rootMargin: '0px 0px -12% 0px' },
  ));
  root.querySelectorAll<HTMLElement>('[data-count]').forEach(reserveWidth);
  root.querySelectorAll('.rv:not(.is-in)').forEach((el) => io.observe(el));
}

/** Timeline lines (Experience, Courses & certificates) "draw" themselves while scrolling. */
export function initTimeline(): void {
  const timelines = [...document.querySelectorAll<HTMLElement>('[data-timeline]')];
  if (!timelines.length) return;
  let queued = false;
  const update = () => {
    queued = false;
    for (const timeline of timelines) {
      const r = timeline.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.65 - r.top) / r.height)).toFixed(4);
      if (timeline.style.getPropertyValue('--p') !== p) timeline.style.setProperty('--p', p);
    }
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
}

/** Highlights the menu link of the section in the middle of the screen. */
export function initNavSpy(): void {
  const links = new Map<string, HTMLAnchorElement>();
  document.querySelectorAll<HTMLAnchorElement>('[data-nav] a[href^="#"]').forEach((a) => links.set(a.hash.slice(1), a));
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((a) => a.classList.remove('is-active'));
        links.get(entry.target.id)?.classList.add('is-active');
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  ['top', ...links.keys()].forEach((id) => {
    const section = document.getElementById(id);
    if (section) io.observe(section);
  });
}
