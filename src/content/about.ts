import type { L, LList, Text } from './types';

/**
 * "About me" section.
 * Text in [brackets] is a placeholder: replace it. Skills are EXAMPLES: keep what is true, delete the rest.
 */
export const about: {
  bio: LList;
  idCard: { label: L; value: Text }[];
  stats: { value: number; suffix?: string; label: L }[];
} = {
  bio: {
    en: [
      '[Who you are in 2–3 sentences, e.g. “I am a QA engineer who …”.]',
      '[What drives you and where you are heading, e.g. towards AI QA, agentic QA and application security testing.]',
    ],
    pl: [
      '[Kim jesteś w 2–3 zdaniach, np. „Jestem QA engineerem, który …”.]',
      '[Co Cię napędza i dokąd zmierzasz, np. w stronę AI QA, Agentic QA i testów bezpieczeństwa aplikacji.]',
    ],
  },

  idCard: [
    { label: { en: 'Name', pl: 'Imię i nazwisko' }, value: 'Wojciech Sumara' },
    { label: { en: 'Role', pl: 'Rola' }, value: 'QA Engineer' },
    { label: { en: 'Focus', pl: 'Specjalizacja' }, value: { en: 'Automation · AI · AI\u00a0agents · Cybersecurity', pl: 'Automatyzacja · AI · Agenci\u00a0AI · Cyberbezpieczeństwo' } },
    { label: { en: 'Base', pl: 'Lokalizacja' }, value: { en: '[City], Poland', pl: '[Miasto], Polska' } },
    { label: { en: 'Languages', pl: 'Języki' }, value: { en: 'Polish · English [level]', pl: 'polski · angielski [poziom]' } },
  ],

  /** Numbers count up when they scroll into view. */
  stats: [
    { value: 3, suffix: '+', label: { en: '[years in testing]', pl: '[lata w testowaniu]' } },
    { value: 2, suffix: '+', label: { en: '[years in test automation]', pl: '[lata w automatyzacji testów]' } },
    { value: 10, suffix: '+', label: { en: '[courses & certificates]', pl: '[kursów i certyfikatów]' } },
  ],
};

export const skills: { title: L; items: Text[] }[] = [
  {
    title: { en: 'Testing', pl: 'Testowanie' },
    items: [
      { en: 'Manual testing', pl: 'Testy manualne' },
      { en: 'Test design', pl: 'Projektowanie testów' },
      { en: 'Regression testing', pl: 'Testy regresji' },
      { en: 'API testing', pl: 'Testy API' },
      { en: 'Bug reporting', pl: 'Raportowanie błędów' },
    ],
  },
  {
    title: { en: 'Automation', pl: 'Automatyzacja' },
    items: ['Playwright', 'TypeScript', '[...]'],
  },
  {
    title: { en: 'Security', pl: 'Bezpieczeństwo' },
    items: ['OWASP Top 10', 'Burp Suite', '[...]'],
  },
  {
    title: { en: 'Tools', pl: 'Narzędzia' },
    items: ['Git', 'Jira', 'Postman', 'SQL', '[...]'],
  },
];
