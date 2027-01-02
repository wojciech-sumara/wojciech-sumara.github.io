import { skills } from '../content/about';
import { emailAddress, profile } from '../content/profile';
import { aiQa } from '../content/aiQa';
import { security } from '../content/security';
import { getLang, setLang } from '../i18n';
import { setTeam } from '../fx/team';
import { esc, ext, tx, ui } from '../render/html';
import { loadReport, passedCount } from '../report/data';
import { TERMINAL_EXTRAS, TERMINAL_HELP, type TerminalCommand } from './help';

export type LineClass = 't-log' | 't-cmd' | 't-ok' | 't-err' | 't-dim';

/** What a command can do with the terminal. */
export interface Term {
  /** Prints one line of HTML. Escape (esc) anything the visitor typed. */
  print(html: string, cls?: LineClass): void;
  clear(): void;
  history(): string[];
}

type Run = (args: string[], term: Term) => void | Promise<void>;

/** A line in both languages: CSS shows the current one, like everywhere else on the page. */
const L = (en: string, pl: string) => tx({ en, pl });
const key = (html: string) => `<span class="t-key">${html}</span>`;
const dim = (html: string) => `<span class="t-dim">${html}</span>`;
const link = (href: string, label: string) => `<a class="t-link" href="${esc(href)}">${label}</a>`;
const pad = (s: string, width: number) => s + ' '.repeat(Math.max(2, width - s.length));
const host = () => esc(location.host || 'localhost');
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const listing = ({ cmd, args, desc }: TerminalCommand) => key(esc(pad(args ? `${cmd} ${args}` : cmd, 14))) + tx(desc);

/**
 * Where "traceroute" loses the signal: an address that does not exist, so GitHub Pages answers it with the 404 page
 * ("signal lost"; locally `npm run preview` does the same, see vite.config.ts).
 */
const LOST_SIGNAL = 'deep-space/sector-404';
/** The hops of "traceroute": the last answering one is a relay on the Moon (light takes ~2.56 s there and back). */
const HOPS: Array<[string, string]> = [
  ['gateway.local', '0.912 ms'],
  ['isp-core.net', '12.408 ms'],
  ['orbit-relay.sat', '487.351 ms'],
  ['moon-base.relay', '2563.112 ms'],
  ['* * *', ''],
  ['* * *', ''],
];

