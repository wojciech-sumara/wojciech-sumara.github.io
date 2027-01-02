import { initShell } from '../shell/shell';
import '../styles/sections.css';
import '../styles/terminal.css';
import '../styles/report.css';

import type { Lang } from '../content/types';
import { initReveal } from '../fx/reveal';
import { onLangChange, t } from '../i18n';
import { esc, tx, ui } from '../render/html';
import { areaScore, loadReport, passedCount, type Report, type TestArea, type TestRow } from '../report/data';
import { performancePanel } from '../report/performance';
import type { TextKey } from '../content/texts';

/** Polish names of the tests in e2e/tests, by the first line of their docstring (a test missing here is shown in English). */
const TITLES_PL: Record<string, string> = {
  // ui
  'The home page shows the name and starts the 3D core.': 'Strona główna pokazuje imię i uruchamia rdzeń 3D.',
  'The hero shows the course I am taking now and how far along I am.': 'Strona główna pokazuje kurs, który teraz robię, i jak daleko w nim jestem.',
  'On a phone the hero text starts below the 3D core and below the top bar.':
    'Na telefonie tekst strony głównej zaczyna się pod rdzeniem 3D i pod górnym paskiem.',
  'Every section of the home page appears while scrolling down.': 'Każda sekcja strony głównej pojawia się podczas przewijania.',
  'No part of the home page is wider than the screen.': 'Żadna część strony głównej nie jest szersza niż ekran.',
  'After a message is sent, the contact form stays locked until the page is reloaded.':
    'Po wysłaniu wiadomości formularz kontaktowy jest zablokowany do odświeżenia strony.',
  'The contact form does not send an empty message: it names every empty field, in the page\'s language.':
    'Formularz kontaktowy nie wysyła pustej wiadomości: wskazuje każde puste pole w języku strony.',
  'A name made of spaces only counts as empty: the form does not send the message.':
    'Imię złożone z samych spacji liczy się jako puste: formularz nie wysyła wiadomości.',
  'Every link of the menu leads to a section of the home page.': 'Każdy link w menu prowadzi do sekcji strony głównej.',
  "The agent in the home page's AI section types its task line by line once it is scrolled to.":
    'Agent w sekcji o AI na stronie głównej wypisuje swoje zadanie linia po linii, gdy sekcja pojawi się na ekranie.',
  "With reduced motion the agent's task in the home page's AI section is shown at once.":
    'Przy ograniczonym ruchu zadanie agenta w sekcji o AI na stronie głównej widać od razu.',
  'The "More" menu lists the subpages: the learning log, AI, the test report, under the hood and the accessibility statement.':
    'Menu „Więcej” zawiera podstrony: dziennik nauki, AI, raport testów, „Pod maską” i deklarację dostępności.',
  'Switching to Polish changes the texts and stays after reloading the page.':
    'Przełączenie na polski zmienia teksty i zostaje po przeładowaniu strony.',
  'A link with ?lang=pl opens the site in Polish.': 'Link z ?lang=pl otwiera stronę po polsku.',
  'The terminal types its security check and then waits for commands.': 'Terminal wypisuje test bezpieczeństwa, a potem czeka na komendy.',
  'Every command from the terminal\'s "i" list prints an answer.': 'Każda komenda z listy „i” terminala wypisuje odpowiedź.',
  'The "traceroute" command loses its signal in deep space, and its link opens the "Signal lost" page.':
    'Komenda „traceroute” gubi sygnał w głębi kosmosu, a jej link otwiera stronę „Utracono sygnał”.',
  'Every note of the learning log opens from its card and leads back to the list.':
    'Każda notatka dziennika nauki otwiera się z karty i prowadzi z powrotem do listy.',
  'Each topic filter of the learning log shows only the notes with that topic.':
    'Każdy filtr tematu w dzienniku nauki pokazuje tylko notatki z tym tematem.',
  'The test report page shows the status, the score and every test of a run.': 'Strona raportu pokazuje status, wynik i każdy test przebiegu.',
  'Every part of the test report page appears while scrolling, also for a long run with all its results open.':
    'Każda część strony raportu pojawia się podczas przewijania, także przy długim przebiegu z rozwiniętymi wynikami.',
  'The test report with its results by device open has no serious accessibility issues (axe-core, WCAG 2.2 AA).':
    'Raport testów z rozwiniętymi wynikami według urządzenia nie ma poważnych problemów z dostępnością (axe-core, WCAG 2.2 AA).',
  'Nothing scrolls below the footer of the page, also with a long test run in the report.':
    'Pod stopką strony nic się nie przewija, także przy długim przebiegu testów w raporcie.',
  'The results by device start folded by kind of test; a click opens one with its tests, another click folds it.':
    'Wyniki według urządzenia są na start zwinięte według rodzaju testów; kliknięcie rozwija jeden z nich z jego testami, kolejne go zwija.',
  'The test report page shows the measured performance of every page against its budget.':
    'Strona raportu pokazuje zmierzoną wydajność każdej strony na tle jej budżetu.',
  'The accessibility statement shows how many automated accessibility scans the published version passed.':
    'Deklaracja dostępności pokazuje, ile automatycznych skanów dostępności zaliczyła opublikowana wersja.',
  'On the first visit in a tab the boot sequence uncovers the first screen; after a reload it does not play.':
    'Przy pierwszej wizycie w karcie sekwencja startowa odsłania pierwszy ekran; po przeładowaniu już się nie odtwarza.',
  'A link to a section (/#projects) opens without the boot sequence.': 'Link do sekcji (/#projects) otwiera się bez sekwencji startowej.',
  'The 3D core waits in standby with an "Activate core" button on it.': 'Rdzeń 3D czeka uśpiony, z przyciskiem „Aktywuj rdzeń”.',
  '"Activate core" runs the activation with its HUD label; then POWER and AUDIO switches control the core.':
    '„Aktywuj rdzeń” uruchamia aktywację z licznikiem w HUD; potem rdzeniem sterują przełączniki POWER i AUDIO.',
  'The activated core loads its voice line in the language of the page.': 'Aktywowany rdzeń wczytuje swoją kwestię w języku strony.',
  'The AUDIO switch turns the core\'s sound off and on again.': 'Przełącznik AUDIO wyłącza dźwięk rdzenia i włącza go z powrotem.',
  'POWER puts the core back to sleep: "Activate core" returns and the switches go.':
    'POWER usypia rdzeń: wraca przycisk „Aktywuj rdzeń”, a przełączniki znikają.',
  'With the keyboard, the focus moves from "Activate core" to POWER, and back after sleep.':
    'Z klawiaturą fokus przechodzi z „Aktywuj rdzeń” na POWER, a po uśpieniu wraca.',
  'The tiles around the active core lead to the sections and subpages, in the header menu\'s order.':
    'Kafelki wokół aktywnego rdzenia prowadzą do sekcji i podstron, w kolejności menu w nagłówku.',
  'Pointing at a tile around the core opens a panel describing the section; its "Go" takes the visitor there.':
    'Wskazanie kafelka wokół rdzenia otwiera panel z opisem sekcji; jego „Przejdź” prowadzi do niej.',
  'A focused tile opens its panel as well, and Escape closes it.': 'Kafelek z fokusem też otwiera swój panel, a Escape go zamyka.',
  'On a phone a tap on a tile around the core shows its panel under the core, which closes by itself after 5 s.':
    'Na telefonie stuknięcie kafelka wokół rdzenia pokazuje pod rdzeniem jego panel, który sam znika po 5 s.',
  'On a phone a second tap on the same tile around the core takes the visitor to its section.':
    'Na telefonie drugie stuknięcie tego samego kafelka wokół rdzenia przenosi do jego sekcji.',
  'On a phone in landscape the core is too small for readable tiles: no menu around it (the header menu is enough).':
    'Na telefonie w poziomie rdzeń jest za mały na czytelne kafelki: nie ma wokół niego menu (wystarcza menu w nagłówku).',
  'Before the first run the test report page explains where the results come from.':
    'Przed pierwszym przebiegiem strona raportu wyjaśnia, skąd biorą się wyniki.',
  'A missing address shows the "Signal lost" page, the requested path and a way back home.':
    'Nieistniejący adres pokazuje stronę „Utracono sygnał”, wpisaną ścieżkę i drogę na stronę główną.',
  'The certificate preview opens from its card, shows the next certificate and closes with its button.':
    'Podgląd certyfikatu otwiera się z karty, pokazuje następny certyfikat i zamyka się przyciskiem.',
  'Escape closes the certificate preview and puts the focus back on the button that opened it.':
    'Escape zamyka podgląd certyfikatu i przywraca fokus na przycisk, który go otworzył.',
  'With a mouse, HUD brackets lock onto the link under the pointer.': 'Przy myszy narożniki HUD namierzają link pod kursorem.',
  'A click or a tap sends out a sonar ping that fades away.': 'Kliknięcie lub dotknięcie wysyła impuls sonaru, który zanika.',
  'On another tab the title says "Signal lost"; back on the tab it greets the visitor, then returns.':
    'Na innej karcie tytuł mówi „Utracono sygnał”; po powrocie wita gościa, a potem wraca do siebie.',
  // security
  'The terminal prints HTML typed by a visitor as text: it does not run it.': 'Terminal wypisuje HTML wpisany przez gościa jako tekst: nie uruchamia go.',
  'The 404 page writes HTML from the address back as text: it does not run it.': 'Strona 404 wypisuje HTML z adresu jako tekst: nie uruchamia go.',
  'No note of the learning log contains scripts, frames, event handlers or javascript: links.':
    'Żadna notatka dziennika nauki nie zawiera skryptów, ramek, obsługi zdarzeń ani linków javascript:.',
  'Every link that opens a new tab carries rel="noopener noreferrer".': 'Każdy link otwierany w nowej karcie ma rel="noopener noreferrer".',
  'The page loads nothing from other servers: no trackers, CDNs or external fonts.':
    'Strona nie ładuje niczego z innych serwerów: żadnych trackerów, CDN ani zewnętrznych czcionek.',
  'The contact e-mail shown on the page is not written whole in its HTML or scripts (bots cannot harvest it).':
    'E-mail kontaktowy ze strony nie jest zapisany w całości w jej HTML ani skryptach (boty go nie zbiorą).',
  'The page declares a Content Security Policy: its own scripts only, no inline code or eval, no plugins.':
    'Strona deklaruje Content Security Policy: tylko własne skrypty, bez kodu inline i eval, bez wtyczek.',
  'Code injected into the page (an inline handler and an inline script) is refused by the policy.':
    'Kod wstrzyknięty do strony (obsługa zdarzenia i skrypt inline) zostaje zablokowany przez politykę.',
  'security.txt says how to report a vulnerability, and is valid for less than a year.':
    'security.txt mówi, jak zgłosić podatność, i jest ważny krócej niż rok.',
  'The page sends other sites only its own address (referrer policy), and its first script guards it against being framed.':
    'Strona przekazuje innym stronom tylko swój adres (polityka referrer), a jej pierwszy skrypt chroni ją przed osadzeniem w ramce.',
  'Inside a frame of another site the page hides everything and shows only a link that opens it in its own tab.':
    'W ramce innej strony strona ukrywa całą treść i pokazuje tylko link, który otwiera ją w osobnej karcie.',
  // accessibility
  'The page has no serious accessibility issues (axe-core, WCAG 2.2 AA).': 'Strona nie ma poważnych problemów z dostępnością (axe-core, WCAG 2.2 AA).',
  'The open certificate preview has no serious accessibility issues (axe-core, WCAG 2.2 AA).':
    'Otwarty podgląd certyfikatu nie ma poważnych problemów z dostępnością (axe-core, WCAG 2.2 AA).',
  'The active core with its menu and an open panel has no serious accessibility issues (axe-core, WCAG 2.2 AA).':
    'Aktywny rdzeń z menu i otwartym panelem nie ma poważnych problemów z dostępnością (axe-core, WCAG 2.2 AA).',
  // performance
  'The page shows its main content quickly and its layout does not jump (LCP and CLS within budget).':
    'Strona szybko pokazuje główną treść, a układ nie skacze (LCP i CLS w budżecie).',
  'Everything the page loads, scrolled to the end, stays within its size and request budget.':
    'Wszystko, co strona ładuje po przewinięciu do końca, mieści się w budżecie rozmiaru i liczby żądań.',
  'The 3D core draws only while it is on screen: scrolled away, it stops and leaves the processor alone.':
    'Rdzeń 3D rysuje tylko na ekranie: po przewinięciu dalej zatrzymuje się i nie obciąża procesora.',
  // HTTP / API
  'The page answers 200 with an HTML document that has a title.': 'Strona odpowiada 200 dokumentem HTML z tytułem.',
  'An address that does not exist answers with the 404 status.': 'Nieistniejący adres odpowiada statusem 404.',
  'The link preview image (og:image) is a JPEG of the size the page declares.':
    'Obrazek podglądu linku (og:image) to JPEG o rozmiarze, który deklaruje strona.',
  'The data of the test report page (report/results.json) is valid JSON.': 'Dane strony raportu (report/results.json) to poprawny JSON.',
  'The voice line the core speaks after activation is published as an MP3 file, in English and in Polish.':
    'Kwestia, którą rdzeń mówi po aktywacji, jest opublikowana jako plik MP3, po angielsku i po polsku.',
  'The page has a title, a description, its canonical address, link preview tags and its Polish version.':
    'Strona ma tytuł, opis, adres kanoniczny, tagi podglądu linku i wskazaną wersję polską.',
  'robots.txt lets search engines in and points them to the sitemap.': 'robots.txt wpuszcza wyszukiwarki i wskazuje im mapę strony.',
  'The sitemap lists every page, and every address in it works.': 'Mapa strony wymienia każdą stronę, a każdy jej adres działa.',
  'The home page tells search engines who the site is about (schema.org Person).':
    'Strona główna mówi wyszukiwarkom, kogo dotyczy (schema.org Person).',
  "The page links the site's icons (browser tab, bookmarks, phone home screen) and its web manifest, and each is published.":
    'Strona linkuje ikony witryny (karta przeglądarki, zakładki, ekran telefonu) i manifest aplikacji, a każdy z tych plików jest opublikowany.',
  'The icons are what they claim: an ICO of 16, 32 and 48 px, an SVG, an opaque 180×180 Apple touch icon, and a web manifest with 192 and 512 px icons.':
    'Ikony są tym, czym mają być: ICO 16, 32 i 48 px, SVG, nieprzezroczysta ikona Apple 180×180 i manifest z ikonami 192 i 512 px.',
  // UI: privacy, without JavaScript
  'The link under the contact form opens the privacy notice, with all its parts, in the language chosen on the site.':
    'Link pod formularzem kontaktowym otwiera informację o prywatności, ze wszystkimi częściami, w języku wybranym na stronie.',
  'The footer of every page links the privacy notice and the accessibility statement.':
    'Stopka każdej strony linkuje informację o prywatności i deklarację dostępności.',
  'The "Privacy notice" link in the footer opens the notice.': 'Link „Informacja o prywatności” w stopce otwiera informację.',
  'Without JavaScript the home page shows the name and every section at once, its terminal says it needs JavaScript, and the language switch is hidden.':
    'Bez JavaScriptu strona główna od razu pokazuje imię i nazwisko oraz wszystkie sekcje, terminal mówi, że potrzebuje JavaScriptu, a przełącznik języka jest ukryty.',
  'Without JavaScript the browser sends the contact form to Formspree by itself, every field required; the e-mail address, put together by the script, is not in the page.':
    'Bez JavaScriptu przeglądarka sama wysyła formularz do Formspree, każde pole jest wymagane; adresu e-mail, który składa skrypt, nie ma na stronie.',
  'The privacy notice is written into its page: without JavaScript it shows all its parts.':
    'Informacja o prywatności jest zapisana w stronie: bez JavaScriptu pokazuje wszystkie części.',
  'The accessibility statement is written into its page: without JavaScript it shows all its parts.':
    'Deklaracja dostępności jest zapisana w stronie: bez JavaScriptu pokazuje wszystkie części.',
  'The learning log and the test report need JavaScript: without it they say so and link to the home page.':
    'Dziennik nauki i raport testów potrzebują JavaScriptu: bez niego mówią o tym i linkują do strony głównej.',
  'Without JavaScript "Under the hood" shows all its parts at once, and CSS draws its pipeline diagram and its core.':
    'Bez JavaScriptu „Pod maską” od razu pokazuje wszystkie części, a schemat linii publikacji i rdzeń rysuje CSS.',
  // UI: "Under the hood"
  '"More" in the menu opens "Under the hood", with all its parts, in the language chosen on the site.':
    '„Więcej” w menu otwiera „Pod maską”, ze wszystkimi częściami, w języku wybranym na stronie.',
  'The pipeline diagram of "Under the hood" gathers from particles stage by stage, then data packets run through every stage.':
    'Schemat linii publikacji na „Pod maską” składa się z cząsteczek etap po etapie, a potem pakiety danych przebiegają przez każdy etap.',
  'When the window narrows, the pipeline diagram of "Under the hood" turns from a row into a column, its particles moving with the nodes.':
    'Gdy okno się zwęża, schemat na „Pod maską” zmienia się z wiersza w kolumnę, a jego cząsteczki przesuwają się razem z węzłami.',
  'With reduced motion the pipeline diagram of "Under the hood" is drawn at once, without particles: every stage, its ring and the links.':
    'Przy ograniczonym ruchu schemat na „Pod maską” jest narysowany od razu, bez cząsteczek: każdy etap, jego pierścień i połączenia.',
  'When the core of "Under the hood" comes into view, particles fall from above and land on its glass sphere and rings, which then keep turning.':
    'Gdy rdzeń na „Pod maską” pojawia się na ekranie, cząsteczki spadają z góry i lądują na jego szklanej kuli i pierścieniach, które potem się obracają.',
  'With reduced motion the core of "Under the hood" is drawn at once, assembled and still, with no particles falling.':
    'Przy ograniczonym ruchu rdzeń na „Pod maską” jest narysowany od razu, złożony i nieruchomy, bez spadających cząsteczek.',
  '"Under the hood" shows the tests of the latest run (in all and by area) and the number of unit tests.':
    '„Pod maską” pokazuje testy ostatniego przebiegu (wszystkie i według obszarów) oraz liczbę testów jednostkowych.',
  'Before the first deployment "Under the hood" shows no numbers of system tests and says they come later.':
    'Przed pierwszą publikacją „Pod maską” nie pokazuje liczb testów systemowych i mówi, że pojawią się później.',
  '"Under the hood" lists the devices the tests run on (e2e/config/site.yaml), with their browser engines and screen sizes.':
    '„Pod maską” wymienia urządzenia, na których działają testy (e2e/config/site.yaml), z ich silnikami przeglądarek i rozmiarami ekranu.',
  'The example of a missing address on "Under the hood" leads to the "Signal lost" page, which writes the address back.':
    'Przykład nieistniejącego adresu na „Pod maską” prowadzi do strony „Utracono sygnał”, która wypisuje ten adres.',
  // the AI page
  '"More" in the menu opens the AI page, with all its parts, in the language chosen on the site.':
    '„Więcej” w menu otwiera stronę o AI, ze wszystkimi częściami, w języku wybranym na stronie.',
  'At the top of the AI page a point of light bursts and its particles settle into a living neural network, which can be played again.':
    'Na górze strony o AI punkt światła wybucha, a jego cząsteczki układają się w żywą sieć neuronową, którą można odtworzyć jeszcze raz.',
  'With reduced motion the neural network at the top of the AI page is drawn at once, finished and still.':
    'Przy ograniczonym ruchu sieć neuronowa na górze strony o AI jest rysowana od razu, gotowa i nieruchoma.',
  'The history of AI lights up event by event while scrolling, the year beside it counting on; the AI winters are marked.':
    'Historia AI zapala się wydarzenie po wydarzeniu podczas przewijania, a rok obok niej odlicza dalej; zimy AI są oznaczone.',
  'The small network of the AI page tells a real bug from a flaky test by its inputs, and a screen reader hears the answer.':
    'Mała sieć na stronie o AI odróżnia prawdziwy błąd od niestabilnego testu po swoich wejściach, a czytnik ekranu słyszy odpowiedź.',
  'The tokenizer of the AI page cuts a sentence into numbered tokens as it is typed, and the map of meanings lights up the words it knows.':
    'Tokenizer na stronie o AI tnie zdanie na ponumerowane tokeny w trakcie pisania, a mapa znaczeń zapala słowa, które zna.',
  'The mini model of the AI page learns in the browser (its loss falls), then answers a question word by word and shows the words it weighed.':
    'Mini model na stronie o AI uczy się w przeglądarce (jego strata spada), potem odpowiada na pytanie słowo po słowie i pokazuje słowa, które rozważał.',
  'The agent of the AI page runs round its loop (plan, act, observe, decide) through its task line by line, says it is done and can run again.':
    'Agent na stronie o AI krąży po swojej pętli (planuj, działaj, obserwuj, oceń) przez zadanie linia po linii, mówi, że skończył, i może ruszyć od nowa.',
  'With reduced motion the agent\'s whole task on the AI page is shown at once, done.':
    'Przy ograniczonym ruchu całe zadanie agenta na stronie o AI jest pokazane od razu, zakończone.',
  'Without JavaScript the AI page shows all its parts at once: a still picture of the network, the whole timeline and the agent\'s task; what needs scripts is hidden.':
    'Bez JavaScriptu strona o AI pokazuje od razu wszystkie części: nieruchomy obraz sieci, całą oś czasu i zadanie agenta; to, co wymaga skryptów, jest ukryte.',
};

