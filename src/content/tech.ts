import type { LList, Text } from './types';

/**
 * "Under the hood" (tech/): how this site is built, tested and published. The numbers of tests come from the latest
 * run (report/results.json, report/unit.json) while the page runs; everything else is written here, in both languages.
 * Keep it true when the site changes: the devices are checked against e2e/config/site.yaml by a test.
 */

/** One stage of the publishing pipeline (.github/workflows/deploy.yml), drawn as a diagram. */
export interface PipelineStage {
  name: Text;
  detail: Text;
  /** key of the stage's icon (src/render/tech.ts) */
  icon: 'trigger' | 'checks' | 'unit' | 'build' | 'e2e' | 'speed' | 'deploy';
}

/** A tile: a title, a line of text and an optional short tag (a version, a licence, a price). */
export interface TechCard {
  title: Text;
  text: Text;
  tag?: Text;
}

/** A device the system tests emulate (Playwright device descriptors, e2e/config/site.yaml). */
export interface TestedDevice {
  /** the Playwright descriptor's name */
  name: string;
  kind: 'desktop' | 'phone';
  engine: 'Chromium' | 'WebKit' | 'Firefox';
  /** CSS pixels the page gets */
  viewport: string;
  touch: boolean;
}

/** A part of the page: a heading, a lead, then a list, tiles and links. */
export interface TechSection {
  /** the anchor (tech/#security) */
  id: string;
  title: Text;
  lead: Text;
  list?: LList;
  cards?: TechCard[];
  links?: Array<{ label: Text; href: string; external?: boolean }>;
}

const REPO = 'https://github.com/wojciech-sumara/wojciech-sumara.github.io';

