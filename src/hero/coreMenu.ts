/**
 * The menu around the active core.
 *
 * Wide screens: tiles on a ring inside the core's dial, between its fine scale and its outer ring: the sections of
 * the home page on the upper arc, the subpages and the source code ("More" in the header) on the lower left, in
 * amber, both in the header menu's order. The lower right stays free for the HUD readout.
 * Pointing at a tile (or focusing it) opens a panel from the core's centre to the left, a fan as on a HUD: the
 * title, two or three sentences and a "Go" link, with HUD read-outs in the fan's corners. A click on a tile goes
 * there at once; on a touch screen the first tap opens the panel, the second one (or "Go") goes there. Esc closes it.
 *
 * Narrow screens (a phone: the core above the text): the same tiles all round the core, on its dial's outer ring
 * (the sections over the top, "More" under the centre), and the panel is a card under the core, projected from its
 * centre. A panel opened by a tap closes by itself after 5 s (a bar counts them down); a tap on it starts again.
 */
import type { CoreSpot } from '../core/place';
import { texts, type TextKey } from '../content/texts';
import { getLang, onLangChange } from '../i18n';
import { esc } from '../render/html';
import { MORE, NAV } from '../shell/header';

interface Item {
  href: string;
  external?: boolean;
  /** the label on the tile: the header menu's, or a shorter one */
  tile: TextKey;
  /** the panel's title and text */
  title: TextKey;
  text: TextKey;
}

const SECTIONS: Item[] = NAV.map(({ key, href }) => ({
  href,
  tile: key,
  title: key.replace('nav.', 'sec.') as TextKey,
  text: key.replace('nav.', 'menu.') as TextKey,
}));

/** "More" items: a shorter label on the tile (their arc is short) and the panel's text. */
const MORE_TEXTS: Partial<Record<TextKey, { tile: TextKey; text: TextKey }>> = {
  'nav.log': { tile: 'menu.tile.log', text: 'menu.log' },
  'nav.report': { tile: 'menu.tile.report', text: 'menu.report' },
  'nav.tech': { tile: 'menu.tile.tech', text: 'menu.tech' },
  'nav.a11y': { tile: 'menu.tile.a11y', text: 'menu.a11y' },
  'nav.source': { tile: 'menu.tile.source', text: 'menu.source' },
};
const SUBPAGES: Item[] = MORE.filter(({ href, key }) => href && MORE_TEXTS[key]).map(({ key, href, external }) => ({
  href,
  external,
  title: key,
  ...MORE_TEXTS[key]!,
}));

/**
 * The two arcs of tiles, in degrees on screen: 0 = right, 90 = down. The sections over the top, "More" on the lower
 * left; the panel takes the left (180 ± WEDGE.half), the HUD readout the lower right.
 */
const GROUPS = [
  { items: SECTIONS, from: -150, to: -10, more: false, kind: 'menu.section' as TextKey },
  { items: SUBPAGES, from: 80, to: 160, more: true, kind: 'menu.subpage' as TextKey },
];
/** The ring of tiles, as a share of the core's radius (the dial: fine scale up to 0.72, outer ring at 0.86). */
const RING = { inner: 0.745, outer: 0.835 };
/** The panel: half its angle, its inner and outer radius, where its text starts (share of the core's radius). */
const WEDGE = { half: 28, inner: 0.47, outer: 1.6, textFrom: 0.6 };
/** How long the panel stays after the pointer leaves a tile (time to reach "Go"), or leaves the panel (ms). */
const LINGER = { tile: 1000, panel: 400, focus: 150 };
/**
 * Narrow screens: the two arcs all round the core (sections over the top, "More" under the centre, in degrees as in
 * GROUPS) and the ring of tiles on the dial's outer ring, where it is longest (core/place.ts leaves room for it).
 */
const COMPACT = { arcs: [{ from: -173, to: -7 }, { from: 7, to: 173 }], ring: { inner: 0.85, outer: 0.99 } };
/** Narrow screens: a panel opened by a tap closes by itself after this long (ms). */
const AUTO_CLOSE = 5000;
/** Below this font size (px) the tiles cannot be read (a phone in landscape, its core small): no menu there. */
const MIN_FONT = 5;

const rad = (deg: number) => (deg * Math.PI) / 180;

