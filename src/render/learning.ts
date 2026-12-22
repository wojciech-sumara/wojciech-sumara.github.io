import { learning } from '../content/learning';
import { ext, tx, ui } from './html';

const SEGMENTS = 10;

/**
 * "Now learning" (src/content/learning.ts): the course and a bar of ten segments. vite.config.ts writes it into
 * index.html while building, so it is there from the first paint and nothing below it moves. Twice: in the HUD
 * next to the core (wide screens) and under the buttons (narrow screens, where the HUD is hidden); CSS shows one.
 */
export function renderLearning(place: 'hud' | 'hero'): string {
  const { course, progress, url } = learning;
  if (!(typeof course === 'string' ? course : course.en).trim()) return '';
  const value = Math.round(Math.min(100, Math.max(0, progress)));
  const done = Math.floor(value / SEGMENTS);
  const id = `learn-course-${place}`;
  const segments = Array.from(
    { length: SEGMENTS },
    (_, i) => `<i class="${i < done ? 'is-on' : i === done ? 'is-now' : ''}" style="--i:${i}"></i>`,
  ).join('');
  const reveal = place === 'hero' ? ' reveal' : '';
  return `<div class="learn learn--${place}${reveal}" data-learning style="--to:${value}${place === 'hero' ? ';--d:0.8s' : ''}">
          <span class="learn__label">${ui('learn.label')}</span>
          <span class="learn__course" id="${id}">${url ? ext(url, tx(course), 'learn__link') : tx(course)}</span>
          <span class="learn__progress">
            <span class="learn__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" aria-labelledby="${id}">${segments}</span>
            <span class="learn__value" aria-hidden="true"></span>
          </span>
        </div>`;
}
