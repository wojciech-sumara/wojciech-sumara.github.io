import type { L, LList } from './types';

export interface Goal {
  stage: L;
  horizon: L;
  /** 0–100: how far along this stage is */
  progress: number;
  items: LList;
}

/** Goals as a mission plan, three stages. Text in [brackets] is a placeholder. */
export const goals: Goal[] = [
  {
    stage: { en: 'Launch', pl: 'Start' },
    horizon: { en: 'Now', pl: 'Teraz' },
    progress: 60,
    items: {
      en: ['Finish the Sekurak courses I have started', '[Goal]'],
      pl: ['Ukończyć rozpoczęte kursy Sekuraka', '[Cel]'],
    },
  },
  {
    stage: { en: 'Orbit', pl: 'Orbita' },
    horizon: { en: 'Next 12 months', pl: 'Najbliższe 12 miesięcy' },
    progress: 20,
    items: {
      en: ['Test application security in real projects', '[Goal]'],
      pl: ['Testować bezpieczeństwo aplikacji w prawdziwych projektach', '[Cel]'],
    },
  },
  {
    stage: { en: 'Deep space', pl: 'Głęboki kosmos' },
    horizon: { en: 'Long term', pl: 'Długoterminowo' },
    progress: 0,
    items: {
      en: ['[e.g. become an application security tester / pentester]'],
      pl: ['[np. zostać testerem bezpieczeństwa aplikacji / pentesterem]'],
    },
  },
];
