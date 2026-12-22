import type { LList, Text } from '../content/types';
import { esc, tx, txList } from './html';

/** One card on a timeline. Experience and Courses & certificates share this markup, so they look the same. */
export interface TimelineEntry {
  title: Text;
  /** Company, school or issuer (cyan line under the title). */
  org: string;
  /** Shown after the organisation, e.g. the place or the kind (already rendered HTML). */
  meta?: string;
  /** Amber badge on the right. */
  period: Text;
  points?: LList;
  tags?: string[];
  /** Optional HTML at the bottom of the card, e.g. a "Verify" link. */
  extra?: string;
}

export function timeline(entries: TimelineEntry[]): string {
  const items = entries
    .map(
      (e) => `
      <li class="timeline__item rv">
        <span class="timeline__node" aria-hidden="true"></span>
        <article class="entry panel">
          <header class="entry__head">
            <div>
              <h3 class="entry__title">${tx(e.title)}</h3>
              <p class="entry__org">${esc(e.org)}${e.meta ? ` <span class="entry__meta">· ${e.meta}</span>` : ''}</p>
            </div>
            <span class="entry__period">${tx(e.period)}</span>
          </header>
          ${e.points ? txList(e.points, 'entry__points') : ''}
          ${e.tags?.length ? `<ul class="tags">${e.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          ${e.extra ?? ''}
        </article>
      </li>`,
    )
    .join('');

  return `
    <div class="timeline" data-timeline>
      <span class="timeline__track" aria-hidden="true"><span class="timeline__progress"></span></span>
      <ol class="timeline__list">${items}</ol>
    </div>`;
}
