// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../i18n';
import { completions, execute, type LineClass, type Term } from './commands';
import { TERMINAL_EXTRAS, TERMINAL_HELP } from './help';

/** A terminal that keeps what the commands print. */
function fakeTerm(history: string[] = []) {
  const lines: Array<{ html: string; cls?: LineClass }> = [];
  const term: Term = {
    print: (html, cls) => lines.push({ html, cls }),
    clear: () => lines.splice(0),
    history: () => history,
  };
  /** The printed text as the English page shows it (without the Polish half of each line). */
  const text = () =>
    lines
      .map((l) => {
        const line = document.createElement('div');
        line.innerHTML = l.html;
        line.querySelectorAll('[data-l="pl"]').forEach((pl) => pl.remove());
        return line.textContent;
      })
      .join('\n');
  return { term, lines, text };
}

const run = async (line: string, history?: string[]) => {
  const t = fakeTerm(history);
  await execute(line, t.term);
  return t;
};

beforeEach(() => {
  setLang('en', false);
  // no waiting between the lines of "traceroute"
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
});

describe('help', () => {
  it('lists every command, the main ones first, then those for the curious', async () => {
    const { text } = await run('help');
    const all = [...TERMINAL_HELP, ...TERMINAL_EXTRAS].map((c) => c.cmd);
    const out = text();
    for (const cmd of all) expect(out).toContain(cmd);
    expect(out.indexOf('Available commands')).toBeLessThan(out.indexOf('For the curious'));
    expect(out.indexOf('clear')).toBeLessThan(out.indexOf('For the curious'));
    expect(out.indexOf('traceroute')).toBeGreaterThan(out.indexOf('For the curious'));
  });

  it('answers to "?" as well', async () => {
    expect((await run('?')).text()).toBe((await run('help')).text());
  });
});

describe('every listed command', () => {
  it.each([...TERMINAL_HELP, ...TERMINAL_EXTRAS].map((c) => c.cmd).filter((cmd) => !['log', 'tests', 'clear'].includes(cmd)))(
    '"%s" prints an answer and is not unknown',
    async (cmd) => {
      const { lines, text } = await run(cmd, ['whoami']);
      expect(lines.length).toBeGreaterThan(0);
      expect(text()).not.toContain('command not found');
    },
  );
});

describe('what the visitor types is printed as text', () => {
  const payload = '<img src=x onerror=alert(1)>';

  it('in an unknown command', async () => {
    const { lines } = await run(payload);
    expect(lines[0].html).toContain('command not found: &lt;img');
    expect(lines[0].cls).toBe('t-err');
    expect(lines.map((l) => l.html).join('')).not.toContain('<img');
  });

  it('in "echo"', async () => {
    const { lines } = await run(`echo ${payload}`);
    expect(lines[0].html).toBe('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('in "cat"', async () => {
    const { lines } = await run(`cat ${payload}`);
    expect(lines[0].html).toContain('&lt;img');
    expect(lines[0].html).not.toContain('<img');
  });

  it('in "traceroute"', async () => {
    const { lines } = await run(`traceroute ${payload}`);
    expect(lines[0].html).toContain('traceroute to &lt;img');
  });

  it('in "history"', async () => {
    const { lines } = await run('history', [payload]);
    expect(lines[0].html).toContain('&lt;img');
    expect(lines[0].html).not.toContain('<img');
  });
});

describe('commands', () => {
  it('take any letter case', async () => {
    expect((await run('WHOAMI')).text()).toBe((await run('whoami')).text());
  });

  it('ignore an empty line', async () => {
    expect((await run('   ')).lines).toHaveLength(0);
  });

  it('"echo" without text says how to use it', async () => {
    expect((await run('echo')).text()).toContain('usage: echo <text>');
  });

  it('"lang" switches the language, and explains itself for a language the site does not have', async () => {
    expect((await run('lang de')).text()).toContain('usage: lang en|pl');
    await run('lang pl');
    expect(document.documentElement.lang).toBe('pl');
  });

  it('"ls" lists the sections, the subpages and a bait file', async () => {
    const out = (await run('ls')).text();
    for (const item of ['about/', 'contact/', 'log/', 'report/', 'tech/', 'secrets.txt']) expect(out).toContain(item);
  });

  it('"cat secrets.txt" is denied', async () => {
    expect((await run('cat secrets.txt')).text()).toContain('ACCESS DENIED');
  });

  it('"traceroute" loses the signal in deep space and links to the 404 page', async () => {
    const { lines, text } = await run('traceroute');
    expect(text()).toContain('signal lost at sector 404');
    expect(lines.at(-1)?.html).toContain('href="deep-space/sector-404"');
  });
});

describe('completions', () => {
  it('completes the listed commands, main ones and those for the curious', () => {
    expect(completions('he')).toEqual(['help']);
    expect(completions('tr')).toEqual(['traceroute']);
    expect(completions('RED')).toEqual(['redteam']);
  });

  it('offers nothing for an unknown start', () => {
    expect(completions('xyz')).toEqual([]);
  });
});
