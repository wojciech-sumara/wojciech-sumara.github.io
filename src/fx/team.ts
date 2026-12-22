/**
 * Hidden "red team" mode (terminal commands redteam / blueteam): the site's accent colour turns
 * red (CSS: html.red-team in shell.css) and the 3D core fades to red (it listens for "site:team").
 * Not remembered: a reload brings the blue team back.
 */
export type Team = 'red' | 'blue';

export const currentTeam = (): Team => (document.documentElement.classList.contains('red-team') ? 'red' : 'blue');

export function setTeam(team: Team): boolean {
  if (team === currentTeam()) return false;
  document.documentElement.classList.toggle('red-team', team === 'red');
  window.dispatchEvent(new CustomEvent<Team>('site:team', { detail: team }));

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const glitch = document.createElement('div');
    glitch.className = 'team-glitch';
    glitch.setAttribute('aria-hidden', 'true');
    document.body.append(glitch);
    window.setTimeout(() => glitch.remove(), 900);
  }
  return true;
}
