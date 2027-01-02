/** The pages of the site and the relative way back to the site root from each of them. */
export type PageId = 'home' | 'log' | 'report' | 'accessibility' | 'privacy' | 'tech' | 'ai' | 'lost';

/**
 * Prefix that leads from a page to the site root. The 404 page can be served at any depth,
 * so it carries <base href="/"> and starts its links with "./" (see 404.html).
 */
export const ROOT: Record<PageId, string> = { home: '', log: '../', report: '../', accessibility: '../', privacy: '../', tech: '../', ai: '../', lost: './' };

/** Which page an HTML file is, from its path ('/log/index.html', '/404.html', …). */
export function pageOf(path: string): PageId {
  if (path.includes('/log/')) return 'log';
  if (path.includes('/report/')) return 'report';
  if (path.includes('/accessibility/')) return 'accessibility';
  if (path.includes('/privacy/')) return 'privacy';
  if (path.includes('/tech/')) return 'tech';
  if (path.includes('/ai/')) return 'ai';
  if (path.endsWith('404.html')) return 'lost';
  return 'home';
}

/** A link to a section of the home page ('#about') from any page. */
export const sectionLink = (page: PageId, hash: string): string => (page === 'home' ? hash : `${ROOT[page]}${hash}`);
