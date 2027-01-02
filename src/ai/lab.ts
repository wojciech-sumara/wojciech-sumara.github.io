import type { Lang } from '../content/types';
import { getLang, onLangChange } from '../i18n';
import { generate, promptOf, sentenceOf, type GeneratedWord, type Model, type Vocabulary } from './model';
import type { Sample, TrainingMessage } from './training';
import { reducedMotion } from '../tech/glow';

/**
 * The mini model on the page: "Train the model" starts learning away from the page (src/ai/trainer.worker.ts; on the
 * page itself between frames when a worker cannot start), the loss is drawn as it falls and sample sentences show what
 * it writes along the way. Then it chats: a question becomes the start of a sentence (promptOf) and the model goes on
 * with it word by word; every word it wrote can be picked to see the words it weighed at that moment.
 * Nothing leaves the browser. The model learns the page's language; switching the language starts over.
 */
export function initLab(root: HTMLElement): void {
  const q = <T extends Element>(sel: string) => root.querySelector<T>(sel);
  const trainButton = q<HTMLButtonElement>('[data-train]');
  const status = q<HTMLElement>('[data-train-status]');
  const stepEl = q<HTMLElement>('[data-lab-step]');
  const plannedEl = q<HTMLElement>('[data-lab-planned]');
  const lossValue = q<HTMLElement>('[data-loss-value]');
  const lossLine = q<SVGPolylineElement>('[data-loss-line]');
  const lossArea = q<SVGPathElement>('[data-loss-area]');
  const samples = q<HTMLElement>('[data-samples]');
  const log = q<HTMLElement>('[data-chat-log]');
  const form = q<HTMLFormElement>('[data-chat-form]');
  const input = q<HTMLInputElement>('[data-chat-input]');
  const temp = q<HTMLInputElement>('[data-temp]');
  const tempValue = q<HTMLOutputElement>('[data-temp-value]');
  const cands = q<HTMLElement>('[data-cands]');
  const candsWord = q<HTMLElement>('[data-cands-word]');
  const candsList = q<HTMLElement>('[data-cands-list]');
  if (!trainButton || !status || !log || !form || !input || !temp || !samples) return;
  const chatLog: HTMLElement = log;
  const field: HTMLInputElement = input;
  const button: HTMLButtonElement = trainButton;
  const statusEl: HTMLElement = status;
  const sampleList: HTMLElement = samples;
  const slider: HTMLInputElement = temp;
  const still = reducedMotion();

  /** A label in both languages, written into the page while building (src/render/ai.ts). */
  const label = (key: string) => q<HTMLElement>(`[data-label="${key}"]`)?.innerHTML ?? '';

  let model: Model | null = null;
  /** how the page writes words that are not all lowercase (AI, GPT-3): the model only knows them in lowercase */
  let forms = new Map<string, string>();
  const written = (word: string) => forms.get(word) ?? word;
  let modelLang: Lang | null = null;
  let stop: (() => void) | null = null;
  let runs = 0;
  let points: Array<[number, number]> = [];
  let planned = 2500;
  let top = 0;
  let typing = 0;

  // ------------------------------------------------------------------ training
  function drawLoss(): void {
    if (!lossLine || !lossArea || !points.length) return;
    top = Math.max(top, ...points.map((p) => p[1]));
    const xy = points.map(([s, l]) => `${((s / planned) * 300).toFixed(1)},${(108 - (l / (top * 1.05)) * 100).toFixed(1)}`);
    lossLine.setAttribute('points', xy.join(' '));
    const lastX = ((points[points.length - 1][0] / planned) * 300).toFixed(1);
    lossArea.setAttribute('d', `M0,110L${xy.join('L')}L${lastX},110Z`);
  }

  function addSample(sample: Sample): void {
    const li = document.createElement('li');
    li.className = 'ai-samples__item';
    const step = document.createElement('span');
    step.className = 'ai-samples__step';
    step.innerHTML = `${label('step')} ${sample.step}`;
    const text = document.createElement('span');
    text.className = 'ai-samples__text';
    text.textContent = sample.text;
    li.append(step, text);
    sampleList.append(li);
  }

  function setStatus(key: string, state: string): void {
    statusEl.innerHTML = label(key);
    root.dataset.state = state;
  }

  function handle(message: TrainingMessage): void {
    if (message.type === 'start') {
      planned = message.planned;
      if (plannedEl) plannedEl.textContent = String(planned);
      addSample(message.sample);
      return;
    }
    points.push(...message.points);
    if (stepEl) stepEl.textContent = String(message.step);
    if (lossValue && Number.isFinite(message.loss)) lossValue.textContent = message.loss.toFixed(2);
    drawLoss();
    if (message.sample) addSample(message.sample);
    if (message.type !== 'done') return;
    const words = message.words;
    const vocab: Vocabulary = { words, index: new Map(words.map((w, i) => [w, i])) };
    model = { vocab, shape: message.shape, weights: message.weights };
    forms = new Map(message.forms);
    modelLang = getLang();
    stop = null;
    setStatus('trained', 'trained');
    button.disabled = false;
    button.innerHTML = label('retrain');
  }

  function train(): void {
    stop?.();
    model = null;
    points = [];
    top = 0;
    sampleList.replaceChildren();
    drawLoss();
    lossLine?.setAttribute('points', '');
    lossArea?.setAttribute('d', '');
    if (lossValue) lossValue.textContent = '—';
    button.disabled = true;
    setStatus('training', 'training');
    const lang = getLang();
    const seed = 7 + runs++ * 101;
    let heard = false;
    let stopped = false;
    let worker: Worker | null = null;
    const onMessage = (m: TrainingMessage) => {
      heard = true;
      if (!stopped) handle(m);
    };
    // without a worker: the same training on the page, a few milliseconds at a time between frames
    const onPage = async () => {
      const { trainingSession } = await import('./training');
      const session = trainingSession(lang, seed);
      onMessage(session.start);
      const loop = () => {
        if (stopped) return;
        onMessage(session.tick(12));
        if (session.finished) onMessage(session.result());
        else setTimeout(loop, 0);
      };
      loop();
    };
    try {
      worker = new Worker(new URL('./trainer.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<TrainingMessage>) => onMessage(event.data);
      worker.onerror = (event) => {
        event.preventDefault();
        worker?.terminate();
        worker = null;
        if (!heard) void onPage();
      };
      worker.postMessage({ lang, seed });
    } catch {
      void onPage();
    }
    stop = () => {
      stopped = true;
      worker?.terminate();
    };
  }
  button.addEventListener('click', train);

  // ------------------------------------------------------------------ chat
  const temperature = () => Number(slider.value) / 100;
  const showTemp = () => {
    if (tempValue) tempValue.textContent = temperature().toFixed(2);
  };
  slider.addEventListener('input', showTemp);
  showTemp();

  function message(kind: 'user' | 'bot'): HTMLElement {
    const p = document.createElement('p');
    p.className = `ai-msg ai-msg--${kind}`;
    chatLog.append(p);
    chatLog.scrollTop = chatLog.scrollHeight;
    return p;
  }

  function pick(button: HTMLButtonElement, word: GeneratedWord): void {
    chatLog.querySelectorAll('.ai-word[aria-pressed="true"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    button.setAttribute('aria-pressed', 'true');
    if (!cands || !candsWord || !candsList) return;
    cands.hidden = false;
    candsWord.textContent = written(word.word);
    const most = word.candidates[0]?.p || 1;
    candsList.replaceChildren(
      ...word.candidates.map((c) => {
        const li = document.createElement('li');
        li.className = `ai-cand${c.word === word.word ? ' is-picked' : ''}`;
        const w = document.createElement('span');
        w.className = 'ai-cand__word';
        w.textContent = written(c.word);
        const bar = document.createElement('span');
        bar.className = 'bar ai-cand__bar';
        const fill = document.createElement('span');
        fill.className = 'bar__fill';
        fill.style.setProperty('--v', (c.p / most).toFixed(3));
        bar.append(fill);
        const p = document.createElement('span');
        p.className = 'ai-cand__p';
        p.textContent = `${(c.p * 100).toFixed(c.p < 0.1 ? 1 : 0)}%`;
        li.append(w, bar, p);
        return li;
      }),
    );
  }

  function answer(question: string): void {
    const asked = message('user');
    asked.textContent = question;
    const reply = message('bot');
    if (!model || modelLang !== getLang()) {
      reply.innerHTML = label('needsTraining');
      button.classList.remove('is-calling');
      void button.offsetWidth;
      button.classList.add('is-calling');
      return;
    }
    const prompt = promptOf(question);
    const words = generate(model, prompt, { temperature: temperature() });
    clearTimeout(typing);
    reply.classList.add('is-typing');
    const start = document.createElement('span');
    start.className = 'ai-msg__prompt';
    start.textContent = prompt.length ? sentenceOf(prompt, forms) : '';
    reply.append(start);
    let first: [HTMLButtonElement, GeneratedWord] | null = null;
    let i = 0;
    const next = () => {
      if (i >= words.length) {
        reply.classList.remove('is-typing');
        if (first) pick(...first);
        return;
      }
      const w = words[i];
      const glue = /^[.,!?;:]$/.test(w.word) || (i === 0 && !prompt.length) ? '' : ' ';
      if (glue) reply.append(glue);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ai-word';
      b.setAttribute('aria-pressed', 'false');
      const shown = written(w.word);
      b.textContent = i === 0 && !prompt.length ? shown.charAt(0).toUpperCase() + shown.slice(1) : shown;
      b.addEventListener('click', () => pick(b, w));
      reply.append(b);
      if (!first) first = [b, w];
      chatLog.scrollTop = chatLog.scrollHeight;
      i++;
      if (still) next();
      else typing = window.setTimeout(next, 70);
    };
    next();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = field.value.trim();
    if (!question) return;
    field.value = '';
    answer(question.slice(0, 120));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-chat-suggest]').forEach((chip) =>
    chip.addEventListener('click', () => answer(chip.dataset.chatSuggest ?? chip.textContent ?? '')),
  );

  // ------------------------------------------------------------------ language
  const placeholder = (lang: Lang) => (field.placeholder = (lang === 'pl' ? field.dataset.placeholderPl : field.dataset.placeholderEn) ?? field.placeholder);
  placeholder(getLang());
  onLangChange((lang) => {
    placeholder(lang);
    if (modelLang === lang || (!model && !stop)) return;
    // a model of the other language knows none of these words: start over
    stop?.();
    stop = null;
    model = null;
    modelLang = null;
    clearTimeout(typing);
    button.disabled = false;
    button.innerHTML = label('train');
    setStatus('idle', 'idle');
    const hello = document.createElement('p');
    hello.className = 'ai-msg ai-msg--bot';
    hello.innerHTML = label('hello');
    chatLog.replaceChildren(hello);
    if (cands) cands.hidden = true;
  });
  root.dataset.state = 'idle';
  root.classList.add('is-live');
}
