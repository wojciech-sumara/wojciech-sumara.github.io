import type { Text } from './types';

/**
 * "Now learning" in the hero: the course you are taking now and how far along you are. Shown in the HUD next to the
 * core (under the buttons on a phone). Text in [brackets] is a placeholder; an empty course hides the box.
 */
export const learning: {
  course: Text;
  /** Progress in percent, 0–100: ten segments of the bar light up, the one in progress blinks with the core's pulse. */
  progress: number;
  /** Optional link to the course page; empty = the name is plain text. */
  url?: string;
} = {
  course: { en: '[Course I am taking now]', pl: '[Kurs, który teraz robię]' },
  progress: 40,
  url: '',
};
