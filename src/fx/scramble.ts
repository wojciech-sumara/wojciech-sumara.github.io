const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/';
const running = new WeakMap<HTMLElement, number>();

/** "Decodes" text: random glyphs resolve into the final text from left to right. */
export function scramble(el: HTMLElement, finalText: string, duration = 1100): void {
  el.setAttribute('aria-label', finalText);
  const prev = running.get(el);
  if (prev) cancelAnimationFrame(prev);
  // Random glyphs are wider or narrower than the letters, so the text could wrap onto more or fewer lines and
  // push everything below it up and down (layout shift, CLS). Its box keeps the final height while decoding.
  let box = el;
  while (getComputedStyle(box).display === 'inline' && box.parentElement) box = box.parentElement;
  el.textContent = finalText;
  box.style.height = '';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.style.height = `${box.getBoundingClientRect().height}px`;

  const start = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / duration);
    const revealed = Math.floor(p * finalText.length);
    let out = '';
    for (let i = 0; i < finalText.length; i++) {
      const ch = finalText[i];
      out += i < revealed || ch === ' ' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (p < 1) {
      running.set(el, requestAnimationFrame(step));
    } else {
      running.delete(el);
      box.style.height = '';
    }
  };
  running.set(el, requestAnimationFrame(step));
}
