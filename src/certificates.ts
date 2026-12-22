import { certificates } from './content/certificates';
import type { Text } from './content/types';
import { getLang, t } from './i18n';
import { tx, ui } from './render/html';

/**
 * The certificate preview: "Show certificate" opens a window that unfolds like a projected hologram (CSS);
 * ← / → (buttons or keys) page through the certificates that have a scan, Escape, the × button or a click
 * outside the window closes it (folding back), and the focus returns to the button that opened it.
 */
export function initCertViewer(): void {
  const viewer = document.querySelector<HTMLDialogElement>('[data-cert-viewer]');
  if (!viewer) return;
  const $ = <T extends HTMLElement>(selector: string) => viewer.querySelector<T>(selector)!;
  const frame = $<HTMLElement>('[data-cert-frame]');
  const img = $<HTMLImageElement>('[data-cert-img]');
  const stage = $<HTMLElement>('[data-cert-stage]');
  const verify = $<HTMLAnchorElement>('[data-cert-verify]');
  const full = $<HTMLAnchorElement>('[data-cert-full]');
  const prev = $<HTMLButtonElement>('[data-cert-prev]');
  const next = $<HTMLButtonElement>('[data-cert-next]');

  // positions in `certificates` of those with a scan, in the order of the page
  const shown = certificates.flatMap((c, i) => (c.image ? [i] : []));
  const plain = (v: Text) => (typeof v === 'string' ? v : v[getLang()]);
  let at = 0;
  let opener: HTMLElement | null = null;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const show = (pos: number) => {
    at = (pos + shown.length) % shown.length;
    const c = certificates[shown[at]];
    $<HTMLElement>('[data-cert-kind]').innerHTML = ui(c.kind === 'course' ? 'cert.course' : 'cert.certificate');
    $<HTMLElement>('[data-cert-count]').textContent = shown.length > 1 ? `${at + 1} / ${shown.length}` : '';
    $<HTMLElement>('[data-cert-title]').innerHTML = tx(c.name);
    $<HTMLElement>('[data-cert-issuer]').textContent = c.issuer;
    img.alt = `${t('cert.preview')}: ${plain(c.name)}`;
    // the scan "materializes" again for every certificate
    stage.classList.remove('is-in');
    img.onload = () => {
      void stage.offsetWidth;
      stage.classList.add('is-in');
    };
    img.src = c.image ?? '';
    if (img.complete && img.naturalWidth) img.onload(new Event('load')); // already in the cache
    full.href = c.image ?? '';
    verify.hidden = !c.url;
    if (c.url) verify.href = c.url;
    else verify.removeAttribute('href');
    prev.hidden = next.hidden = shown.length < 2;
  };

  const open = (index: number, from: HTMLElement) => {
    opener = from;
    viewer.classList.remove('is-closing');
    show(shown.indexOf(index));
    viewer.showModal();
    document.documentElement.classList.add('is-locked');
  };

  const finish = () => {
    viewer.classList.remove('is-closing');
    if (viewer.open) viewer.close();
    document.documentElement.classList.remove('is-locked');
    opener?.focus();
  };

  const close = () => {
    if (!viewer.open || viewer.classList.contains('is-closing')) return;
    if (reduced()) return finish();
    viewer.classList.add('is-closing');
    // the window folds back (CSS animation), then closes; the timer covers an animation that never ends
    const timer = window.setTimeout(finish, 600);
    frame.addEventListener(
      'animationend',
      () => {
        window.clearTimeout(timer);
        finish();
      },
      { once: true },
    );
  };

  document.querySelectorAll<HTMLButtonElement>('[data-cert-open]').forEach((button) =>
    button.addEventListener('click', () => open(Number(button.dataset.certOpen), button)),
  );
  $<HTMLButtonElement>('[data-cert-close]').addEventListener('click', close);
  prev.addEventListener('click', () => show(at - 1));
  next.addEventListener('click', () => show(at + 1));
  // Escape: fold the window instead of closing it at once
  viewer.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  // a click on the dimmed page around the window (the dialog itself, outside its frame)
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer) close();
  });
  viewer.addEventListener('keydown', (e) => {
    if (shown.length < 2 || (e.target as HTMLElement).closest('a')) return;
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
}
