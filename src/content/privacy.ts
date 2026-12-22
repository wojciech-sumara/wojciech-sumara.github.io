import type { LList, Text } from './types';

/** One part of the privacy notice: a heading, then paragraphs, a list and links to other sites. */
export interface PrivacySection {
  title: Text;
  paragraphs?: Text[];
  list?: LList;
  /** paragraphs after the list */
  closing?: Text[];
  /** links to the privacy policies of the services named in the part (open in a new tab) */
  links?: Array<{ label: Text; href: string }>;
  /** adds a "Contact me" button that leads to the contact form */
  contact?: boolean;
}

/**
 * The privacy notice (privacy/): who receives what a visitor sends or leaves, and why (GDPR / RODO, art. 13).
 * Update `updated` whenever you change it, and whenever the site starts using a new service.
 */
export const privacy: { updated: string; lead: Text; sections: PrivacySection[] } = {
  /** when the notice was last changed (YYYY-MM-DD) */
  updated: '2026-12-22',
  lead: {
    en: 'This site collects as little as it can: no cookies, no analytics, no ads. Personal data reaches me only when you write to me through the contact form. Here is what happens to it.',
    pl: 'Ta strona zbiera tak mało, jak się da: bez plików cookie, bez statystyk odwiedzin, bez reklam. Dane osobowe trafiają do mnie tylko wtedy, gdy napiszesz do mnie przez formularz kontaktowy. Poniżej: co się z nimi dzieje.',
  },
  sections: [
    {
      title: { en: 'Who is responsible for your data', pl: 'Kto odpowiada za Twoje dane' },
      paragraphs: [
        {
          en: 'The controller of your personal data is Wojciech Sumara, the author of this site, as a private person. You can reach me through the contact form, on LinkedIn or at the e-mail address in the Contact section of the home page.',
          pl: 'Administratorem Twoich danych osobowych jest Wojciech Sumara, autor tej strony, jako osoba prywatna. Skontaktujesz się ze mną przez formularz kontaktowy, na LinkedIn albo pod adresem e-mail z sekcji Kontakt na stronie głównej.',
        },
      ],
      contact: true,
    },
    {
      title: { en: 'What this site does not do', pl: 'Czego ta strona nie robi' },
      list: {
        en: [
          'It sets no cookies.',
          'It has no analytics, no tracking and no ads.',
          'Fonts, scripts and images come from this site itself: your browser asks no other server for anything until you click a link to another site.',
          'Links to LinkedIn and GitHub open those sites, under their own privacy rules.',
        ],
        pl: [
          'Nie zapisuje plików cookie.',
          'Nie ma statystyk odwiedzin, śledzenia ani reklam.',
          'Czcionki, skrypty i obrazy pochodzą z tej strony: Twoja przeglądarka nie pyta o nic innych serwerów, dopóki nie klikniesz linku do innej strony.',
          'Linki do LinkedIn i GitHuba otwierają te serwisy, na ich własnych zasadach prywatności.',
        ],
      },
    },
    {
      title: { en: 'The contact form', pl: 'Formularz kontaktowy' },
      paragraphs: [
        {
          en: 'When you send the form, I receive your name, your e-mail address and your message. The form is delivered by Formspree, Inc. (USA), which passes it on to my e-mail inbox (Gmail, Google). To deliver it and to filter spam, Formspree also processes technical data such as your IP address.',
          pl: 'Gdy wyślesz formularz, otrzymuję Twoje imię, adres e-mail i wiadomość. Formularz dostarcza Formspree, Inc. (USA), który przekazuje go do mojej skrzynki e-mail (Gmail, Google). Żeby go dostarczyć i odfiltrować spam, Formspree przetwarza też dane techniczne, np. Twój adres IP.',
        },
        {
          en: 'Why, and on what legal basis: to reply to you and to stay in touch about your matter, which is my legitimate interest (Art. 6(1)(f) GDPR). When you write about a job or cooperation, also to take the steps you ask for before a possible contract (Art. 6(1)(b) GDPR).',
          pl: 'Po co i na jakiej podstawie: żeby Ci odpowiedzieć i pozostać w kontakcie w Twojej sprawie, co jest moim prawnie uzasadnionym interesem (art. 6 ust. 1 lit. f RODO). Gdy piszesz o pracy lub współpracy, także żeby podjąć działania, o które prosisz, przed ewentualnym zawarciem umowy (art. 6 ust. 1 lit. b RODO).',
        },
        {
          en: 'Giving your data is voluntary, but without an e-mail address I cannot reply.',
          pl: 'Podanie danych jest dobrowolne, ale bez adresu e-mail nie mogę odpowiedzieć.',
        },
        {
          en: 'How long I keep it: until your matter is closed, and then no longer than 12 months, unless we are still in touch about it.',
          pl: 'Jak długo je przechowuję: do zakończenia Twojej sprawy, a potem nie dłużej niż 12 miesięcy, chyba że nadal jesteśmy w kontakcie w tej sprawie.',
        },
      ],
    },
    {
      title: { en: 'Hosting', pl: 'Hosting' },
      paragraphs: [
        {
          en: 'The site is hosted on GitHub Pages (GitHub, Inc., USA). When you open it, GitHub’s servers receive your IP address and technical details of the request (such as your browser and the time) and may log them to keep the service secure. I have no access to those logs.',
          pl: 'Strona działa na GitHub Pages (GitHub, Inc., USA). Gdy ją otwierasz, serwery GitHuba otrzymują Twój adres IP i dane techniczne zapytania (np. przeglądarkę i czas) i mogą je zapisywać w celu zapewnienia bezpieczeństwa usługi. Nie mam dostępu do tych zapisów.',
        },
      ],
    },
    {
      title: { en: 'What stays in your browser', pl: 'Co zostaje w Twojej przeglądarce' },
      paragraphs: [
        {
          en: 'Two small notes, which never leave your device and are not cookies:',
          pl: 'Dwie małe notatki, które nie opuszczają Twojego urządzenia i nie są plikami cookie:',
        },
      ],
      list: {
        en: [
          '“portfolio.lang” (local storage): the language you chose, so the site opens in it next time.',
          '“core-boot-seen” (session storage): the opening animation has already played in this tab; it disappears when you close the tab.',
        ],
        pl: [
          '„portfolio.lang” (local storage): wybrany język, żeby strona otworzyła się w nim następnym razem.',
          '„core-boot-seen” (session storage): animacja powitalna została już odtworzona w tej karcie; znika po zamknięciu karty.',
        ],
      },
    },
    {
      title: { en: 'Who else receives the data', pl: 'Kto jeszcze otrzymuje dane' },
      paragraphs: [
        {
          en: 'Formspree (delivery of the form), Google (my Gmail inbox) and GitHub (hosting of the site). They are based in the USA, so your data may be transferred outside the European Economic Area. They protect such transfers with the safeguards described in their privacy policies, such as the EU–US Data Privacy Framework or standard contractual clauses.',
          pl: 'Formspree (dostarczenie formularza), Google (moja skrzynka Gmail) i GitHub (hosting strony). Te firmy mają siedzibę w USA, więc Twoje dane mogą być przekazywane poza Europejski Obszar Gospodarczy. Zabezpieczają to środkami opisanymi w swoich politykach prywatności, np. ramami ochrony danych UE–USA (EU–US Data Privacy Framework) lub standardowymi klauzulami umownymi.',
        },
      ],
      links: [
        { label: { en: 'Formspree privacy policy', pl: 'Polityka prywatności Formspree' }, href: 'https://formspree.io/legal/privacy-policy' },
        { label: { en: 'Google privacy policy', pl: 'Polityka prywatności Google' }, href: 'https://policies.google.com/privacy' },
        {
          label: { en: 'GitHub privacy statement', pl: 'Oświadczenie GitHuba o prywatności' },
          href: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
        },
      ],
    },
    {
      title: { en: 'Your rights', pl: 'Twoje prawa' },
      paragraphs: [{ en: 'You have the right:', pl: 'Masz prawo:' }],
      list: {
        en: [
          'to access your data and get a copy of it,',
          'to have it corrected,',
          'to have it erased,',
          'to restrict its processing,',
          'to object to processing based on my legitimate interest,',
          'to receive it in a portable form, where the law provides for it,',
          'to lodge a complaint with the President of the Personal Data Protection Office (Prezes UODO, ul. Stawki 2, 00-193 Warszawa, Poland).',
        ],
        pl: [
          'dostępu do swoich danych i otrzymania ich kopii,',
          'ich sprostowania,',
          'ich usunięcia,',
          'ograniczenia ich przetwarzania,',
          'sprzeciwu wobec przetwarzania opartego na moim prawnie uzasadnionym interesie,',
          'przeniesienia danych, gdy przewiduje to prawo,',
          'wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).',
        ],
      },
      closing: [
        {
          en: 'No decisions about you are made automatically, and your data is not used for profiling. To use any of your rights, write to me.',
          pl: 'Nie podejmuję wobec Ciebie decyzji w sposób zautomatyzowany i nie profiluję Twoich danych. Żeby skorzystać z któregokolwiek prawa, napisz do mnie.',
        },
      ],
      links: [{ label: { en: 'Personal Data Protection Office (UODO)', pl: 'Urząd Ochrony Danych Osobowych (UODO)' }, href: 'https://uodo.gov.pl' }],
      contact: true,
    },
  ],
};
