import type { L, Text } from './types';

export type CourseStatus = 'done' | 'progress' | 'planned';

export interface Course {
  name: Text;
  provider: string;
  status: CourseStatus;
  /** 0–100, used for 'progress' */
  progress?: number;
  year?: string;
}

/** Cybersecurity section. Text in [brackets] is a placeholder; focus areas are EXAMPLES. */
export const security: { intro: L; focus: Text[]; courses: Course[] } = {
  intro: {
    en: 'As a tester I already know how software breaks. Now I am learning to think like an attacker: I take Sekurak courses and grow towards application security testing.',
    pl: 'Jako tester wiem, jak psuje się oprogramowanie. Teraz uczę się myśleć jak atakujący: robię kursy Sekuraka i rozwijam się w stronę testów bezpieczeństwa aplikacji.',
  },

  focus: [
    'OWASP Top 10',
    { en: 'Web application security', pl: 'Bezpieczeństwo aplikacji webowych' },
    { en: 'Authentication & sessions', pl: 'Uwierzytelnianie i sesje' },
    { en: 'Access control', pl: 'Kontrola dostępu' },
    { en: 'API security', pl: 'Bezpieczeństwo API' },
    'Burp Suite',
  ],

  courses: [
    { name: '[Sekurak course name]', provider: 'Sekurak', status: 'done', year: '[2025]' },
    { name: '[Sekurak course name]', provider: 'Sekurak', status: 'progress', progress: 60 },
    { name: { en: '[Next course]', pl: '[Kolejny kurs]' }, provider: '[Provider]', status: 'planned' },
  ],
};

/**
 * Lines "typed" in the terminal when it scrolls into view. Keep them short; "$" lines are
 * commands, "[OK]" lines are green. Afterwards the visitor gets a prompt to type commands
 * (they live in src/terminal/commands.ts).
 */
export const terminalScript: string[] = [
  '$ ./sec-check --target app.local --mode tester',
  '[*] Mapping the attack surface ......... done',
  '[*] Authentication & sessions .......... tested',
  '[*] Access control (IDOR) .............. tested',
  '[*] Injection: SQLi / XSS .............. tested',
  '[*] Headers & configuration ............ tested',
  '[OK] Findings reported → fixed → re-tested',
];
