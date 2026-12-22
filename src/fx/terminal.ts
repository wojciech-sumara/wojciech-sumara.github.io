import { terminalScript } from '../content/security';
import { getLang, onLangChange, t } from '../i18n';
import { esc } from '../render/html';
import { completions, execute, type LineClass, type Term } from '../terminal/commands';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const lineClass = (line: string) => (line.startsWith('$') ? 't-cmd' : line.startsWith('[OK]') ? 't-ok' : 't-log');

/** Most lines kept on screen; older ones scroll away for good. */
const MAX_LINES = 300;

/**
 * The terminal in the Cybersecurity section: types the security "scan" once it scrolls into view,
 * then waits for commands (src/terminal/commands.ts). The "i" button lists them.
 */
export function initTerminal(): void {
  const box = document.querySelector<HTMLElement>('[data-terminal]');
  const out = box?.querySelector<HTMLElement>('[data-terminal-out]');
  const screen = box?.querySelector<HTMLElement>('[data-terminal-screen]');
  const log = box?.querySelector<HTMLElement>('[data-terminal-log]');
  const form = box?.querySelector<HTMLFormElement>('[data-terminal-form]');
  const input = box?.querySelector<HTMLInputElement>('[data-terminal-input]');
  const hint = box?.querySelector<HTMLElement>('[data-terminal-hint]');
  if (!box || !out || !screen || !log || !form || !input) return;

  const scrollDown = () => (screen.scrollTop = screen.scrollHeight);

  // ---------------------------------------------------------------- the intro "scan"
  // a bare prompt at the end of the script ("$ ") is replaced by the real one
  const script = terminalScript.filter((line, i, all) => !(i === all.length - 1 && line.trim() === '$'));
  let skip = false; // a click while typing prints the rest at once
  let focusWhenReady = false;
  let markReady: () => void = () => {};
  const ready = new Promise<void>((resolve) => (markReady = resolve));
  let isReady = false;

  const addLine = (line: string) => {
    const span = document.createElement('span');
    span.className = lineClass(line);
    out.append(span);
    return span;
  };

  const finish = () => {
    if (isReady) return;
    isReady = true;
    box.classList.add('is-done');
    form.hidden = false;
    if (hint) hint.hidden = false;
    scrollDown();
    markReady();
    if (focusWhenReady) input.focus({ preventScroll: true });
  };

  const type = async () => {
    for (const [i, line] of script.entries()) {
      const span = addLine(line);
      if (!skip && line.startsWith('$')) {
        for (const ch of line) {
          if (skip) break;
          span.textContent += ch;
          await sleep(26 + Math.random() * 45);
        }
        if (!skip) await sleep(380);
      } else if (!skip) {
        for (let n = 3; n < line.length + 3 && !skip; n += 3) {
          span.textContent = line.slice(0, n);
          await sleep(14);
        }
        if (!skip) await sleep(line.startsWith('[OK]') ? 500 : 260);
      }
      span.textContent = line;
      if (i < script.length - 1) out.append('\n');
    }
    finish();
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    skip = true;
    void type();
  } else {
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        void type();
      },
      { threshold: 0.45 },
    );
    io.observe(box);
  }

  // ---------------------------------------------------------------- commands
  const history: string[] = [];
  let cursor = 0; // position while browsing the history with ↑ / ↓
  let draft = '';

  const print = (html: string, cls: LineClass = 't-log') => {
    const line = document.createElement('div');
    line.className = cls;
    line.innerHTML = html;
    log.append(line);
    while (log.childElementCount > MAX_LINES) log.firstElementChild?.remove();
    scrollDown();
  };
  const term: Term = {
    print,
    clear: () => {
      log.replaceChildren();
      out.replaceChildren();
    },
    history: () => [...history],
  };

  const run = async (line: string) => {
    if (!isReady) {
      skip = true;
      await ready;
    }
    const cmd = line.trim();
    print(`<span class="t-ps1">$</span> ${esc(cmd)}`, 't-cmd');
    if (!cmd) return;
    if (history[history.length - 1] !== cmd) history.push(cmd);
    cursor = history.length;
    if (hint) hint.hidden = true;
    // busy while the command runs: screen readers announce its whole answer at once (tests wait for it too)
    log.setAttribute('aria-busy', 'true');
    try {
      await execute(cmd, term);
    } catch {
      print('error: something went wrong, try again', 't-err');
    } finally {
      log.removeAttribute('aria-busy');
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = input.value;
    input.value = '';
    void run(value);
  });

  input.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && history.length) {
      e.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor = Math.min(history.length, Math.max(0, cursor + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = cursor === history.length ? draft : history[cursor];
      const end = input.value.length;
      requestAnimationFrame(() => input.setSelectionRange(end, end));
    } else if (e.key === 'Tab' && !e.shiftKey) {
      // completes command names; with nothing to complete, Tab moves the focus as usual
      const typed = input.value.trimStart();
      if (!typed || typed.includes(' ')) return;
      const options = completions(typed);
      if (!options.length) return;
      e.preventDefault();
      if (options.length === 1) {
        input.value = `${options[0]} `;
      } else {
        print(`<span class="t-ps1">$</span> ${esc(typed)}`, 't-cmd');
        print(options.map(esc).join('  '), 't-dim');
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      term.clear();
    }
  });

  // a click on the screen focuses the prompt (or finishes the intro first)
  screen.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a, button, input')) return;
    if (window.getSelection()?.toString()) return; // the visitor is selecting text
    if (!isReady) {
      skip = true;
      focusWhenReady = true;
      return;
    }
    input.focus({ preventScroll: true });
  });

  const label = () => input.setAttribute('aria-label', t('term.input'));
  onLangChange(label);
  label();

  initHelp(box, (cmd) => {
    void run(cmd);
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) input.focus({ preventScroll: true });
  });
}

/** The "i" list of commands: opens on hover (mouse), on click or tap; a command in it runs on click. */
function initHelp(box: HTMLElement, run: (cmd: string) => void): void {
  const help = box.querySelector<HTMLElement>('[data-term-help]');
  const btn = help?.querySelector<HTMLButtonElement>('[data-term-help-btn]');
  if (!help || !btn) return;

  const setOpen = (open: boolean) => {
    help.classList.toggle('is-open', open);
    if (open) help.classList.remove('is-muted');
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => setOpen(!help.classList.contains('is-open')));
  // the button pulses until the list has been seen once
  const seen = () => help.classList.add('was-seen');
  help.addEventListener('pointerenter', seen, { once: true });
  btn.addEventListener('focus', seen, { once: true });
  document.addEventListener('pointerdown', (e) => {
    if (help.classList.contains('is-open') && !help.contains(e.target as Node)) setOpen(false);
  });
  help.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    setOpen(false);
    btn.focus();
  });
  // after running a command, keep the list closed until the pointer leaves it (the output is behind it)
  help.addEventListener('pointerleave', () => help.classList.remove('is-muted'));

  help.querySelectorAll<HTMLButtonElement>('[data-term-run]').forEach((cmdBtn) =>
    cmdBtn.addEventListener('click', () => {
      let cmd = cmdBtn.dataset.termRun ?? '';
      if (cmd === 'lang') cmd = `lang ${getLang() === 'en' ? 'pl' : 'en'}`;
      setOpen(false);
      help.classList.add('is-muted');
      run(cmd);
    }),
  );
}
