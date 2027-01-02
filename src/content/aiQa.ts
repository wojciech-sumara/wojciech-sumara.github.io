import type { Course } from './security';
import type { L, Text } from './types';

/** "AI and AI agents in testing" section. Text in [brackets] is a placeholder; focus areas are EXAMPLES. */
export const aiQa: { intro: L; focus: Text[]; courses: Course[] } = {
  intro: {
    en: 'AI changes testing from two sides. I am learning to test AI systems, where the same question can get a different answer every time, and to work with AI agents that write, run and fix tests. I am growing towards AI QA and agentic QA.',
    pl: 'AI zmienia testowanie z dwóch stron. Uczę się testować systemy AI, w których to samo pytanie może za każdym razem dostać inną odpowiedź, i pracować z agentami AI, którzy piszą, uruchamiają i poprawiają testy. Rozwijam się w stronę AI QA i Agentic QA.',
  },

  focus: [
    { en: 'Testing LLM applications', pl: 'Testowanie aplikacji z LLM' },
    { en: 'Evaluating AI answers', pl: 'Ocena odpowiedzi AI' },
    { en: 'Hallucinations & prompt injection', pl: 'Halucynacje i prompt injection' },
    { en: 'AI agents in test automation', pl: 'Agenci AI w automatyzacji testów' },
    'Model Context Protocol',
    'Playwright MCP',
  ],

  courses: [
    { name: { en: '[AI course name]', pl: '[Nazwa kursu o AI]' }, provider: '[Provider]', status: 'progress', progress: 30 },
    { name: { en: '[Next course]', pl: '[Kolejny kurs]' }, provider: '[Provider]', status: 'planned' },
  ],
};

export type AgentStep = 'run' | 'plan' | 'act' | 'observe' | 'decide' | 'done';

/**
 * The agent's log in the section: its lines appear one after another, as if typed, once it scrolls into view (CSS
 * only, src/styles/career.css). Like the terminal of the Cybersecurity section it is in English; keep the lines short.
 */
export const agentLog: Array<{ step: AgentStep; text: string }> = [
  { step: 'run', text: 'qa-agent run --goal "test the login page"' },
  { step: 'plan', text: 'read the page, list what to check' },
  { step: 'act', text: 'browser.open("/login")' },
  { step: 'observe', text: '2 fields, 1 button, a "Forgot password" link' },
  { step: 'act', text: 'write tests/login.spec.ts (6 cases)' },
  { step: 'act', text: 'run_tests("login")' },
  { step: 'observe', text: '5 passed, 1 failed: an empty password is accepted' },
  { step: 'decide', text: 'a real bug, not a flaky test' },
  { step: 'act', text: 'report_bug("Empty password accepted")' },
  { step: 'done', text: 'report ready for a human to review' },
];
