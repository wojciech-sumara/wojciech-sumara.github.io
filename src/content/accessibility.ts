import type { LList, Text } from './types';

/** One part of the accessibility statement: a heading, then paragraphs and/or a list. */
export interface StatementSection {
  title: Text;
  paragraphs?: Text[];
  list?: LList;
  /** adds a "Contact me" button that leads to the contact form */
  contact?: boolean;
}

/**
 * The accessibility statement (accessibility/). Above the sections the page shows, by itself, the results of the
 * automated accessibility tests of the published version (report/results.json). Text in [brackets] is a placeholder:
 * fill it in after a manual review, and update `reviewed` whenever you review the statement.
 */
export const statement: { prepared: string; reviewed: string; lead: Text; sections: StatementSection[] } = {
  /** when the statement was written and last reviewed (YYYY-MM-DD) */
  prepared: '2026-12-19',
  reviewed: '2026-12-19',
  lead: {
    en: 'Accessibility testing is part of my work, so this site is checked the same way as the products I test. Here is what it meets, how it is checked and what is still missing.',
    pl: 'Testowanie dostępności to część mojej pracy, więc ta strona jest sprawdzana tak samo jak produkty, które testuję. Poniżej: co spełnia, jak jest sprawdzana i czego jeszcze brakuje.',
  },
  sections: [
    {
      title: { en: 'Standard', pl: 'Standard' },
      paragraphs: [
        {
          en: 'The site aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA.',
          pl: 'Strona ma spełniać wytyczne WCAG 2.2 (Web Content Accessibility Guidelines) na poziomie AA.',
        },
        {
          en: '[Compliance status after a manual review: compliant / partially compliant]',
          pl: '[Stan zgodności po ręcznym przeglądzie: zgodna / częściowo zgodna]',
        },
      ],
    },
    {
      title: { en: 'How it is checked', pl: 'Jak jest sprawdzana' },
      list: {
        en: [
          'Automatically, before every release: axe-core scans every page and the open certificate preview in a desktop and a mobile browser, with the WCAG 2.2 A and AA rules and best practices. A critical or serious issue stops the release.',
          'Other automated tests cover the keyboard too: for example, the certificate preview closes with Escape and gives the focus back to the button that opened it.',
          'Automated tools find only part of the problems, so I also check by hand: [keyboard only, a screen reader, zoom to 200% - what was checked and when].',
        ],
        pl: [
          'Automatycznie, przed każdą publikacją: axe-core skanuje każdą stronę i otwarty podgląd certyfikatu w przeglądarce na komputerze i na telefonie, regułami WCAG 2.2 A i AA oraz dobrymi praktykami. Krytyczny lub poważny problem wstrzymuje publikację.',
          'Inne testy automatyczne sprawdzają też obsługę klawiatury: na przykład podgląd certyfikatu zamyka się klawiszem Escape i oddaje fokus przyciskowi, który go otworzył.',
          'Narzędzia automatyczne wykrywają tylko część problemów, dlatego sprawdzam też ręcznie: [sama klawiatura, czytnik ekranu, powiększenie do 200% - co i kiedy sprawdzono].',
        ],
      },
    },
    {
      title: { en: 'What makes it easier to use', pl: 'Co ułatwia korzystanie' },
      list: {
        en: [
          'The whole site works with the keyboard alone. "Skip to content" is the first link, and the element in focus is highlighted.',
          'When your system asks for reduced motion, the animations stop.',
          'Decorative effects (the 3D core, the stars, the HUD readouts) are hidden from screen readers. Without WebGL, a still image takes the place of the core.',
          'Both language versions are marked with their language, so screen readers read them with the right pronunciation.',
          'Text contrast passes the automated checks of level AA, and images have text alternatives.',
        ],
        pl: [
          'Całą stronę obsłużysz samą klawiaturą. Pierwszy link to „Przejdź do treści”, a element z fokusem jest wyróżniony.',
          'Gdy system prosi o ograniczenie ruchu, animacje się zatrzymują.',
          'Efekty dekoracyjne (rdzeń 3D, gwiazdy, odczyty HUD) są ukryte przed czytnikami ekranu. Bez WebGL rdzeń zastępuje nieruchomy obraz.',
          'Obie wersje językowe mają oznaczony język, więc czytniki ekranu czytają je z właściwą wymową.',
          'Kontrast tekstu przechodzi automatyczne testy poziomu AA, a obrazy mają opisy alternatywne.',
        ],
      },
    },
    {
      title: { en: 'Known limitations', pl: 'Znane ograniczenia' },
      list: {
        en: [
          'Certificate scans are images. Their key details (name, issuer, year) are also written as text on each card.',
          '[What else the manual review finds]',
        ],
        pl: [
          'Skany certyfikatów to obrazy. Najważniejsze informacje z nich (nazwa, wystawca, rok) są też zapisane tekstem na każdej karcie.',
          '[Co jeszcze znajdzie ręczny przegląd]',
        ],
      },
    },
    {
      title: { en: 'Report a problem', pl: 'Zgłoś problem' },
      paragraphs: [
        {
          en: 'If something on this site does not work for you, tell me through the contact form. I will reply and fix it.',
          pl: 'Jeśli coś na tej stronie nie działa dla Ciebie, napisz do mnie przez formularz kontaktowy. Odpowiem i to naprawię.',
        },
      ],
      contact: true,
    },
  ],
};