const root = document.querySelector<HTMLElement>('[data-report]');
const testTitle = (title: string) => (TITLES_PL[title] ? tx({ en: title, pl: TITLES_PL[title] }) : esc(title));
/** Title of a row: the test, plus its parameter (e.g. the page it checks). */
const rowTitle = (x: TestRow) => `${testTitle(x.title)}${x.variant ? ` <span class="report-variant">${esc(x.variant)}</span>` : ''}`;
const rowKey = (x: TestRow) => `${x.title}\u0000${x.variant ?? ''}`;
const AREAS: Array<[TestArea, TextKey]> = [
  ['ui', 'report.area.ui'],
  ['security', 'report.area.security'],
  ['accessibility', 'report.area.accessibility'],
  ['performance', 'report.area.performance'],
  ['api', 'report.area.api'],
];
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}\u00a0s`;
const perLang = (html: (lang: Lang) => string) => `<span data-l="en">${html('en')}</span><span data-l="pl">${html('pl')}</span>`;
const when = (iso: string) =>
  perLang((lang) =>
    esc(new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))),
  );
const STATUS_TEXT: Record<TestRow['status'], [string, string]> = {
  passed: ['passed', 'zaliczony'],
  failed: ['failed', 'niezaliczony'],
  flaky: ['passed after a retry', 'zaliczony po ponowieniu'],
  skipped: ['skipped', 'pominięty'],
};

function head(): string {
  return `
    <header class="page__head">
      <p class="page__kicker rv">${ui('report.kicker')}</p>
      <h1 class="page__title rv"><span data-decode>${ui('report.title')}</span></h1>
      <p class="page__lead rv">${ui('report.lead')}</p>
    </header>`;
}

const STEPS: Array<[TextKey, TextKey, string]> = [
  ['pipe.push', 'pipe.pushD', '<circle cx="12" cy="12" r="3.5"/><path d="M3 12h5.5M15.5 12H21"/>'],
  ['pipe.ci', 'pipe.ciD', '<circle cx="12" cy="12" r="8.5"/><path d="m10 8.5 5 3.5-5 3.5z"/>'],
  ['pipe.build', 'pipe.buildD', '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>'],
  ['pipe.test', 'pipe.testD', '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'],
  [
    'pipe.deploy',
    'pipe.deployD',
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z"/>',
  ],
];

function pipeline(): string {
  const steps = STEPS.map(
    ([name, desc, icon], i) => `
      <li class="pipeline__step" style="--i:${i}">
        <span class="pipeline__icon" aria-hidden="true"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></span>
        <span class="pipeline__name">${ui(name)}</span>
        <span class="pipeline__desc">${ui(desc)}</span>
      </li>`,
  ).join('');
  return `
    <h2 class="subhead rv">${ui('report.pipeline')}</h2>
    <ol class="pipeline rv">${steps}</ol>`;
}

function renderPending(): string {
  return `
    <p class="report-status report-status--pending rv"><span class="report-status__dot" aria-hidden="true"></span>${ui('report.pending')}</p>
    ${pipeline()}`;
}

function renderReport(r: Report): string {
  const ok = r.totals.failed === 0;
  const status = !ok ? 'failed' : r.totals.flaky ? 'flaky' : 'ok';
  const projects = r.projects.map((p) => p.name);

  const tiles = [
    [`<span data-count="${passedCount(r)}">0</span>/${r.totals.total}`, ui('report.passed')],
    [esc(seconds(r.duration)), ui('report.duration')],
    [`<span data-count="${projects.length}">0</span>`, `${ui('report.devices')} · ${esc(projects.join(' + '))}`],
    [r.runNumber ? `#${esc(r.runNumber)}` : ui('report.local'), `${ui('report.run')} · ${when(r.generated)}`],
  ]
    .map(([value, label], i) => `<div class="stat rv" style="--d:${i * 90}ms"><span class="stat__value">${value}</span><span class="stat__label">${label}</span></div>`)
    .join('');

  const result = (row: TestRow | undefined, wide = false) => {
    if (!row) return '<td class="matrix__cell">—</td>';
    const [en, pl] = STATUS_TEXT[row.status];
    const span = wide && projects.length > 1 ? ` colspan="${projects.length}"` : '';
    const note = wide ? ` <span class="matrix__note">${ui('report.noDevice')}</span>` : '';
    return `<td class="matrix__cell is-${row.status}${wide ? ' matrix__cell--wide' : ''}"${span}><span class="matrix__dot" aria-hidden="true"></span>${esc(seconds(row.duration))}${note}<span class="sr-only">, ${tx({ en, pl })}</span></td>`;
  };
  // one row per test (and parameter), one column per device; tests without a browser span the columns
  const rowsOf = (tests: TestRow[]) => {
    const keys = [...new Set(tests.map(rowKey))];
    return keys
      .map((key, i) => {
        const same = tests.filter((x) => rowKey(x) === key);
        const cells = same.every((x) => !x.project)
          ? result(same[0], true)
          : projects.map((p) => result(same.find((x) => x.project === p))).join('');
        return `<tr style="--i:${i}"><th scope="row">${rowTitle(same[0])}</th>${cells}</tr>`;
      })
      .join('');
  };
  // one folded section per kind of test (interface, security …): its name and score, its table under a button
  const area = ([id, key]: (typeof AREAS)[number], tests: TestRow[]) => {
    const score = areaScore(r, id);
    const state = score.failed ? 'failed' : tests.some((x) => x.status === 'flaky') ? 'flaky' : 'passed';
    return `
      <div class="matrix-area" data-area="${id}">
        <h3 class="matrix-area__head">
          <button type="button" class="matrix-area__btn" aria-expanded="false" aria-controls="matrix-${id}" data-area-toggle>
            <span class="matrix-area__chev" aria-hidden="true"></span>
            <span class="matrix-area__name">${ui(key)}</span>
            <span class="matrix-area__score matrix__cell is-${state}"><span class="matrix__dot" aria-hidden="true"></span>${score.passed}/${score.total}<span class="sr-only"> ${ui('report.areaPassed')}</span></span>
          </button>
        </h3>
        <div class="matrix-area__body" id="matrix-${id}">
          <div class="matrix-area__inner">
            <table class="matrix">
              <caption class="sr-only">${ui(key)}</caption>
              <colgroup><col>${projects.map(() => '<col class="matrix__device">').join('')}</colgroup>
              <thead><tr><th scope="col">${ui('report.test')}</th>${projects.map((p) => `<th scope="col">${esc(p)}</th>`).join('')}</tr></thead>
              <tbody>${rowsOf(tests)}</tbody>
            </table>
          </div>
        </div>
      </div>`;
  };
  const matrix = `
    <div class="matrix-wrap">
      ${AREAS.map((entry) => [entry, r.tests.filter((x) => (x.area ?? 'ui') === entry[0])] as const)
        .filter(([, tests]) => tests.length)
        .map(([entry, tests]) => area(entry, tests))
        .join('')}
    </div>`;

  const meta = [
    r.commit ? `${ui('report.commit')} ${esc(r.commit)}` : '',
    `${ui('report.generated')} ${when(r.generated)}`,
    r.runner?.pytest ? `pytest ${esc(r.runner.pytest)}` : '',
    r.runner?.playwright ? `Playwright ${esc(r.runner.playwright)}` : '',
    r.runner?.python ? `Python ${esc(r.runner.python)}` : '',
  ].filter(Boolean);

  return `
    <p class="report-status report-status--${status} rv"><span class="report-status__dot" aria-hidden="true"></span>${ui(
      status === 'failed' ? 'report.failed' : status === 'flaky' ? 'report.flaky' : r.ci ? 'report.ok' : 'report.okLocal',
    )}</p>
    <div class="stats report-tiles">${tiles}</div>
    <div class="report-grid">
      <section class="report-panel rv" aria-labelledby="report-log">
        <h2 class="subhead" id="report-log">${ui('report.log')}</h2>
        <div class="terminal panel">
          <div class="terminal__bar">
            <span class="terminal__dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="terminal__title">pytest — ${r.ci ? 'ci' : 'local'}</span>
          </div>
          <pre class="terminal__body report-log" tabindex="0" role="group" aria-labelledby="report-log" data-replay>${logLines(r)}</pre>
        </div>
      </section>
      <section class="report-panel rv" aria-labelledby="report-matrix">
        <h2 class="subhead" id="report-matrix">${ui('report.matrix')}</h2>
        ${matrix}
      </section>
    </div>
    ${performancePanel(r)}
    ${pipeline()}
    <p class="report-meta rv">${meta.join(' · ')}</p>`;
}

