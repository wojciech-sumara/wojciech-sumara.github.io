import { describe, expect, it } from 'vitest';
import { fieldProblem } from './formCheck';

const name = (value: string) => ({ name: 'name', type: 'text', value });
const email = (value: string) => ({ name: 'email', type: 'email', value });
const message = (value: string) => ({ name: 'message', type: 'textarea', value });

describe('fieldProblem', () => {
  it('asks for each field that is left empty, with its own message', () => {
    expect(fieldProblem(name(''))).toBe('form.needName');
    expect(fieldProblem(email(''))).toBe('form.needEmail');
    expect(fieldProblem(message(''))).toBe('form.needMessage');
  });

  it.each([' ', '     ', '\t', ' \n \t '])('counts a field of spaces only as empty (%j)', (blank) => {
    expect(fieldProblem(name(blank))).toBe('form.needName');
    expect(fieldProblem(message(blank))).toBe('form.needMessage');
  });

  it('accepts a filled-in field, spaces around the text included', () => {
    expect(fieldProblem(name('  Jan Kowalski  '))).toBeNull();
    expect(fieldProblem(message('Hello'))).toBeNull();
  });

  it.each(['name@example.com', 'jan.kowalski+cv@example.org', '  a@example.net  '])('accepts the e-mail address %j', (value) => {
    expect(fieldProblem(email(value))).toBeNull();
  });

  it.each(['jan@poczta', 'jan.poczta.pl', '@example.com', 'jan@', 'jan kowalski@example.com', 'jan@kowalski@example.com'])(
    'says the e-mail address %j does not look right',
    (value) => {
      expect(fieldProblem(email(value))).toBe('form.badEmail');
    },
  );
});
