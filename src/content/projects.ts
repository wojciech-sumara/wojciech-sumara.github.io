import type { L, Text } from './types';

export interface Project {
  title: Text;
  description: L;
  tags: string[];
  /** Links; empty = button hidden. */
  github?: string;
  demo?: string;
  /** Link to this site's test report page (only for "This portfolio"). */
  report?: string;
}

/** Projects. Text in [brackets] is a placeholder. */
export const projects: Project[] = [
  {
    title: { en: 'This portfolio', pl: 'To portfolio' },
    description: {
      en: 'Interactive site with a real-time WebGL core that follows the cursor, bilingual content and automated tests in CI.',
      pl: 'Interaktywna strona z rdzeniem WebGL śledzącym kursor w czasie rzeczywistym, dwujęzyczną treścią i automatycznymi testami w CI.',
    },
    tags: ['Three.js', 'GLSL', 'TypeScript', 'Vite', 'Playwright', 'GitHub Actions'],
    github: 'https://github.com/wojciech-sumara/wojciech-sumara.github.io',
    demo: '',
    report: 'report/',
  },
  {
    title: '[Project name]',
    description: {
      en: '[What it is, what problem it solves, your role and the result.]',
      pl: '[Co to jest, jaki problem rozwiązuje, Twoja rola i efekt.]',
    },
    tags: ['[tech]', '[tech]'],
    github: '',
    demo: '',
  },
  {
    title: '[Project name]',
    description: {
      en: '[What it is, what problem it solves, your role and the result.]',
      pl: '[Co to jest, jaki problem rozwiązuje, Twoja rola i efekt.]',
    },
    tags: ['[tech]', '[tech]'],
    github: '',
    demo: '',
  },
];
