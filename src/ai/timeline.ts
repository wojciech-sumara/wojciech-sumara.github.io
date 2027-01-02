import { reducedMotion } from '../tech/glow';

/**
 * The history of AI lights up while scrolling: the rail fills up to the reading line with a comet at its tip, every
 * event it reaches lights up with a burst (is-lit), and the year beside the rail counts on between the events. In the
 * winters the rail and the year turn frosty. With reduced motion the same happens without the burst (CSS).
 */
export function initAiTimeline(root: HTMLElement): void {
  const events = [...root.querySelectorAll<HTMLElement>('.ai-event')];
  const year = root.querySelector<HTMLElement>('[data-ai-year]');
  const years = events.map((e) => Number(e.dataset.year));
  if (!events.length) return;
  root.classList.add('is-live');
  let queued = false;
  let shown = '';

  const update = () => {
    queued = false;
    const line = window.innerHeight * 0.6;
    const box = root.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (line - box.top) / box.height));
    root.style.setProperty('--p', p.toFixed(4));
    // the events the reading line has passed, and where it is between the last of them and the next
    const marks = events.map((e) => {
      const r = e.querySelector('.ai-event__node')?.getBoundingClientRect() ?? e.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    let lit = -1;
    events.forEach((e, i) => {
      const on = marks[i] <= line;
      if (on) lit = i;
      if (on !== e.classList.contains('is-lit')) e.classList.toggle('is-lit', on);
    });
    let value = years[0];
    if (lit >= 0) {
      const next = Math.min(lit + 1, events.length - 1);
      const between = next === lit ? 0 : Math.min(1, Math.max(0, (line - marks[lit]) / (marks[next] - marks[lit])));
      value = Math.floor(years[lit] + (years[next] - years[lit]) * between);
    }
    const winter = lit >= 0 && events[lit].classList.contains('ai-event--winter');
    root.classList.toggle('is-winter', winter);
    if (year && String(value) !== shown) year.textContent = shown = String(value);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  if (reducedMotion()) root.classList.add('is-still');
  update();
}
