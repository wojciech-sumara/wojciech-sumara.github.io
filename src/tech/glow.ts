/** What the particle drawings of the "Under the hood" page share (src/tech/pipeline.ts, src/tech/miniCore.ts). */

export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A soft round glow, drawn once and stamped for every particle (cheaper than a blur). */
export function glowSprite(color: string): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 32;
  const g = sprite.getContext('2d');
  if (!g) return sprite;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.18, color);
  grad.addColorStop(0.45, `${color}55`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return sprite;
}

/** The theme's cyan (it turns red in the terminal's red team mode), as #rrggbb. */
export function themeColor(el: HTMLElement): string {
  const value = getComputedStyle(el).getPropertyValue('--cyan').trim();
  return /^#[0-9a-f]{6}$/i.test(value) ? value : '#4fd6ff';
}

/** #rrggbb with an opacity, for canvas gradients. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}