const COMMANDS = new Map<string, Run>(
  Object.entries({
    // ---------------------------------------------------------------- the main commands (help.ts: TERMINAL_HELP)
    help(_, term) {
      term.print(`${ui('term.info')}:`, 't-dim');
      for (const command of TERMINAL_HELP) term.print(listing(command));
      term.print(`${ui('term.extra')}:`, 't-dim');
      for (const command of TERMINAL_EXTRAS) term.print(listing(command));
    },

    whoami(_, term) {
      term.print(key(esc(profile.name)));
      term.print(ui('hero.role'));
      term.print(ui('hero.lead'), 't-dim');
    },

    skills(_, term) {
      for (const group of skills) {
        term.print(`${key(`▸ ${tx(group.title)}`)}  ${group.items.map((item) => tx(item)).join(', ')}`);
      }
    },

    courses(_, term) {
      const paths = [
        { title: ui('sec.security'), courses: security.courses },
        { title: ui('sec.aiqa'), courses: aiQa.courses },
      ];
      for (const path of paths) {
        term.print(key(`▸ ${path.title}`));
        for (const c of path.courses) {
          const state =
            c.status === 'done' ? 'DONE' : c.status === 'planned' ? 'PLAN' : `${String(c.progress ?? 0).padStart(3)}%`;
          const meta = [c.provider, c.year].filter(Boolean).map((v) => esc(v ?? '')).join(' · ');
          term.print(
            `${esc(`[${state}]`)} ${tx(c.name)} ${dim(`· ${meta}`)}`,
            c.status === 'done' ? 't-ok' : c.status === 'planned' ? 't-dim' : 't-log',
          );
        }
      }
    },

    async log(_, term) {
      const { publishedNotes, titleHtml } = await import('../notes/notes');
      const list = publishedNotes().slice(0, 5);
      if (!list.length) term.print(ui('notes.empty'), 't-dim');
      for (const note of list) {
        term.print(`${dim(esc(note.date))}  ${link(`log/?note=${encodeURIComponent(note.slug)}`, titleHtml(note))}`);
      }
      term.print(`→ ${link('log/', ui('nav.log'))}`);
    },

    async tests(_, term) {
      term.print(L('Fetching the latest test report…', 'Pobieram najnowszy raport testów…'), 't-dim');
      const report = await loadReport('report/results.json');
      if (!report) {
        term.print(
          L(
            'No report yet: the tests create it while the site is being published (locally: run the tests in e2e/ after npm run build).',
            'Raportu jeszcze nie ma: tworzą go testy podczas publikacji strony (lokalnie: testy z folderu e2e/ po npm run build).',
          ),
          't-dim',
        );
        return;
      }
      const ok = report.totals.failed === 0;
      const devices = report.projects.map((p) => p.name).join(' + ');
      term.print(
        `${ok ? '[PASS]' : '[FAIL]'} ${passedCount(report)}/${report.totals.total} ${L('passed', 'zaliczonych')} · ${(report.duration / 1000).toFixed(1)} s · ${esc(devices)}`,
        ok ? 't-ok' : 't-err',
      );
      term.print(`→ ${link('report/', ui('report.title'))}`);
    },

    contact(_, term) {
      const email = emailAddress();
      const short = (url: string) => esc(url.replace(/^https?:\/\/(www\.)?/, ''));
      if (email) term.print(`${pad('e-mail', 10)}${link(`mailto:${email}`, esc(email))}`);
      if (profile.linkedin) term.print(`${pad('linkedin', 10)}${ext(profile.linkedin, short(profile.linkedin), 't-link')}`);
      if (profile.github) term.print(`${pad('github', 10)}${ext(profile.github, short(profile.github), 't-link')}`);
      term.print(`→ ${link('#contact', L('contact form', 'formularz kontaktowy'))}`);
    },

    lang([value], term) {
      if (value !== 'en' && value !== 'pl') {
        term.print(L('usage: lang en|pl', 'użycie: lang en|pl'), 't-dim');
        return;
      }
      setLang(value);
      term.print(L('Language: English', 'Język: polski'), 't-ok');
    },

    clear(_, term) {
      term.clear();
    },

    // ---------------------------------------------------------------- for the curious (help.ts: TERMINAL_EXTRAS)
    sudo(_, term) {
      term.print('[sudo] password for guest: ********', 't-dim');
      term.print(L('guest is not in the sudoers file. This incident will be reported.', 'guest nie ma uprawnień sudo. Ten incydent zostanie zgłoszony.'), 't-err');
    },

    rm(_, term) {
      term.print(L('rm: permission denied: this site is read-only (and every change is tested)', 'rm: brak uprawnień: ta strona jest tylko do odczytu (a każda zmiana jest testowana)'), 't-err');
    },

    ls(_, term) {
      const sections = ['about', 'experience', 'projects', 'certificates', 'goals', 'ai-qa', 'security', 'contact'];
      const items = sections.map((id) => link(`#${id}`, `${id}/`));
      items.push(link('log/', 'log/'), link('ai/', 'ai/'), link('report/', 'report/'), link('tech/', 'tech/'), '<span class="t-bad">secrets.txt</span>');
      term.print(items.join('  '));
    },

    cat([file], term) {
      if (!file) {
        term.print(L('usage: cat <file>', 'użycie: cat <plik>'), 't-dim');
      } else if (/secret/i.test(file)) {
        term.print('ACCESS DENIED', 't-err');
        term.print(L('Nice try. Curiosity is a good trait in a tester.', 'Niezła próba. Ciekawość to dobra cecha testera.'), 't-dim');
      } else {
        term.print(`cat: ${esc(file)}: ${L('No such file or directory', 'Nie ma takiego pliku ani katalogu')}`, 't-err');
      }
    },

    redteam(_, term) {
      if (!setTeam('red')) {
        term.print(L('Red team mode is already on.', 'Tryb red team jest już włączony.'), 't-dim');
        return;
      }
      term.print(L('[!] RED TEAM MODE: offensive palette engaged.', '[!] TRYB RED TEAM: włączono paletę ofensywną.'), 't-err');
      term.print(L('Type "blueteam" to restore the defences.', 'Wpisz "blueteam", aby przywrócić obronę.'), 't-dim');
    },

    blueteam(_, term) {
      if (!setTeam('blue')) {
        term.print(L('The blue team is already on duty.', 'Blue team już pełni służbę.'), 't-dim');
        return;
      }
      term.print(L('[OK] Defences restored. Welcome back, blue team.', '[OK] Obrona przywrócona. Witaj z powrotem, blue team.'), 't-ok');
    },

    nmap(_, term) {
      term.print(`Nmap scan report for ${host()}`, 't-dim');
      term.print('PORT     STATE  SERVICE');
      term.print('443/tcp  open   https', 't-ok');
      term.print(L('1 open port, and it is covered by tests.', '1 otwarty port i jest pokryty testami.'), 't-dim');
    },

    ping(_, term) {
      term.print(`PONG ${host()} · ${L('everything here runs in your browser', 'wszystko tutaj działa w Twojej przeglądarce')}`, 't-ok');
    },

    /** Hop by hop into deep space, until the signal is lost: the link leads to the 404 page. */
    async traceroute([target], term) {
      const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
      term.print(`traceroute to ${esc((target || 'deep-space').slice(0, 40))}, 30 hops max`, 't-dim');
      for (const [i, [name, time]] of HOPS.entries()) {
        await sleep(wait);
        term.print(`${String(i + 1).padStart(2)}  ${pad(name, 18)}${time}`, time ? 't-log' : 't-dim');
      }
      await sleep(wait);
      term.print(`[!] ${L('signal lost at sector 404', 'utracono sygnał w sektorze 404')}`, 't-err');
      term.print(`→ ${link(LOST_SIGNAL, L('follow the lost signal', 'podążaj za utraconym sygnałem'))}`);
    },

    echo(args, term) {
      if (!args.length) {
        term.print(L('usage: echo <text>', 'użycie: echo <tekst>'), 't-dim');
        return;
      }
      term.print(esc(args.join(' ')));
    },

    date(_, term) {
      term.print(esc(new Date().toLocaleString(getLang() === 'pl' ? 'pl-PL' : 'en-GB')));
    },

    history(_, term) {
      term.history().forEach((line, i) => term.print(`${String(i + 1).padStart(4)}  ${esc(line)}`));
    },

    exit(_, term) {
      term.print(L('There is no exit. Only "help".', 'Stąd nie ma wyjścia. Jest tylko "help".'), 't-dim');
    },
  } satisfies Record<string, Run>),
);
COMMANDS.set('?', COMMANDS.get('help')!);
// the learning log was called "Notes" at first: "notes" still works
COMMANDS.set('notes', COMMANDS.get('log')!);

/** Runs one command line. */
export async function execute(line: string, term: Term): Promise<void> {
  const [name = '', ...args] = line.trim().split(/\s+/);
  if (!name) return;
  const run = COMMANDS.get(name.toLowerCase());
  if (!run) {
    term.print(`zsh: command not found: ${esc(name)}`, 't-err');
    term.print(L('Type "help" to see the commands.', 'Wpisz "help", aby zobaczyć komendy.'), 't-dim');
    return;
  }
  await run(args, term);
}

/** Tab completion: the listed commands that start with the typed text. */
export const completions = (prefix: string): string[] =>
  [...TERMINAL_HELP, ...TERMINAL_EXTRAS].map((h) => h.cmd).filter((cmd) => cmd.startsWith(prefix.toLowerCase()));
