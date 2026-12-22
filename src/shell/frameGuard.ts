import { ui } from '../render/html';

/**
 * Inside a frame (public/frame-guard.js has marked <html class="is-framed"> and CSS hides the page), shows only a note
 * with a link that opens the page in its own tab. The link works on a click; the page never moves the top window by
 * itself (browsers block that without a click, with an error in the console). Returns whether the page is framed.
 */
export function showFrameGuard(): boolean {
  const html = document.documentElement;
  if (!html.classList.contains('is-framed')) return false;
  const note = document.createElement('div');
  note.className = 'frame-guard';
  note.setAttribute('role', 'alert');
  note.innerHTML = `
    <p class="frame-guard__title">${ui('frame.title')}</p>
    <p>${ui('frame.text')}</p>
    <a class="btn btn--primary" target="_top" rel="noopener">${ui('frame.open')}</a>`;
  note.querySelector('a')?.setAttribute('href', location.href);
  document.body.append(note);
  return true;
}
