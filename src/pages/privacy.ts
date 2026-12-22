import { initShell } from '../shell/shell';
import '../styles/sections.css';
import '../styles/statement.css';

import { initReveal } from '../fx/reveal';
import { onLangChange, t } from '../i18n';

/** The privacy notice (privacy/): its text is written into the page while building (src/render/privacy.ts). */
const root = document.querySelector<HTMLElement>('[data-privacy]');

const updateTitle = () => (document.title = `${t('nav.privacy')} · Wojciech Sumara`);
onLangChange(updateTitle);
updateTitle();
initShell('privacy');
if (root) initReveal(root);
