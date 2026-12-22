import { t } from '../i18n';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the target lock locks onto. */
const TARGETS = 'a[href], button, input, textarea, select, summary, label[for], [tabindex="0"]';

/**
 * Target lock: four HUD corner brackets close in around the link or button under the mouse, and follow it
 * while the page scrolls. Only with a mouse (no touch screens) and without reduced motion.
 */
export function initTargetLock(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reducedMotion()) return;
  const lock = document.createElement('div');
  lock.className = 'lock';
  lock.dataset.lock = '';
  lock.setAttribute('aria-hidden', 'true');
  lock.innerHTML = '<i></i><i></i><i></i><i></i>';
  document.body.append(lock);

  let target: Element | null = null;
  let frame = 0;
  const place = () => {
    frame = 0;
    if (!target) return;
    const r = target.getBoundingClientRect();
    lock.style.transform = `translate(${r.left}px, ${r.top}px)`;
    lock.style.width = `${r.width}px`;
    lock.style.height = `${r.height}px`;
  };
  const release = () => {
    target = null;
    lock.classList.remove('is-on');
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const hit = (e.target as Element).closest(TARGETS);
    // nothing to lock onto, or the element sits in an open window above the page (the lock stays under it)
    if (!hit || hit.closest('dialog[open]')) return release();
    if (hit === target) return;
    target = hit;
    lock.classList.remove('is-on');
    place();
    void lock.offsetWidth; // start the closing-in again for the new target
    lock.classList.add('is-on');
  });
  document.addEventListener('pointerout', (e) => {
    if (target && !target.contains(e.relatedTarget as Node | null)) release();
  });
  const follow = () => {
    if (target && !frame) frame = requestAnimationFrame(place);
  };
  window.addEventListener('scroll', follow, { passive: true });
  window.addEventListener('resize', follow);
}

/** Sonar: a click (or a tap) sends out two rings from where it lands. Without reduced motion. */
export function initSonar(): void {
  if (reducedMotion()) return;
  let live = 0;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || live >= 6) return;
      const ping = document.createElement('span');
      ping.className = 'ping';
      ping.dataset.ping = '';
      ping.setAttribute('aria-hidden', 'true');
      ping.style.left = `${e.clientX}px`;
      ping.style.top = `${e.clientY}px`;
      document.body.append(ping);
      live += 1;
      const done = () => {
        if (!ping.isConnected) return;
        ping.remove();
        live -= 1;
      };
      // two rings (::before, ::after); the second one starts later, so its end is the end
      ping.addEventListener('animationend', (ev) => ev.pseudoElement === '::after' && done());
      window.setTimeout(done, 1500); // in case the animation never runs (e.g. the tab is in the background)
    },
    { passive: true },
  );
}

/** The tab title calls the visitor back while they are on another tab, and greets them on their return. */
export function initTabTitle(): void {
  let saved = '';
  let timer = 0;
  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(timer);
    if (document.hidden) {
      saved ||= document.title; // kept when the visitor leaves again before the greeting is over
      document.title = t('tab.away');
    } else if (saved) {
      document.title = t('tab.back');
      timer = window.setTimeout(() => {
        document.title = saved;
        saved = '';
      }, 2000);
    }
  });
}
