import type { L } from '../content/types';

export interface TerminalCommand {
  cmd: string;
  args?: string;
  desc: L;
}

/** The main commands: listed first by "help" and in the "i" list of the terminal (in this order). */
export const TERMINAL_HELP: TerminalCommand[] = [
  { cmd: 'help', desc: { en: 'list the commands (also: ?)', pl: 'lista komend (także: ?)' } },
  { cmd: 'whoami', desc: { en: 'who I am, in short', pl: 'kim jestem, w skrócie' } },
  { cmd: 'skills', desc: { en: 'my skills by area', pl: 'umiejętności według obszarów' } },
  { cmd: 'courses', desc: { en: 'my learning paths: security and AI', pl: 'moje ścieżki nauki: bezpieczeństwo i AI' } },
  { cmd: 'log', desc: { en: 'the latest notes (also: notes)', pl: 'najnowsze notatki (także: notes)' } },
  { cmd: 'tests', desc: { en: 'results of this site’s own tests', pl: 'wyniki testów tej strony' } },
  { cmd: 'contact', desc: { en: 'e-mail and profiles', pl: 'e-mail i profile' } },
  { cmd: 'lang', args: 'en|pl', desc: { en: 'switch the language', pl: 'zmień język' } },
  { cmd: 'clear', desc: { en: 'clear the screen', pl: 'wyczyść ekran' } },
];

/** The rest, "for the curious": listed after the main ones. */
export const TERMINAL_EXTRAS: TerminalCommand[] = [
  { cmd: 'ls', desc: { en: 'list the files here', pl: 'lista plików' } },
  { cmd: 'cat', args: '<file>', desc: { en: 'read a file (one from ls)', pl: 'odczytaj plik (np. z ls)' } },
  { cmd: 'sudo', desc: { en: 'ask for admin rights', pl: 'poproś o prawa administratora' } },
  { cmd: 'rm', desc: { en: 'delete this site', pl: 'usuń tę stronę' } },
  { cmd: 'nmap', desc: { en: 'scan this site for open ports', pl: 'przeskanuj porty tej strony' } },
  { cmd: 'ping', desc: { en: 'check the connection', pl: 'sprawdź połączenie' } },
  { cmd: 'traceroute', desc: { en: 'trace a route into deep space', pl: 'prześledź trasę w głąb kosmosu' } },
  { cmd: 'redteam', desc: { en: 'switch to the attackers’ colours', pl: 'przełącz na barwy atakujących' } },
  { cmd: 'blueteam', desc: { en: 'bring back the defenders’ colours', pl: 'przywróć barwy obrońców' } },
  { cmd: 'echo', args: '<text>', desc: { en: 'print the text', pl: 'wypisz tekst' } },
  { cmd: 'date', desc: { en: 'date and time', pl: 'data i godzina' } },
  { cmd: 'history', desc: { en: 'the commands typed so far', pl: 'wpisane dotąd komendy' } },
  { cmd: 'exit', desc: { en: 'leave the terminal', pl: 'wyjdź z terminala' } },
];
