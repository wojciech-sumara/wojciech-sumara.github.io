import { renderMore } from './more';
import { renderAbout, renderExperience, renderSecurity } from './profile';
import { renderCertificates, renderContact, renderGoals, renderProjects } from './work';

/**
 * The sections of the home page, from the files in src/content. Written into index.html while building
 * (vite.config.ts), so the page can be read without JavaScript too; the scripts only bring them to life.
 * Page order; the section numbers (01, 02 …) follow it. Keep the menu (NAV in src/shell/header.ts) in the same order.
 */
export function renderHomeSections(): string {
  return [renderAbout, renderExperience, renderProjects, renderCertificates, renderGoals, renderSecurity, renderContact, renderMore]
    .map((render, i) => render(i + 1))
    .join('');
}
