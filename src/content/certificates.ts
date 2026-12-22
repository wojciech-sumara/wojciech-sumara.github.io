import type { LList, Text } from './types';

export interface Certificate {
  name: Text;
  issuer: string;
  /** Shown in the badge on the right, e.g. '2025' or { en: '2025 — in progress', pl: '2025 — w trakcie' }. */
  date: Text;
  kind: 'certificate' | 'course';
  /** What it covered or what you can do thanks to it. Optional: delete it to show no list. */
  points?: LList;
  /** Topics or tools. Optional. */
  tags?: string[];
  /** Link to verify the credential; empty = hidden. */
  url?: string;
  /**
   * Scan of the certificate for the preview window ("Show certificate"): a JPG, PNG, WebP or SVG file in
   * public/certificates/, e.g. 'certificates/istqb.jpg' (a PDF: save its page as an image first).
   * Cover personal data you do not want to show. Empty = no "Show certificate" button.
   */
  image?: string;
}

/**
 * Courses and certificates, newest first. Shown on a timeline exactly like Experience.
 * Text in [brackets] is a placeholder.
 */
export const certificates: Certificate[] = [
  {
    name: '[Certificate name]',
    issuer: '[Issuer]',
    date: '[2025]',
    kind: 'certificate',
    points: {
      en: ['[What it confirms, e.g. knowledge of …]', '[What you can do thanks to it]'],
      pl: ['[Co potwierdza, np. znajomość …]', '[Co potrafisz dzięki niemu]'],
    },
    tags: ['[topic]', '[topic]'],
    url: '',
    image: 'certificates/certificate-placeholder.svg',
  },
  {
    name: '[Course name]',
    issuer: 'Sekurak',
    date: '[2025]',
    kind: 'course',
    points: {
      en: ['[Key topics, e.g. …]', '[What you practised]'],
      pl: ['[Najważniejsze tematy, np. …]', '[Co zostało przećwiczone]'],
    },
    tags: ['[topic]', '[tool]'],
    url: '',
    image: 'certificates/certificate-placeholder.svg',
  },
  {
    name: '[Course name]',
    issuer: '[Platform]',
    date: '[2024]',
    kind: 'course',
    points: {
      en: ['[Key topics]'],
      pl: ['[Najważniejsze tematy]'],
    },
    tags: ['[topic]'],
    url: '',
    image: 'certificates/certificate-placeholder.svg',
  },
  {
    name: '[Certificate name]',
    issuer: '[Issuer]',
    date: '[2024]',
    kind: 'certificate',
    points: {
      en: ['[What it confirms]'],
      pl: ['[Co potwierdza]'],
    },
    tags: ['[topic]'],
    url: '',
    image: 'certificates/certificate-placeholder.svg',
  },
];
