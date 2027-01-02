import { reducedMotion } from '../tech/glow';
import { PLAY_LAYOUT } from './layout';
import { run, verdict, type Inputs, type Pass } from './playground';

/**
 * The network to try (src/ai/playground.ts) on the page: moving a slider sends the signal through at once. Every
 * neuron glows as strongly as it is active, every connection is as thick and bright as what it adds (cyan when it
 * pushes toward its neuron, red when it holds it back), the answers' bars fill, and while it is on screen sparks run
 * along the strongest connections. A screen reader hears the answer once the slider stops.
 */
export function initPlayground(root: HTMLElement): void {
  const sliders = [...root.querySelectorAll<HTMLInputElement>('[data-play-input]')];
  const values = [...root.querySelectorAll<HTMLOutputElement>('[data-play-value]')];
  const outs = [...root.querySelectorAll<HTMLElement>('[data-play-out]')];
  const live = root.querySelector<HTMLElement>('[data-play-live]');
  const svg = root.querySelector<SVGSVGElement>('[data-play-net]');
  const sparks = root.querySelector<SVGGElement>('[data-play-pulses]');
  if (sliders.length !== 3 || !svg) return;
  const edge = (id: string) => svg.querySelector<SVGLineElement>(`[data-edge="${id}"]`);
  const node = (id: string) => svg.querySelector<SVGGElement>(`[data-node="${id}"]`);
  let pass: Pass = run([0, 0, 0]);
  let said = 0;

  /** The visible language's text of an element holding both. */
  const visibleText = (el: Element | null) =>
    (el?.querySelector(`[data-l="${document.documentElement.lang}"]`) ?? el)?.textContent?.trim() ?? '';

  function show(): void {
    const inputs = sliders.map((s) => Number(s.value) / 100) as Inputs;
    pass = run(inputs);
    inputs.forEach((v, i) => {
      values[i].textContent = `${Math.round(v * 100)}%`;
      node(`in-${i}`)?.style.setProperty('--a', v.toFixed(3));
    });
    pass.hidden.forEach((h, j) => node(`hidden-${j}`)?.style.setProperty('--a', h.toFixed(3)));
    pass.out.forEach((o, k) => node(`out-${k}`)?.style.setProperty('--a', o.toFixed(3)));
    // how strong a connection looks: what it adds, against the most a connection of its layer can add
    const paint = (id: string, flow: number, most: number) => {
      const line = edge(id);
      if (!line) return;
      const strength = Math.min(1, Math.abs(flow) / most);
      line.style.setProperty('--w', strength.toFixed(3));
      line.dataset.sign = flow >= 0 ? 'push' : 'hold';
    };
    pass.flow1.forEach((row, j) => row.forEach((f, i) => paint(`1-${i}-${j}`, f, 4)));
    pass.flow2.forEach((row, k) => row.forEach((f, j) => paint(`2-${j}-${k}`, f, 1.6)));
    const top = verdict(pass);
    outs.forEach((el, k) => {
      el.classList.toggle('is-top', k === top);
      el.querySelector<HTMLElement>('.bar__fill')?.style.setProperty('--v', pass.out[k].toFixed(3));
      const p = el.querySelector<HTMLElement>('[data-play-p]');
      if (p) p.textContent = `${Math.round(pass.out[k] * 100)}%`;
    });
    clearTimeout(said);
    said = window.setTimeout(() => {
      if (live) live.textContent = `${visibleText(outs[top].querySelector('.ai-out__name'))}: ${Math.round(pass.out[top] * 100)}%`;
    }, 600);
  }
  sliders.forEach((s) => s.addEventListener('input', show));
  show();
  root.classList.add('is-live');
  if (reducedMotion() || !sparks) return;

  // sparks along the strongest connections, first into the hidden layer, then on to the answers
  const L = PLAY_LAYOUT;
  const NS = 'http://www.w3.org/2000/svg';
  let visible = false;
  let timer = 0;
  function fire(): void {
    timer = 0;
    if (!visible || document.hidden) return;
    const fly = (from: { x: number; y: number }, to: { x: number; y: number }, strength: number, wait: number, push: boolean) => {
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('r', (2 + 2.5 * strength).toFixed(1));
      dot.setAttribute('class', `ai-play__spark${push ? '' : ' is-hold'}`);
      sparks?.append(dot);
      const motion = dot.animate(
        [
          { transform: `translate(${from.x}px, ${from.y}px)`, opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: `translate(${to.x}px, ${to.y}px)`, opacity: 0.2 },
        ],
        { duration: 700, delay: wait, easing: 'ease-in', fill: 'both' },
      );
      motion.onfinish = () => dot.remove();
    };
    pass.flow1.forEach((row, j) =>
      row.forEach((f, i) => {
        if (Math.abs(f) > 1) fly(L.inputs[i], L.hidden[j], Math.min(1, Math.abs(f) / 5), 0, f > 0);
      }),
    );
    pass.flow2.forEach((row, k) =>
      row.forEach((f, j) => {
        if (Math.abs(f) > 0.5) fly(L.hidden[j], L.outputs[k], Math.min(1, Math.abs(f) / 1.8), 650, f > 0);
      }),
    );
    timer = window.setTimeout(fire, 1500);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !timer) fire();
  }).observe(root);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && visible && !timer) fire();
  });
}
