import type { L } from '../content/types';

/**
 * Where things stand in the drawings of the AI page, shared by the page written while building (src/render/ai.ts)
 * and the scripts that bring it to life.
 */

interface Point {
  x: number;
  y: number;
}

/** The network to try: three inputs, four hidden neurons, two answers (an SVG of width × height). */
export const PLAY_LAYOUT: { width: number; height: number; inputs: Point[]; hidden: Point[]; outputs: Point[] } = {
  width: 360,
  height: 220,
  inputs: [
    { x: 36, y: 50 },
    { x: 36, y: 110 },
    { x: 36, y: 170 },
  ],
  hidden: [
    { x: 180, y: 32 },
    { x: 180, y: 86 },
    { x: 180, y: 140 },
    { x: 180, y: 194 },
  ],
  outputs: [
    { x: 324, y: 80 },
    { x: 324, y: 140 },
  ],
};

export type MapGroup = 'animals' | 'feelings' | 'ai' | 'testing' | 'web';

export interface MapPoint {
  id: string;
  group: MapGroup;
  x: number;
  y: number;
  label: L;
  /** the beginnings of the words that light it up, in each language */
  stems: { en: string[]; pl: string[] };
}

/**
 * The map of meanings of the token demo: words that mean similar things close together (as embeddings put them),
 * in five groups (an SVG of 400 × 240).
 */
export const MAP_POINTS: MapPoint[] = [
  { id: 'cat', group: 'animals', x: 46, y: 48, label: { en: 'cat', pl: 'kot' }, stems: { en: ['cat'], pl: ['kot'] } },
  { id: 'dog', group: 'animals', x: 96, y: 66, label: { en: 'dog', pl: 'pies' }, stems: { en: ['dog'], pl: ['pies', 'psa', 'psy', 'psem'] } },
  { id: 'horse', group: 'animals', x: 52, y: 100, label: { en: 'horse', pl: 'koń' }, stems: { en: ['horse'], pl: ['koń', 'koni'] } },
  { id: 'bird', group: 'animals', x: 118, y: 30, label: { en: 'bird', pl: 'ptak' }, stems: { en: ['bird'], pl: ['ptak'] } },
  { id: 'happy', group: 'feelings', x: 50, y: 168, label: { en: 'happy', pl: 'szczęście' }, stems: { en: ['happ'], pl: ['szczęś'] } },
  { id: 'sad', group: 'feelings', x: 112, y: 160, label: { en: 'sad', pl: 'smutek' }, stems: { en: ['sad'], pl: ['smut'] } },
  { id: 'love', group: 'feelings', x: 70, y: 214, label: { en: 'love', pl: 'miłość' }, stems: { en: ['love', 'loving'], pl: ['miło', 'kocha'] } },
  { id: 'fear', group: 'feelings', x: 132, y: 206, label: { en: 'fear', pl: 'strach' }, stems: { en: ['fear', 'afraid'], pl: ['strach', 'boi'] } },
  { id: 'model', group: 'ai', x: 196, y: 96, label: { en: 'model', pl: 'model' }, stems: { en: ['model'], pl: ['model'] } },
  { id: 'network', group: 'ai', x: 240, y: 122, label: { en: 'network', pl: 'sieć' }, stems: { en: ['network'], pl: ['sieć', 'sieci'] } },
  { id: 'neuron', group: 'ai', x: 184, y: 146, label: { en: 'neuron', pl: 'neuron' }, stems: { en: ['neuron'], pl: ['neuron'] } },
  { id: 'agent', group: 'ai', x: 226, y: 172, label: { en: 'agent', pl: 'agent' }, stems: { en: ['agent'], pl: ['agen'] } },
  { id: 'token', group: 'ai', x: 160, y: 118, label: { en: 'token', pl: 'token' }, stems: { en: ['token'], pl: ['token'] } },
  { id: 'test', group: 'testing', x: 298, y: 42, label: { en: 'test', pl: 'test' }, stems: { en: ['test'], pl: ['test'] } },
  { id: 'bug', group: 'testing', x: 352, y: 58, label: { en: 'bug', pl: 'błąd' }, stems: { en: ['bug'], pl: ['błąd', 'błęd'] } },
  { id: 'flaky', group: 'testing', x: 290, y: 92, label: { en: 'flaky', pl: 'niestabilny' }, stems: { en: ['flak'], pl: ['niestabil'] } },
  { id: 'automation', group: 'testing', x: 350, y: 104, label: { en: 'automation', pl: 'automatyzacja' }, stems: { en: ['automat'], pl: ['automat'] } },
  { id: 'page', group: 'web', x: 300, y: 166, label: { en: 'page', pl: 'strona' }, stems: { en: ['page', 'website'], pl: ['stron'] } },
  { id: 'login', group: 'web', x: 354, y: 184, label: { en: 'login', pl: 'logowanie' }, stems: { en: ['login', 'log-in', 'sign'], pl: ['logow', 'zalog'] } },
  { id: 'button', group: 'web', x: 290, y: 214, label: { en: 'button', pl: 'przycisk' }, stems: { en: ['button'], pl: ['przycisk'] } },
  { id: 'browser', group: 'web', x: 352, y: 224, label: { en: 'browser', pl: 'przeglądarka' }, stems: { en: ['browser'], pl: ['przeglądar'] } },
];

/** The points of the map that the words of a text light up, in a language. */
export function pointsLitBy(words: string[], lang: 'en' | 'pl'): string[] {
  const lower = words.map((w) => w.toLowerCase());
  return MAP_POINTS.filter((p) => lower.some((w) => p.stems[lang].some((s) => w.startsWith(s)))).map((p) => p.id);
}
