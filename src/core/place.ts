/**
 * Where the core sits in the hero. HoloCore.layout draws it there, and the parts laid over it follow the same rules:
 * the activation button, the HUD label, the menu around the core (src/hero/) and the boot sequence's window.
 * Keep in sync with hero.css (its breakpoint, the room above the text on narrow screens, the fallback image).
 */

/** Wide screens have the core beside the text, narrow ones above it. */
export const isWide = (w: number, h: number): boolean => w >= 900 && w / h > 1.05;

/**
 * Narrow screens: the top bar's height (rem), and how far out the core reaches, as a share of its radius: its dial
 * and, once it is online, the ring of menu tiles on the dial's outer ring (hero/coreMenu.ts). The core's top is that
 * far under the bar; under its bottom come the POWER and AUDIO switches, then the hero text (hero.css).
 */
export const NARROW = { bar: 4.5, reach: 1 };

/** Narrow screens: the dial's radius, 44% of the width or 23% of the height (the text below it on a phone). */
export const narrowRadius = (w: number, h: number): number => Math.min(w * 0.44, h * 0.23);

export interface CoreSpot {
  /** the core's centre */
  x: number;
  y: number;
  /** the radius of its dial */
  radius: number;
}

/**
 * The core's centre, as an offset from the middle of a canvas of w × h px (right and down are positive), and the
 * radius of its dial.
 * Wide screens: right of the middle, as far as the hero text needs (the dial's outer ring, at 0.86 of the radius,
 * stays right of the longest text line; hero.css: .hero__content min(48vw, 50rem) wide, padding --pad-x,
 * .hero__lead at most 34rem), at least 0.08 of the width and at most 0.21 of it.
 * Narrow screens: centred, right under the top bar, the text below the whole dial (hero.css).
 */
export function corePlace(w: number, h: number): CoreSpot {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  if (!isWide(w, h)) {
    const radius = narrowRadius(w, h);
    return { x: 0, y: NARROW.bar * rem + NARROW.reach * radius - h / 2, radius };
  }
  const radius = Math.min(h * 0.45, w * 0.29);
  const padX = Math.min(4.5 * rem, Math.max(1.25 * rem, 0.05 * w));
  const textEdge = padX + Math.min(Math.min(0.48 * w, 50 * rem) - 2 * padX, 34 * rem);
  return { x: Math.min(Math.max(0.58 * w, textEdge + 0.86 * radius), 0.71 * w) - w / 2, y: 0, radius };
}

/** Where the core is on screen now (client coordinates), drawn in this canvas. */
export function coreSpotOf(canvas: Element): CoreSpot {
  const r = canvas.getBoundingClientRect();
  const place = corePlace(r.width, r.height);
  return { x: r.left + r.width / 2 + place.x, y: r.top + r.height / 2 + place.y, radius: place.radius };
}
