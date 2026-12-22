import { MORE } from '../shell/header';
import { delay, esc, icons, sectionHead, ui } from './html';

/**
 * "More" after Contact: tiles of the subpages and of the source code, the same ones as "More" in the menu. The last
 * line of a tile (data-more-meta) is filled in by src/main.ts (how many notes there are, the result of the latest test
 * run) or comes from MORE.
 */
export function renderMore(index: number): string {
  const tiles = MORE.filter(({ href }) => href)
    .map(({ key, text, href, icon, page, external, meta: line }, i) => {
      const target = external ? `href="${esc(href)}" target="_blank" rel="noopener noreferrer"` : `href="${esc(href)}"`;
      const meta = page ? `<span class="more-tile__meta" data-more-meta="${page}">${line ? esc(line) : ''}</span>` : `<span class="more-tile__meta">GitHub</span>`;
      return `
      <li class="more-grid__item rv" ${delay(i, 110)}>
        <a class="more-tile panel" ${target} data-tilt>
          <span class="more-tile__glare" aria-hidden="true"></span>
          <span class="more-tile__icon" aria-hidden="true">${icon}</span>
          <span class="more-tile__title">${ui(key)}${external ? icons.external : ''}</span>
          <span class="more-tile__text">${ui(text)}</span>
          <span class="more-tile__foot">
            ${meta}
            <span class="more-tile__go" aria-hidden="true">${icons.arrow}</span>
          </span>
        </a>
      </li>`;
    })
    .join('');

  return `
  <section class="section" id="more">
    ${sectionHead(index, 'sec.more')}
    <ul class="more-grid">${tiles}</ul>
  </section>`;
}
