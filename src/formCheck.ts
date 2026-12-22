import type { TextKey } from './content/texts';

/** A field of the contact form, as far as checking it goes. */
export interface CheckedField {
  name: string;
  type: string;
  value: string;
}

/** What to say when a field is left empty. */
const MISSING: Record<string, TextKey> = { name: 'form.needName', email: 'form.needEmail', message: 'form.needMessage' };
/** Something, an @, something, a dot, something: enough to catch a typo; Formspree checks the rest. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * What is wrong with a field of the contact form, as the key of the message to show (in the page's language);
 * null when it is fine. Spaces only count as empty.
 */
export function fieldProblem(field: CheckedField): TextKey | null {
  const value = field.value.trim();
  if (!value) return MISSING[field.name] ?? 'form.fix';
  if (field.type === 'email' && !EMAIL_RE.test(value)) return 'form.badEmail';
  return null;
}
