import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '../styles/base.css';
import '../styles/shell.css';

import { bindLangButtons, initialLang, setLang } from '../i18n';
import { initSonar, initTabTitle, initTargetLock } from '../fx/hud';
import { initReveal } from '../fx/reveal';
import { initStarfield } from '../fx/starfield';
import { renderFooter } from './footer';
import { showFrameGuard } from './frameGuard';
import type { PageId } from './pages';

/**
 * The shared start of every page. Call it after the page has rendered its content:
 * it sets the language (texts marked data-i18n) and starts the reveal animations.
 */
export function initShell(page: PageId): void {
  showFrameGuard();
  const footer = document.querySelector<HTMLElement>('[data-footer]');
  if (footer) footer.innerHTML = renderFooter(page);

  setLang(initialLang(), false);
  bindLangButtons();
  initTopbar();
  initReveal();
  initTargetLock();
  initSonar();
  initTabTitle();

  const stars = document.querySelector<HTMLCanvasElement>('[data-starfield]');
  if (stars) initStarfield(stars, { behindHero: page === 'home' });
}

/** Header: solid background after scrolling, mobile menu (button, Escape, link click). */
function initTopbar(): void {
  const topbar = document.querySelector<HTMLElement>('[data-topbar]');
  if (!topbar) return;
  const onScroll = () => topbar.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const menuBtn = topbar.querySelector<HTMLButtonElement>('[data-menu-btn]');
  const close = () => {
    topbar.classList.remove('is-open');
    menuBtn?.setAttribute('aria-expanded', 'false');
  };
  menuBtn?.addEventListener('click', () => {
    const open = topbar.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  topbar.querySelectorAll('[data-nav] a').forEach((a) => a.addEventListener('click', close));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !topbar.classList.contains('is-open')) return;
    close();
    menuBtn?.focus();
  });
  initMoreMenu(topbar);
}

/**
 * "More" in the menu: the button opens and closes the list (on a mouse, hovering opens it too: CSS).
 * Escape, a click elsewhere or moving the focus out of it closes it. In the mobile menu the list
 * is always shown (CSS), so the button is hidden there.
 */
function initMoreMenu(topbar: HTMLElement): void {
  const more = topbar.querySelector<HTMLElement>('[data-more]');
  const button = more?.querySelector<HTMLButtonElement>('[data-more-btn]');
  if (!more || !button) return;
  const setOpen = (open: boolean) => {
    more.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(!more.classList.contains('is-open')));
  document.addEventListener('pointerdown', (e) => {
    if (!more.contains(e.target as Node)) setOpen(false);
  });
  more.addEventListener('focusout', (e) => {
    if (!more.contains(e.relatedTarget as Node | null)) setOpen(false);
  });
  more.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !more.classList.contains('is-open')) return;
    e.stopPropagation();
    setOpen(false);
    button.focus();
  });
}
