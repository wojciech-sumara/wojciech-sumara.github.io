import { reducedMotion } from '../tech/glow';

/**
 * The agent at work: once it is in view, a spark runs round the loop from station to station (plan, act, observe,
 * decide) and the lines of its example task appear one by one, as if typed, each lighting its station; a tool call
 * flashes. At the end: "Task done" and a button to run it again. With reduced motion (and without JavaScript) the
 * whole task is shown at once. data-state: waiting → running → done.
 */
const ANGLES: Record<string, number> = { plan: -90, act: 0, observe: 90, decide: 180 };

export function initAgentLoop(root: HTMLElement): void {
  const lines = [...root.querySelectorAll<HTMLElement>('[data-line-station]')];
  const stations = [...root.querySelectorAll<HTMLElement>('[data-station]')];
  const spark = root.querySelector<HTMLElement>('[data-loop-spark]');
  const replay = root.querySelector<HTMLButtonElement>('[data-agent-replay]');
  if (!lines.length) return;
  if (reducedMotion()) {
    root.dataset.state = 'done';
    if (replay) replay.hidden = true;
    return;
  }
  root.classList.add('is-live');
  root.dataset.state = 'waiting';
  let angle = -90;
  let timer = 0;
  let index = 0;

  const moveTo = (station: string) => {
    const target = ANGLES[station] ?? 0;
    const delta = (((target - angle) % 360) + 360) % 360;
    angle += delta;
    spark?.style.setProperty('transform', `rotate(${angle}deg) translateX(var(--loop-r))`);
    stations.forEach((s) => s.classList.toggle('is-active', s.dataset.station === station));
  };

  function next(): void {
    if (index >= lines.length) {
      root.dataset.state = 'done';
      stations.forEach((s) => s.classList.remove('is-active'));
      if (replay) replay.hidden = false;
      return;
    }
    const line = lines[index++];
    root.style.setProperty('--done', (index / lines.length).toFixed(3));
    const station = line.dataset.lineStation ?? 'plan';
    moveTo(station);
    const typed = Math.min(1400, 240 + (line.textContent?.trim().length ?? 20) * 18);
    line.style.setProperty('--type', `${typed}ms`);
    line.classList.add('is-shown');
    if (line.classList.contains('ai-line--tool')) {
      const act = stations.find((s) => s.dataset.station === 'act');
      act?.classList.remove('is-tool');
      void act?.offsetWidth;
      act?.classList.add('is-tool');
    }
    timer = window.setTimeout(next, typed + 650);
  }

  function start(): void {
    clearTimeout(timer);
    index = 0;
    lines.forEach((l) => l.classList.remove('is-shown'));
    root.style.setProperty('--done', '0');
    if (replay) replay.hidden = true;
    root.dataset.state = 'running';
    timer = window.setTimeout(next, 500);
  }

  replay?.addEventListener('click', start);
  // it starts once a good part of it is in view (on a phone it may be taller than the screen: half the screen will do)
  new IntersectionObserver(
    ([entry], io) => {
      if (entry.intersectionRatio < 0.4 && entry.intersectionRect.height < window.innerHeight * 0.5) return;
      io.disconnect();
      start();
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.4] },
  ).observe(root);
}
