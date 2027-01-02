import { initShell } from '../shell/shell';
import '../styles/sections.css';
import '../styles/tech.css';
import '../styles/ai.css';

import { initAgentLoop } from '../ai/agentLoop';
import { initBigBang } from '../ai/bigBang';
import { initLab } from '../ai/lab';
import { initPlayground } from '../ai/playgroundView';
import { initAiTimeline } from '../ai/timeline';
import { initTokens } from '../ai/tokensView';
import { initReveal } from '../fx/reveal';
import { initTilt } from '../fx/tilt';
import { onLangChange, t } from '../i18n';

/**
 * The AI page (ai/): its text is written into the page while building (src/render/ai.ts). Here it comes to life: the
 * big bang that becomes a neural network, the timeline that lights up while scrolling, the network to try, the
 * tokenizer, the mini model that learns in the browser and the agent at work.
 */
const root = document.querySelector<HTMLElement>('[data-ai]');

function start(): void {
  if (!root) return;
  initShell('ai');
  initReveal(root);
  initTilt();
  const find = (sel: string) => root.querySelector<HTMLElement>(sel);
  const parts: Array<[string, (el: HTMLElement) => void]> = [
    ['[data-bang]', initBigBang],
    ['[data-ai-timeline]', initAiTimeline],
    ['[data-playground]', initPlayground],
    ['[data-tokens]', initTokens],
    ['[data-lab]', initLab],
    ['[data-agent]', initAgentLoop],
  ];
  for (const [sel, init] of parts) {
    const el = find(sel);
    if (el) init(el);
  }
}

const updateTitle = () => (document.title = `${t('nav.ai')} · Wojciech Sumara`);
onLangChange(updateTitle);
updateTitle();
start();