export const tech = {
  lead: {
    en: 'How this site is built, tested and published: the technology, the 3D core, the tests and the security behind every version that goes live. The numbers of tests come from the run that published this version.',
    pl: 'Jak ta strona jest zbudowana, testowana i publikowana: technologia, rdzeń 3D, testy i zabezpieczenia stojące za każdą wersją, która trafia do sieci. Liczby testów pochodzą z przebiegu, który opublikował tę wersję.',
  } as Text,

  /** the strip under the lead: the live numbers, then the fixed ones */
  stats: {
    e2e: { en: 'system tests', pl: 'testy systemowe' } as Text,
    unit: { en: 'unit tests', pl: 'testy jednostkowe' } as Text,
    engines: { value: 3, label: { en: 'browser engines', pl: 'silniki przeglądarek' } as Text },
    devices: { value: 4, label: { en: 'emulated devices', pl: 'emulowane urządzenia' } as Text },
    cost: { value: 0, label: { en: 'monthly cost', pl: 'zł miesięcznie' } as Text },
  },

  contents: { en: 'On this page', pl: 'Na tej stronie' } as Text,

  pipeline: {
    id: 'pipeline',
    title: { en: 'From a push to the live site', pl: 'Od wypchnięcia kodu do publikacji' } as Text,
    lead: {
      en: 'Every change goes through the same line in GitHub Actions. A step that fails stops it: nothing broken goes live. Pull requests (Dependabot’s too) run all of it except the last step, and the whole line also runs on the 1st of every month, against the newest browsers.',
      pl: 'Każda zmiana przechodzi tę samą linię w GitHub Actions. Krok, który się nie powiedzie, zatrzymuje ją: nic zepsutego nie trafia do sieci. Pull requesty (także Dependabota) przechodzą wszystko oprócz ostatniego kroku, a cała linia rusza też 1. dnia każdego miesiąca, na najnowszych przeglądarkach.',
    } as Text,
    stages: [
      { icon: 'trigger', name: { en: 'Trigger', pl: 'Start' }, detail: { en: 'push · pull request · 1st of the month', pl: 'push · pull request · 1. dzień miesiąca' } },
      { icon: 'checks', name: { en: 'Code checks', pl: 'Sprawdzenie kodu' }, detail: { en: 'ruff · pyright · personal data scan', pl: 'ruff · pyright · skan danych osobowych' } },
      { icon: 'unit', name: { en: 'Unit tests', pl: 'Testy jednostkowe' }, detail: 'Vitest · npm audit' },
      { icon: 'build', name: { en: 'Build', pl: 'Budowanie' }, detail: { en: 'Vite · TypeScript · pages with their text', pl: 'Vite · TypeScript · strony z treścią' } },
      { icon: 'e2e', name: { en: 'System tests', pl: 'Testy systemowe' }, detail: 'pytest · Playwright · Chromium · WebKit · Firefox' },
      { icon: 'speed', name: { en: 'Performance', pl: 'Wydajność' }, detail: { en: 'LCP · CLS · page weight, one test at a time', pl: 'LCP · CLS · waga stron, test po teście' } },
      { icon: 'deploy', name: { en: 'Deploy', pl: 'Publikacja' }, detail: { en: 'GitHub Pages, with the report of this run', pl: 'GitHub Pages, z raportem tego przebiegu' } },
    ] as PipelineStage[],
  },

  stack: {
    id: 'stack',
    title: { en: 'Built with', pl: 'Technologie' },
    lead: {
      en: 'A static site: no server and no database, so there is little to attack and nothing to pay for.',
      pl: 'Strona statyczna: bez serwera i bez bazy danych, więc niewiele da się zaatakować i nie ma za co płacić.',
    },
    cards: [
      {
        title: 'TypeScript + Vite',
        text: {
          en: 'Several pages from one set of sources; their text is written into the HTML while building.',
          pl: 'Kilka stron z jednego zestawu źródeł; ich treść trafia do HTML już przy budowaniu.',
        },
        tag: 'Vite 8',
      },
      {
        title: 'Three.js + GLSL',
        text: { en: 'The 3D core: a real-time scene with shaders written by hand.', pl: 'Rdzeń 3D: scena w czasie rzeczywistym z ręcznie pisanymi shaderami.' },
        tag: 'WebGL',
      },
      {
        title: 'CSS',
        text: { en: 'Every other animation, without a CSS framework.', pl: 'Wszystkie pozostałe animacje, bez frameworka CSS.' },
      },
      {
        title: 'Markdown',
        text: { en: 'The notes of the learning log, in English and Polish (marked).', pl: 'Notatki dziennika nauki, po angielsku i po polsku (marked).' },
      },
      {
        title: 'Python · pytest · Playwright',
        text: { en: 'The system tests, in the style of a real test framework.', pl: 'Testy systemowe, w stylu prawdziwego frameworka testowego.' },
        tag: 'Python 3.13',
      },
      {
        title: 'Vitest',
        text: { en: 'Unit tests of the site’s logic, next to the code they test.', pl: 'Testy jednostkowe logiki strony, obok kodu, który testują.' },
      },
      {
        title: 'GitHub Actions + Pages',
        text: { en: 'Tests and publishing on every push, hosting with HTTPS.', pl: 'Testy i publikacja przy każdym wypchnięciu, hosting z HTTPS.' },
      },
      {
        title: 'Formspree',
        text: { en: 'Delivers the contact form to my inbox, without a server of my own.', pl: 'Dostarcza formularz kontaktowy do mojej skrzynki, bez własnego serwera.' },
        tag: { en: 'free plan', pl: 'darmowy plan' },
      },
    ],
  } as TechSection,

  core: {
    id: 'core',
    title: { en: 'The 3D core', pl: 'Rdzeń 3D' },
    lead: {
      en: 'The holographic core on the home page is a Three.js scene, drawn in real time by the graphics card.',
      pl: 'Holograficzny rdzeń na stronie głównej to scena Three.js, rysowana na żywo przez kartę graficzną.',
    },
    list: {
      en: [
        'Hand-written GLSL shaders for the rings, the orbits, the particles and the glass eye, with a bloom glow.',
        'A boot sequence once per tab, then a dim standby tower; “Activate core” drops the rings into place and opens the eye.',
        'One line in the page’s language, spoken by free text-to-speech voices (Piper, CC0; Chatterbox, MIT); the light follows the voice.',
        'It beats once every five seconds and only turns its eye toward the cursor.',
        'Smooth on ordinary laptops: no multisampling, a lower resolution when frames come late, no drawing while it is off screen (a test measures it).',
        'Without WebGL, a still picture of the core takes its place.',
      ],
      pl: [
        'Ręcznie pisane shadery GLSL dla pierścieni, orbit, cząsteczek i szklanego oka, z poświatą (bloom).',
        'Sekwencja startowa raz na kartę, potem przygaszona wieża w czuwaniu; „Aktywuj rdzeń” składa pierścienie i otwiera oko.',
        'Jedno zdanie w języku strony, mówione darmowymi głosami syntezy mowy (Piper, CC0; Chatterbox, MIT); światło podąża za głosem.',
        'Bije raz na pięć sekund i tylko obraca oko w stronę kursora.',
        'Płynny na zwykłych laptopach: bez multisamplingu, niższa rozdzielczość, gdy klatki się spóźniają, i żadnego rysowania poza ekranem (test to mierzy).',
        'Bez WebGL jego miejsce zajmuje nieruchomy obraz rdzenia.',
      ],
    },
    links: [
      { label: { en: 'See the core', pl: 'Zobacz rdzeń' }, href: '../' },
      { label: { en: 'Where the voice comes from', pl: 'Skąd jest głos' }, href: `${REPO}/blob/main/docs/voice.md`, external: true },
    ],
  } as TechSection,

  tests: {
    id: 'tests',
    title: { en: 'Tests', pl: 'Testy' } as Text,
    lead: {
      en: 'This site tests itself before every release. The system tests check the built site as a whole, from the outside: what works (the interface, HTTP) and how well (security, accessibility, performance), in real browsers (Python, pytest + Playwright); the unit tests check the logic without one (Vitest). The numbers are those of the run that published this version.',
      pl: 'Ta strona testuje samą siebie przed każdą publikacją. Testy systemowe sprawdzają zbudowaną stronę jako całość, z zewnątrz: co działa (interfejs, HTTP) i jak dobrze (bezpieczeństwo, dostępność, wydajność), w prawdziwych przeglądarkach (Python, pytest + Playwright), a testy jednostkowe sprawdzają logikę bez przeglądarki (Vitest). Liczby pochodzą z przebiegu, który opublikował tę wersję.',
    } as Text,
    areas: {
      ui: {
        name: { en: 'Interface', pl: 'Interfejs' },
        text: {
          en: 'What a visitor sees and uses: the core and its menu, the sections, the terminal, the contact form, the language switch, the subpages, the site without JavaScript.',
          pl: 'To, co gość widzi i czego używa: rdzeń i jego menu, sekcje, terminal, formularz, przełącznik języka, podstrony, strona bez JavaScriptu.',
        },
      },
      security: {
        name: { en: 'Security', pl: 'Bezpieczeństwo' },
        text: {
          en: 'XSS payloads in the terminal, the address and the notes; the Content Security Policy refusing injected code; the guard against framing; nothing loaded from other servers.',
          pl: 'Ładunki XSS w terminalu, adresie i notatkach; Content Security Policy odrzucająca wstrzyknięty kod; osłona przed ramką; nic ładowanego z innych serwerów.',
        },
      },
      accessibility: {
        name: { en: 'Accessibility', pl: 'Dostępność' },
        text: {
          en: 'axe-core scans of every page and of open dialogs and panels: WCAG 2.2 A and AA, no critical or serious issue.',
          pl: 'Skany axe-core każdej strony oraz otwartych okien i paneli: WCAG 2.2 A i AA, bez krytycznych i poważnych problemów.',
        },
      },
      performance: {
        name: { en: 'Performance', pl: 'Wydajność' },
        text: {
          en: 'Core Web Vitals (LCP, CLS), what each page loads against its budget, the core resting off screen. Run alone, one test at a time.',
          pl: 'Core Web Vitals (LCP, CLS), to, co ładuje każda strona, wobec jej budżetu, i rdzeń odpoczywający poza ekranem. Osobno, test po teście.',
        },
      },
      api: {
        name: { en: 'HTTP and SEO', pl: 'HTTP i SEO' },
        text: {
          en: 'Without a browser: status codes, link preview, search engine tags, robots.txt, the sitemap, the icons, the voice files.',
          pl: 'Bez przeglądarki: kody odpowiedzi, podgląd linku, znaczniki dla wyszukiwarek, robots.txt, mapa strony, ikony, pliki głosu.',
        },
      },
    } as Record<'ui' | 'security' | 'accessibility' | 'performance' | 'api', { name: Text; text: Text }>,
    unit: {
      name: { en: 'Unit tests', pl: 'Testy jednostkowe' },
      text: {
        en: 'The logic without a browser: the terminal’s commands, the form’s checks, the Markdown of the notes, the language switch, the place of the core, the HTML written while building.',
        pl: 'Logika bez przeglądarki: polecenia terminala, sprawdzanie formularza, Markdown notatek, przełącznik języka, miejsce rdzenia, HTML zapisywany przy budowaniu.',
      },
    } as { name: Text; text: Text },
    passed: { en: 'passed', pl: 'zaliczonych' } as Text,
    gauge: { en: 'system tests passed', pl: 'zaliczone testy systemowe' } as Text,
    run: { en: 'Run of', pl: 'Przebieg z' } as Text,
    files: { en: 'files', pl: 'plików' } as Text,
    unitPending: { en: 'The number appears after the next build.', pl: 'Liczba pojawi się po następnym budowaniu.' } as Text,
    pending: {
      en: 'No test run yet: the numbers appear after the first deployment.',
      pl: 'Nie było jeszcze przebiegu testów: liczby pojawią się po pierwszej publikacji.',
    } as Text,
    links: [
      { label: { en: 'Open the test report', pl: 'Otwórz raport testów' }, href: '../report/' },
      { label: { en: 'The tests on GitHub', pl: 'Testy na GitHubie' }, href: `${REPO}/tree/main/e2e`, external: true },
    ],
  },

  devices: {
    id: 'devices',
    title: { en: 'Browsers and devices', pl: 'Przeglądarki i urządzenia' } as Text,
    lead: {
      en: 'Every browser test runs on a desktop and a phone in Chromium; the most important ones also in WebKit (the engine of Safari) on an iPhone and in Firefox. The devices are emulated by Playwright: screen size, pixel density, touch and the browser engine, not real phones.',
      pl: 'Każdy test w przeglądarce działa na komputerze i telefonie w Chromium; najważniejsze także w WebKit (silniku Safari) na iPhonie i w Firefoksie. Urządzenia emuluje Playwright: rozmiar ekranu, gęstość pikseli, dotyk i silnik przeglądarki, nie prawdziwe telefony.',
    } as Text,
    list: [
      { name: 'Desktop Chrome', kind: 'desktop', engine: 'Chromium', viewport: '1280×720', touch: false },
      { name: 'Pixel 7', kind: 'phone', engine: 'Chromium', viewport: '412×839', touch: true },
      { name: 'iPhone 15', kind: 'phone', engine: 'WebKit', viewport: '393×659', touch: true },
      { name: 'Desktop Firefox', kind: 'desktop', engine: 'Firefox', viewport: '1280×720', touch: false },
    ] as TestedDevice[],
    touch: { en: 'touch', pl: 'dotyk' } as Text,
  },

  form: {
    id: 'form',
    title: { en: 'Contact form', pl: 'Formularz kontaktowy' },
    lead: {
      en: 'No server of my own: the form sends through Formspree, whose free plan takes up to 50 messages a month.',
      pl: 'Bez własnego serwera: formularz wysyła przez Formspree, którego darmowy plan przyjmuje do 50 wiadomości miesięcznie.',
    },
    list: {
      en: [
        'The page checks the fields itself, in its own language; a field of spaces counts as empty.',
        'A hidden field that people never see catches simple bots.',
        'One message per page load: after sending, the form locks until the page is reloaded.',
        'Without JavaScript the browser sends the form to Formspree by itself.',
        'The e-mail address is put together only while the page runs, never written whole in the code, out of reach of address-harvesting bots.',
        'The tests never send a real message: they answer the form with a made-up reply.',
      ],
      pl: [
        'Strona sama sprawdza pola, w swoim języku; pole z samych spacji liczy się jako puste.',
        'Ukryte pole, którego ludzie nie widzą, łapie proste boty.',
        'Jedna wiadomość na wejście: po wysłaniu formularz jest zablokowany do przeładowania strony.',
        'Bez JavaScriptu przeglądarka sama wysyła formularz do Formspree.',
        'Adres e-mail składa się dopiero w działającej stronie i nigdzie w kodzie nie jest zapisany w całości, więc boty zbierające adresy go nie znajdą.',
        'Testy nigdy nie wysyłają prawdziwej wiadomości: odpowiadają formularzowi zmyśloną odpowiedzią.',
      ],
    },
    links: [{ label: { en: 'Write to me', pl: 'Napisz do mnie' }, href: '../#contact' }],
  } as TechSection,

  /** the way of a message, drawn next to the form's list */
  formFlow: {
    steps: [{ en: 'Form', pl: 'Formularz' }, 'Formspree', { en: 'Inbox', pl: 'Skrzynka' }] as Text[],
    quota: { en: 'messages a month on the free plan', pl: 'wiadomości miesięcznie w darmowym planie' } as Text,
    limit: 50,
  },

  security: {
    id: 'security',
    title: { en: 'Security', pl: 'Bezpieczeństwo' },
    lead: {
      en: 'Layers that each stop something on their own, and tests that try to get past them before every release.',
      pl: 'Warstwy, z których każda sama coś zatrzymuje, i testy, które przed każdą publikacją próbują je obejść.',
    },
    cards: [
      {
        title: 'Content Security Policy',
        text: {
          en: 'Only the site’s own scripts: no inline code, no eval, no plugins or frames. A test injects code to see it refused.',
          pl: 'Tylko własne skrypty strony: bez kodu inline, bez eval, bez wtyczek i ramek. Test wstrzykuje kod, żeby zobaczyć, że jest odrzucany.',
        },
      },
      {
        title: { en: 'Text stays text', pl: 'Tekst zostaje tekstem' },
        text: {
          en: 'What a visitor types in the terminal or puts in the address is shown as text, never run; the notes cannot hold active HTML. Tested with XSS payloads.',
          pl: 'To, co gość wpisze w terminalu albo w adresie, jest pokazywane jako tekst, nigdy uruchamiane; notatki nie mogą zawierać aktywnego HTML. Testowane ładunkami XSS.',
        },
      },
      {
        title: { en: 'No framing', pl: 'Bez ramek' },
        text: {
          en: 'Inside another site’s frame the page hides itself before its first paint and offers a link to its own tab (against clickjacking). GitHub Pages cannot send the header for it, so a small script does it.',
          pl: 'W ramce innej strony strona ukrywa się przed pierwszym narysowaniem i daje link do osobnej karty (przeciw clickjackingowi). GitHub Pages nie wyśle do tego nagłówka, więc robi to mały skrypt.',
        },
      },
      {
        title: 'Referrer policy',
        text: {
          en: '<meta name="referrer">: a link to another site tells it only the address of this site, never the page or its parameters.',
          pl: '<meta name="referrer">: link do innej strony przekazuje jej tylko adres tej witryny, nigdy podstronę ani jej parametry.',
        },
      },
      {
        title: { en: 'Nothing from other servers', pl: 'Nic z innych serwerów' },
        text: {
          en: 'Fonts, scripts and images come from the site itself; links to new tabs carry rel="noopener noreferrer".',
          pl: 'Czcionki, skrypty i obrazy pochodzą z samej strony; linki do nowych kart mają rel="noopener noreferrer".',
        },
      },
      {
        title: { en: 'Dependencies kept up to date', pl: 'Aktualne zależności' },
        text: {
          en: 'Dependabot proposes new versions every month (npm, pip, GitHub Actions); npm audit and pip-audit report known vulnerabilities in every run.',
          pl: 'Dependabot co miesiąc proponuje nowe wersje (npm, pip, GitHub Actions); npm audit i pip-audit w każdym przebiegu zgłaszają znane podatności.',
        },
      },
      {
        title: 'security.txt',
        text: {
          en: 'Says how to report a vulnerability (RFC 9116); renewed with every build, so it never expires.',
          pl: 'Mówi, jak zgłosić podatność (RFC 9116); odnawiany przy każdym budowaniu, więc nigdy nie wygasa.',
        },
      },
      {
        title: { en: 'No personal data in the code', pl: 'Bez danych osobowych w kodzie' },
        text: {
          en: 'Every run scans the repository for e-mail addresses and hidden characters before anything else.',
          pl: 'Każdy przebieg najpierw skanuje repozytorium w poszukiwaniu adresów e-mail i ukrytych znaków.',
        },
      },
    ],
    links: [{ label: { en: 'What GitHub Pages cannot do', pl: 'Czego GitHub Pages nie potrafi' }, href: `${REPO}#security`, external: true }],
  } as TechSection,

  privacy: {
    id: 'privacy',
    title: { en: 'Privacy (GDPR)', pl: 'Prywatność (RODO)' },
    lead: {
      en: 'The site collects as little as it can, and the privacy notice says what happens to the rest.',
      pl: 'Strona zbiera tak mało, jak się da, a informacja o prywatności mówi, co dzieje się z resztą.',
    },
    list: {
      en: [
        'No cookies, no analytics, no tracking and no ads.',
        'Two small notes stay in the browser: the chosen language and whether the opening animation has played in this tab.',
        'A message from the form reaches me through Formspree and Gmail, and is kept no longer than 12 months after its matter is closed.',
      ],
      pl: [
        'Bez plików cookie, statystyk, śledzenia i reklam.',
        'W przeglądarce zostają dwie małe notatki: wybrany język i to, czy animacja powitalna została już odtworzona w tej karcie.',
        'Wiadomość z formularza trafia do mnie przez Formspree i Gmaila i jest przechowywana najwyżej 12 miesięcy po zakończeniu sprawy.',
      ],
    },
    links: [{ label: { en: 'Privacy notice', pl: 'Informacja o prywatności' }, href: '../privacy/' }],
  } as TechSection,

  seo: {
    id: 'seo',
    title: { en: 'Search engines (SEO)', pl: 'Wyszukiwarki (SEO)' },
    lead: {
      en: 'Everything a search engine or a link preview reads is in the HTML of each page, and tests check it.',
      pl: 'Wszystko, co czyta wyszukiwarka albo podgląd linku, jest w HTML każdej strony, a testy to sprawdzają.',
    },
    list: {
      en: [
        'A title, a description and a canonical address on every page.',
        'The English and Polish versions linked to each other (hreflang); ?lang=pl opens the Polish one.',
        'Link preview tags with a 1200×630 image (LinkedIn, Messenger, Slack).',
        'sitemap.xml and robots.txt, written while building.',
        'schema.org data about me (Person) on the home page.',
        'The text of the pages is in their HTML, not only in scripts.',
      ],
      pl: [
        'Tytuł, opis i adres kanoniczny na każdej stronie.',
        'Wersje angielska i polska połączone ze sobą (hreflang); ?lang=pl otwiera polską.',
        'Znaczniki podglądu linku z obrazkiem 1200×630 (LinkedIn, Messenger, Slack).',
        'sitemap.xml i robots.txt, zapisywane przy budowaniu.',
        'Dane schema.org o mnie (Person) na stronie głównej.',
        'Treść stron jest w ich HTML, nie tylko w skryptach.',
      ],
    },
  } as TechSection,

  extras: {
    id: 'extras',
    title: { en: 'The small things', pl: 'Drobiazgi' },
    lead: {
      en: 'Details that are easy to skip, and that a tester notices.',
      pl: 'Szczegóły, które łatwo pominąć, a które tester zauważa.',
    },
    cards: [
      {
        title: { en: 'Works without JavaScript', pl: 'Działa bez JavaScriptu' },
        text: {
          en: 'The home page, the accessibility statement and the privacy notice can be read, and the form is sent by the browser; pages that need scripts say so.',
          pl: 'Stronę główną, deklarację dostępności i informację o prywatności da się przeczytać, a formularz wysyła sama przeglądarka; strony, które potrzebują skryptów, mówią o tym.',
        },
      },
      {
        title: { en: 'Icons', pl: 'Ikony' },
        text: {
          en: 'An SVG and an ICO for browser tabs, an icon for the iPhone home screen and a web manifest with Android icons, drawn for this site.',
          pl: 'SVG i ICO dla kart przeglądarki, ikona na ekran iPhone’a i manifest z ikonami dla Androida, narysowane dla tej strony.',
        },
      },
      {
        title: { en: 'Accessible', pl: 'Dostępna' },
        text: {
          en: 'Keyboard, screen readers, reduced motion, WCAG 2.2 AA; the accessibility statement shows the latest scans.',
          pl: 'Klawiatura, czytniki ekranu, ograniczony ruch, WCAG 2.2 AA; deklaracja dostępności pokazuje najnowsze skany.',
        },
      },
      {
        title: { en: 'Two languages', pl: 'Dwa języki' },
        text: {
          en: 'Every text in English and Polish, switched at once without reloading, the choice remembered.',
          pl: 'Każdy tekst po angielsku i po polsku, przełączany od razu bez przeładowania, a wybór zapamiętany.',
        },
      },
    ],
    links: [{ label: { en: 'Accessibility statement', pl: 'Deklaracja dostępności' }, href: '../accessibility/' }],
  } as TechSection,

  lost: {
    id: 'lost',
    title: { en: 'The 404 page', pl: 'Strona 404' } as Text,
    lead: {
      en: 'GitHub Pages shows the “Signal lost” page at any address that does not exist. It writes the address back as text (an XSS test checks it), suggests a page when the address names one, and sweeps the sky with a radar.',
      pl: 'GitHub Pages pokazuje stronę „Utracono sygnał” pod każdym adresem, który nie istnieje. Wypisuje ten adres jako tekst (sprawdza to test XSS), podpowiada stronę, gdy adres zawiera jej nazwę, i przeczesuje niebo radarem.',
    } as Text,
    link: { en: 'Open a missing address', pl: 'Otwórz nieistniejący adres' } as Text,
    /** a missing address, the same one the terminal's "traceroute" leads to */
    href: '../deep-space/sector-404',
  },
};
