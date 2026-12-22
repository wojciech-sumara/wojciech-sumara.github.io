import type { LList, Text } from './types';

export interface Job {
  period: Text;
  role: Text;
  company: string;
  place?: Text;
  points: LList;
  tags?: string[];
}

/** Work history, newest first. Text in [brackets] is a placeholder. */
export const experience: Job[] = [
  {
    period: { en: '[2023] — present', pl: '[2023] — obecnie' },
    role: 'QA Engineer',
    company: '[Company]',
    place: { en: '[City] · [remote / hybrid]', pl: '[Miasto] · [zdalnie / hybrydowo]' },
    points: {
      en: [
        '[What you test and how, e.g. web and API testing of …]',
        '[A result with a number, e.g. cut regression time by 40% by …]',
        '[A tool or process you introduced]',
      ],
      pl: [
        '[Co i jak testujesz, np. testy aplikacji webowej i API …]',
        '[Efekt z liczbą, np. skróciłem regresję o 40% dzięki …]',
        '[Narzędzie lub proces, który wprowadziłeś]',
      ],
    },
    tags: ['[tool]', '[tool]', '[tool]'],
  },
  {
    period: '[2021] — [2023]',
    role: '[Position]',
    company: '[Company]',
    place: { en: '[City]', pl: '[Miasto]' },
    points: {
      en: ['[Responsibility or achievement]', '[Responsibility or achievement]'],
      pl: ['[Obowiązek lub osiągnięcie]', '[Obowiązek lub osiągnięcie]'],
    },
    tags: ['[tool]', '[tool]'],
  },
];