/** The run as a console log; each line is revealed in turn (data-replay). */
function logLines(r: Report): string {
  const tag: Record<TestRow['status'], string> = { passed: '[PASS]', failed: '[FAIL]', flaky: '[FLAKY]', skipped: '[SKIP]' };
  const cls: Record<TestRow['status'], string> = { passed: 't-ok', failed: 't-err', flaky: 't-warn', skipped: 't-dim' };
  const lines = [
    `<span class="t-cmd">$ python -m pytest</span>`,
    `<span class="t-dim">${perLang((lang) => `${lang === 'pl' ? 'Zebrano testów' : 'collected'}: ${r.totals.total} · ${esc([...r.projects.map((p) => p.name), 'http'].join(' + '))}`)}</span>`,
    ...r.tests.map(
      (x) =>
        `<span class="${cls[x.status]}">${tag[x.status]}</span> <span class="t-dim">${esc(x.project || 'http')} ›</span> ${rowTitle(x)} <span class="t-dim">${esc(seconds(x.duration))}</span>`,
    ),
    `<span class="${r.totals.failed ? 't-err' : 't-ok'}">${perLang((lang) =>
      lang === 'pl'
        ? `${passedCount(r)} zaliczonych${r.totals.failed ? `, ${r.totals.failed} niezaliczonych` : ''} (${esc(seconds(r.duration))})`
        : `${passedCount(r)} passed${r.totals.failed ? `, ${r.totals.failed} failed` : ''} (${esc(seconds(r.duration))})`,
    )}</span>`,
  ];
  return lines.map((line) => `<span class="report-log__line">${line}</span>`).join('\n');
}