export class CoreMenu {
  private readonly root = document.createElement('nav');
  private readonly svg: SVGSVGElement;
  private readonly panel = document.createElement('div');
  private readonly items = [...SECTIONS, ...SUBPAGES];
  private active = -1;
  private closing = 0;
  private lastPointer = 'mouse';
  /** Touch: was this tile's panel open when the finger came down? */
  private wasOpen = false;
  /** Narrow screens: the tiles all round the core, the panel a card under it. */
  private compact = false;
  /** The wide layout (core beside the text), as in hero.css and core/place.ts. */
  private readonly wide = window.matchMedia('(min-width: 900px) and (min-aspect-ratio: 21/20)');
  private readonly measure = document.createElement('canvas').getContext('2d');

  constructor(
    private readonly host: HTMLElement,
    private readonly spot: () => CoreSpot,
  ) {
    this.root.className = 'core-menu';
    this.root.inert = true;
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.classList.add('core-menu__svg');
    this.panel.className = 'core-wedge';
    this.root.append(this.svg, this.panel);
    host.append(this.root);

    // a tap on the card starts its 5 s again; the mouse keeps it open while it is over it
    this.panel.addEventListener('pointerenter', (e) => (e.pointerType === 'touch' ? this.closeLater() : this.keep()));
    this.panel.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && this.closeSoon(LINGER.panel));
    this.panel.addEventListener('click', (e) => {
      if ((e.target as Element).closest('a')) this.close();
    });
    window.addEventListener(
      'pointerdown',
      (e) => {
        this.lastPointer = e.pointerType;
        // a tap anywhere else closes the panel
        if (this.active >= 0 && !this.root.contains(e.target as Node)) this.close();
      },
      { capture: true, passive: true },
    );
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.active >= 0) this.close();
    });
    onLangChange(() => this.layout());
    void document.fonts.ready.then(() => this.layout());
  }

  /** Shown once the core is online (the tiles come in one after another). */
  show(): void {
    this.layout();
    this.root.getBoundingClientRect(); // the new tiles take their hidden look first, so that they come in
    this.root.inert = false;
    this.root.classList.add('is-on');
  }

  hide(): void {
    this.close();
    this.root.inert = true;
    this.root.classList.remove('is-on');
  }

  /** Draws the ring and the panel for the core's place and size now, in the page's language. */
  layout(): void {
    const lang = getLang();
    const say = (key: TextKey) => texts[lang][key];
    const box = this.host.getBoundingClientRect();
    const spot = this.spot();
    const cx = spot.x - box.left;
    const cy = spot.y - box.top;
    const R = spot.radius;
    if (R <= 0) return;
    this.compact = !this.wide.matches;
    this.root.classList.toggle('core-menu--compact', this.compact);
    const groups = GROUPS.map((g, i) => (this.compact ? { ...g, ...COMPACT.arcs[i] } : g));
    const ring = this.compact ? COMPACT.ring : RING;
    this.root.setAttribute('aria-label', say('menu.label'));
    const at = (r: number, deg: number) => `${(cx + r * Math.cos(rad(deg))).toFixed(1)} ${(cy + r * Math.sin(rad(deg))).toFixed(1)}`;
    /** A ring segment from a0 to a1 (clockwise). */
    const sector = (r0: number, r1: number, a0: number, a1: number) => {
      const large = a1 - a0 > 180 ? 1 : 0;
      return `M${at(r1, a0)}A${r1.toFixed(1)} ${r1.toFixed(1)} 0 ${large} 1 ${at(r1, a1)}L${at(r0, a1)}A${r0.toFixed(1)} ${r0.toFixed(1)} 0 ${large} 0 ${at(r0, a0)}Z`;
    };
    /** An arc to write along, left to right: clockwise over the top, the other way under the centre. */
    const line = (r: number, a0: number, a1: number, under: boolean) =>
      under
        ? `M${at(r, a1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${at(r, a0)}`
        : `M${at(r, a0)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(r, a1)}`;

    // ---- the tiles: as wide as their labels, the font made smaller where an arc is short
    const r0 = R * ring.inner;
    const r1 = R * ring.outer;
    const mid = (r0 + r1) / 2;
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace';
    const base = Math.min(12, Math.max(9.5, R * 0.032));
    const pad = base * 0.85;
    const gap = 3;
    const labels = groups.map((g) => g.items.map((item) => say(item.tile).toLocaleUpperCase(lang)));
    const widthAt = (label: string, size: number) => {
      if (!this.measure) return label.length * size * 0.74;
      this.measure.font = `500 ${size}px ${font}`;
      return this.measure.measureText(label).width + label.length * size * 0.14;
    };
    let size = base;
    groups.forEach((g, gi) => {
      const room = rad(g.to - g.from) * mid - g.items.length * 2 * pad - (g.items.length - 1) * gap;
      const need = labels[gi].reduce((sum, label) => sum + widthAt(label, base), 0);
      size = Math.min(size, (base * room) / need);
    });
    this.root.classList.toggle('core-menu--off', size < MIN_FONT);

    let svg = '';
    let index = 0;
    groups.forEach((g, gi) => {
      const n = g.items.length;
      if (!n) return;
      const widths = labels[gi].map((label) => widthAt(label, size) + 2 * pad);
      const span = rad(g.to - g.from) * mid;
      const spare = span - widths.reduce((a, b) => a + b, 0) - (n - 1) * gap;
      const extra = Math.max(0, Math.min(spare / n, 1.6 * size));
      const used = widths.reduce((a, b) => a + b + extra, 0) + (n - 1) * gap;
      let a = g.from + ((span - used) / 2 / mid) * (180 / Math.PI);
      const first = a;
      // the tiles read left to right in the header menu's order: clockwise over the top, the other way under the centre
      const slots: Array<[number, number]> = [];
      const order = [...g.items.keys()];
      if (Math.sin(rad((g.from + g.to) / 2)) > 0) order.reverse();
      for (const i of order) {
        slots[i] = [a, a + ((widths[i] + extra) / mid) * (180 / Math.PI)];
        a = slots[i][1] + (gap / mid) * (180 / Math.PI);
      }
      const tiles = g.items.map((item, i) => {
        const [a0, a1] = slots[i];
        const under = Math.sin(rad((a0 + a1) / 2)) > 0;
        const k = index++;
        const ext = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a class="core-menu__link${g.more ? ' core-menu__link--more' : ''}" href="${esc(item.href)}"${ext} data-i="${k}" aria-describedby="core-wedge-text-${k}">
          <g class="core-menu__item" style="--d:${80 + k * 55}ms;transform-origin:${cx.toFixed(1)}px ${cy.toFixed(1)}px">
            <path class="core-menu__tile" d="${sector(r0, r1, a0, a1)}"/>
            <path id="core-menu-line-${k}" d="${line(under ? mid + size * 0.36 : mid - size * 0.36, a0, a1, under)}" fill="none"/>
            <text class="core-menu__label" font-size="${size.toFixed(2)}" letter-spacing="${(size * 0.14).toFixed(2)}"><textPath href="#core-menu-line-${k}" startOffset="50%" text-anchor="middle">${esc(labels[gi][i])}</textPath></text>
          </g>
        </a>`;
      });
      // a thin guide along the group, just outside its tiles
      const last = a - (gap / mid) * (180 / Math.PI);
      const guide = r1 + 2.5;
      svg += `<path class="core-menu__guide${g.more ? ' core-menu__guide--more' : ''}" d="M${at(guide, first)}A${guide.toFixed(1)} ${guide.toFixed(1)} 0 0 1 ${at(guide, last)}" aria-hidden="true"/>`;
      svg += tiles.join('');
    });

    // ---- the panel: a fan from the core's centre to the left, its text in the widest box that fits in it (on a
    // narrow screen a card under the core, with the sector meter and the target over its text)
    const count = String(this.items.length).padStart(2, '0');
    const cardHead = `<div class="core-card__head" aria-hidden="true"><span class="core-wedge__target"></span><span class="core-card__led"></span></div>
      <div class="core-card__meter" aria-hidden="true">${this.items.map((_, i) => `<i class="core-wedge__block" data-b="${i}" style="--b:${i}"></i>`).join('')}</div>`;
    const cardTimer = '<div class="core-card__timer" aria-hidden="true"><i></i></div>';
    const items = this.items
      .map((item, k) => {
        const more = k >= SECTIONS.length;
        const kind = item.external ? 'GitHub' : say(more ? GROUPS[1].kind : GROUPS[0].kind);
        const ext = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<div class="core-wedge__item${more ? ' core-wedge__item--more' : ''}" data-i="${k}"${k === this.active ? '' : ' hidden'}>
          <p class="core-wedge__kicker">${String(k + 1).padStart(2, '0')} / ${count} · ${esc(kind)}</p>
          <p class="core-wedge__title">${esc(say(item.title))}</p>
          <p class="core-wedge__text" id="core-wedge-text-${k}">${esc(say(item.text))}</p>
          <a class="core-wedge__go" href="${esc(item.href)}"${ext} tabindex="-1">${esc(say('menu.go'))}<span aria-hidden="true">${item.external ? ' ↗' : ' ›'}</span></a>
        </div>`;
      })
      .join('');
    if (this.compact) {
      this.panel.innerHTML = cardHead + items + cardTimer;
      svg += this.card(cx, cy, R, box.width);
      this.svg.innerHTML = svg;
      this.bindTiles();
      this.paint();
      return;
    }
    this.panel.innerHTML = items;
    const w0 = R * WEDGE.inner;
    const w1 = Math.min(R * WEDGE.outer, cx - 12);
    const tan = Math.tan(rad(WEDGE.half));
    // the box starts at WEDGE.textFrom; where the longest text needs more height, further out, where the fan is taller
    let near = R * WEDGE.textFrom;
    let half = 0;
    for (;;) {
      half = near * tan - 10;
      const far = Math.sqrt(w1 * w1 - half * half) - 16;
      Object.assign(this.panel.style, {
        left: `${(cx - far).toFixed(1)}px`,
        top: `${(cy - half).toFixed(1)}px`,
        width: `${(far - near).toFixed(1)}px`,
        height: `${(2 * half).toFixed(1)}px`,
      });
      if (near >= R * 0.85 || this.tallestText() <= 2 * half) break;
      near += R * 0.02;
    }
    const from = 180 - WEDGE.half;
    const to = 180 + WEDGE.half;
    const ticks = Array.from({ length: (2 * WEDGE.half) / 4 + 1 }, (_, i) => from + i * 4)
      .map((deg, i) => `M${at(w1 - (i % 2 ? 5 : 9), deg)}L${at(w1, deg)}`)
      .join('');
    const inside = near - 6;
    const fan = sector(w0, w1, from, to);
    svg += `<g class="core-wedge__fan" style="transform-origin:${cx.toFixed(1)}px ${cy.toFixed(1)}px" aria-hidden="true">
        <clipPath id="core-wedge-clip"><path d="${fan}"/></clipPath>
        <path class="core-wedge__shape" d="${fan}"/>
        <path class="core-wedge__lines" d="M${at(R * 0.08, from)}L${at(w0, from)}M${at(R * 0.08, to)}L${at(w0, to)}"/>
        <path class="core-wedge__lines" d="M${at(inside, from + 3)}A${inside.toFixed(1)} ${inside.toFixed(1)} 0 0 1 ${at(inside, to - 3)}"/>
        <path class="core-wedge__ticks" d="${ticks}"/>
        <path class="core-wedge__flow" d="M${at(w0, from)}L${at(w1, from)}M${at(w0, to)}L${at(w1, to)}"/>
        <g clip-path="url(#core-wedge-clip)">${this.decor(cx, cy, w1, half, R)}</g>
      </g>`;
    // dark where the text is, fading towards the core
    this.svg.innerHTML = `<defs>
      <radialGradient id="core-wedge-fill" gradientUnits="userSpaceOnUse" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${w1.toFixed(1)}">
        <stop offset="${(w0 / w1).toFixed(3)}" stop-color="rgb(3,14,21)" stop-opacity="0.25"/>
        <stop offset="${Math.min(0.95, near / w1).toFixed(3)}" stop-color="rgb(3,14,21)" stop-opacity="0.86"/>
        <stop offset="1" stop-color="rgb(4,20,30)" stop-opacity="0.93"/>
      </radialGradient>
    </defs>${svg}`;
    this.bindTiles();
    this.paint();
  }

  /** What the tiles do: point or focus to open their panel, click (or a second tap) to go there. */
  private bindTiles(): void {
    this.svg.querySelectorAll<SVGAElement>('.core-menu__link').forEach((link) => {
      const k = Number(link.dataset.i);
      link.classList.toggle('is-active', k === this.active);
      link.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && this.open(k));
      link.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && this.closeSoon(LINGER.tile));
      // (a tap focuses the tile before its click: whether the panel was open is taken before that)
      link.addEventListener('pointerdown', () => (this.wasOpen = this.active === k));
      link.addEventListener('focus', () => this.open(k));
      // (touch: a tap elsewhere closes the panel, or its own 5 s; a tap on the card takes the focus from the tile)
      link.addEventListener('blur', () => this.lastPointer !== 'touch' && this.closeSoon(LINGER.focus));
      link.addEventListener('click', (e) => {
        // touch: the first tap shows what is there, the second one goes
        if (this.lastPointer === 'touch' && !this.wasOpen) {
          e.preventDefault();
          this.open(k);
          this.closeLater();
          return;
        }
        this.close();
      });
    });
  }

  /**
   * Narrow screens: the panel as a card under the core, as wide as the hero's text, with a beam from the core's
   * centre to the card's top corners. Returns the beam (SVG).
   */
  private card(cx: number, cy: number, R: number, width: number): string {
    const f = (n: number) => n.toFixed(1);
    const w = Math.min(width - 32, 420);
    const left = cx - w / 2;
    const top = cy + R + 6;
    Object.assign(this.panel.style, { left: `${f(left)}px`, top: `${f(top)}px`, width: `${f(w)}px`, height: '' });
    const from = `M${f(cx)} ${f(cy + 0.1 * R)}`;
    return `<g class="core-wedge__fan" style="transform-origin:${f(cx)}px ${f(cy)}px" aria-hidden="true">
        <path class="core-wedge__beam" d="${from}L${f(left + w)} ${f(top)}H${f(left)}Z"/>
        <path class="core-wedge__flow" d="${from}L${f(left)} ${f(top)}${from}L${f(left + w)} ${f(top)}"/>
      </g>`;
  }

  /**
   * The fan's corners, above and below its text: HUD read-outs running level with the text, each row as wide as the
   * fan at its height. Above: the sector meter (a block per tile, lit up to the one pointed at), the link's target,
   * stepped lines along the fan's edge. Below: a signal (bars and a running wave), stepped lines again.
   */
  private decor(cx: number, cy: number, w1: number, half: number, R: number): string {
    const tan = Math.tan(rad(WEDGE.half));
    const f = (n: number) => n.toFixed(1);
    /** The fan at this height above or below its centre: from its outer arc (and its ticks) to its straight edge. */
    const span = (dy: number) => {
      const left = cx - Math.sqrt(Math.max(0, w1 * w1 - dy * dy)) + 16;
      const right = cx - dy / tan - 12;
      return { left, right, width: right - left };
    };
    const font = Math.max(9, Math.min(11, R * 0.025)).toFixed(1);
    /** Lines over the rest of a corner, each one up to the fan's edge, the last bit of it brighter. */
    const steps = (dy: number, sign: number) => {
      let out = '';
      for (let i = 0; ; i++, dy += 9) {
        const s = span(dy);
        if (s.width < 18) break;
        const y = f(cy + sign * dy);
        const hi = Math.min(s.width, 12 + (i % 3) * 9);
        out += `<path class="core-wedge__step" d="M${f(s.left)} ${y}H${f(s.right)}"/>`;
        out += `<path class="core-wedge__step core-wedge__step--hi" style="--i:${i}" d="M${f(s.right - hi)} ${y}H${f(s.right)}"/>`;
      }
      return out;
    };
    let out = '';

    // above: the sector meter, the target, the steps
    const meter = span(half + 19);
    if (meter.width >= 80) {
      const n = this.items.length;
      const w = (meter.width - 3 * (n - 1)) / n;
      out += this.items
        .map((_, i) => `<rect class="core-wedge__block" data-b="${i}" style="--b:${i}" x="${f(meter.left + i * (w + 3))}" y="${f(cy - half - 19)}" width="${f(w)}" height="7"/>`)
        .join('');
    }
    const target = span(half + 38);
    if (target.width >= 120) {
      out += `<text class="core-wedge__target" x="${f(target.left)}" y="${f(cy - half - 29)}" font-size="${font}"></text>`;
      out += `<rect class="core-wedge__led" x="${f(target.right - 6)}" y="${f(cy - half - 35)}" width="6" height="6"/>`;
    }
    out += steps(half + 50, -1);

    // below: the signal (bars, then a running wave), the steps
    const bars = span(half + 40);
    if (bars.width >= 60) {
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const count = Math.floor((bars.width + 3) / 6);
      out += Array.from({ length: count }, (_, i) => {
        const h = 6 + rnd() * 22;
        const style = `--t:${(0.6 + rnd() * 0.9).toFixed(2)}s;--dl:${(-rnd() * 1.5).toFixed(2)}s`;
        return `<rect class="core-wedge__bar" style="${style}" x="${f(bars.left + i * 6)}" y="${f(cy + half + 40 - h)}" width="3" height="${f(h)}"/>`;
      }).join('');
    }
    const wave = span(half + 60);
    if (wave.width >= 110) {
      const y = cy + half + 55;
      const x0 = wave.left + 58;
      const P = 26;
      const bumps = Math.ceil((wave.right - x0 + 2 * P) / (P / 2));
      out += `<text class="core-wedge__label" x="${f(wave.left)}" y="${f(y + 3)}" font-size="${font}">SIGNAL</text>`;
      out += `<clipPath id="core-wedge-wave"><rect x="${f(x0)}" y="${f(y - 7)}" width="${f(wave.right - x0)}" height="14"/></clipPath>`;
      out += `<g clip-path="url(#core-wedge-wave)"><path class="core-wedge__wave" style="--p:${P}px" d="M${f(x0 - P)} ${f(y)}q${P / 4} -9 ${P / 2} 0${` t${P / 2} 0`.repeat(bumps)}"/></g>`;
    }
    out += steps(half + 72, 1);
    return out;
  }

  /** What in the fan shows the tile pointed at: the lit blocks of the meter, the target. */
  private paint(): void {
    const k = this.active;
    this.root.querySelectorAll<HTMLElement | SVGElement>('.core-wedge__block').forEach((el) => el.classList.toggle('is-lit', Number(el.dataset.b) <= k));
    const target = this.root.querySelector('.core-wedge__target');
    if (!target || k < 0) return;
    const { href, external } = this.items[k];
    const where = external ? new URL(href).host : href.startsWith('#') ? href : `/${href}`;
    target.textContent = `TARGET › ${where.toUpperCase()}`;
  }

  /** The height of the panel's longest text, at the panel's width now. */
  private tallestText(): number {
    const items = [...this.panel.querySelectorAll<HTMLElement>('.core-wedge__item')];
    const shown = items.map((el) => el.hidden);
    items.forEach((el) => (el.hidden = false));
    const tallest = Math.max(...items.map((el) => el.offsetHeight));
    items.forEach((el, i) => (el.hidden = shown[i]));
    return tallest;
  }

  private open(k: number): void {
    this.keep();
    if (this.active === k) return;
    const fresh = this.active < 0;
    this.active = k;
    if (fresh) {
      // the meter fills from empty when the panel opens
      this.root.querySelectorAll('.core-wedge__block.is-lit').forEach((el) => el.classList.remove('is-lit'));
      this.root.getBoundingClientRect();
    }
    this.paint();
    this.panel.querySelectorAll<HTMLElement>('.core-wedge__item').forEach((el) => (el.hidden = Number(el.dataset.i) !== k));
    this.svg.querySelectorAll<SVGAElement>('.core-menu__link').forEach((el) => el.classList.toggle('is-active', Number(el.dataset.i) === k));
    this.root.classList.add('is-open');
    this.root.classList.toggle('is-more', k >= SECTIONS.length);
    document.documentElement.classList.add('core-menu-open');
  }

  private keep(): void {
    window.clearTimeout(this.closing);
  }

  private closeSoon(ms: number): void {
    this.keep();
    this.closing = window.setTimeout(() => this.close(), ms);
  }

  /** A panel opened by a tap: it closes by itself after AUTO_CLOSE, and its bar counts that down from the start. */
  private closeLater(): void {
    this.closeSoon(AUTO_CLOSE);
    this.root.classList.remove('is-timed');
    this.root.getBoundingClientRect();
    this.root.classList.add('is-timed');
  }

  private close(): void {
    this.keep();
    this.root.classList.remove('is-timed');
    if (this.active < 0) return;
    this.active = -1;
    this.root.classList.remove('is-open');
    this.svg.querySelectorAll('.core-menu__link.is-active').forEach((el) => el.classList.remove('is-active'));
    document.documentElement.classList.remove('core-menu-open');
  }
}