/** Reveals the log line by line once it scrolls into view. */
function replay(): void {
  const log = root?.querySelector<HTMLElement>('[data-replay]');
  if (!log) return;
  const lines = [...log.querySelectorAll<HTMLElement>('.report-log__line')];
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  log.classList.add('is-replaying');
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      // the whole log replays in about 4 s, however many tests there are
      const step = Math.min(85, 4000 / Math.max(lines.length, 1));
      lines.forEach((line, i) => window.setTimeout(() => line.classList.add('is-on'), 250 + i * step));
    },
    { threshold: 0.3 },
  );
  io.observe(log);
}

async function start(): Promise<void> {
  if (!root) return;
  root.innerHTML = `${head()}<div data-report-body></div>`;
  initShell('report');
  const body = root.querySelector<HTMLElement>('[data-report-body]');
  const report = await loadReport('results.json');
  if (!body) return;
  body.innerHTML = report ? renderReport(report) : renderPending();
  initReveal(body);
  replay();
  foldAreas(body);
}

/** The results by device start folded; each kind of test opens and folds with its button. */
function foldAreas(body: HTMLElement): void {
  body.querySelectorAll<HTMLButtonElement>('[data-area-toggle]').forEach((button) =>
    button.addEventListener('click', () => {
      const open = button.closest('.matrix-area')?.classList.toggle('is-open') ?? false;
      button.setAttribute('aria-expanded', String(open));
    }),
  );
}

const updateTitle = () => (document.title = `${t('report.title')} · Wojciech Sumara`);
onLangChange(updateTitle);
updateTitle();
void start();
