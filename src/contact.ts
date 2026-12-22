import { emailAddress, profile } from './content/profile';
import { fieldProblem } from './formCheck';
import { t } from './i18n';
import { ui } from './render/html';
import { emailChannel } from './render/work';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** "Copy e-mail" buttons and the contact form (Formspree, or the e-mail app as a fallback). */
export function initContact(): void {
  const email = emailAddress();
  if (email) document.querySelector('[data-channels]')?.insertAdjacentHTML('afterbegin', emailChannel(email));

  document.querySelectorAll<HTMLButtonElement>('[data-copy-email]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(emailAddress());
      } catch {
        return;
      }
      const label = btn.querySelector<HTMLElement>('[data-copy-label]');
      if (!label) return;
      label.innerHTML = ui('contact.copied');
      btn.classList.add('is-done');
      window.setTimeout(() => {
        label.innerHTML = ui('contact.copy');
        btn.classList.remove('is-done');
      }, 1800);
    });
  });

  const form = document.querySelector<HTMLFormElement>('[data-form]');
  const status = form?.querySelector<HTMLElement>('[data-form-status]');
  const label = form?.querySelector<HTMLElement>('[data-form-label]');
  const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!form || !status || !label || !submit) return;

  /**
   * The page checks the fields itself (instead of the browser, which checks them only when the page runs without
   * JavaScript): the browser's own bubbles would speak the browser's language, not the page's, and would take a field
   * of spaces as filled in. Each field that is wrong gets a line under it, in both languages like every text (CSS
   * shows the current one).
   */
  form.noValidate = true;
  const fields = [...form.querySelectorAll<Field>('input[required], textarea[required]')];
  const check = (field: Field): boolean => {
    const problem = fieldProblem(field);
    field.setCustomValidity(problem ? t(problem) : '');
    if (problem) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    const error = form.querySelector<HTMLElement>(`#${field.id}-error`);
    if (error) {
      error.innerHTML = problem ? ui(problem) : '';
      error.hidden = !problem;
    }
    return !problem;
  };
  // a field marked wrong is checked again while it is corrected; the summary goes once nothing is wrong
  for (const field of fields) {
    field.addEventListener('input', () => {
      if (!field.hasAttribute('aria-invalid')) return;
      check(field);
      if (fields.every((f) => !f.hasAttribute('aria-invalid')) && form.classList.contains('is-invalid')) {
        form.classList.remove('is-invalid');
        status.textContent = '';
      }
    });
  }

  /**
   * One message per page load: once it is sent, the form stays locked until the page is reloaded (no repeated
   * messages by mistake, and a little less spam through the page).
   */
  let sent = false;
  const lock = () => {
    sent = true;
    form.classList.add('is-locked');
    form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement>('input, textarea, button').forEach((field) => {
      field.disabled = true;
    });
    label.innerHTML = ui('form.sent');
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sent) return;
    form.classList.remove('is-sent', 'is-error', 'is-invalid');
    const wrong = fields.filter((field) => !check(field));
    if (wrong.length) {
      form.classList.add('is-invalid');
      status.innerHTML = ui('form.fix');
      wrong[0].focus();
      return;
    }
    const data = new FormData(form);
    if (data.get('_gotcha')) return; // filled in by a bot
    for (const field of fields) data.set(field.name, field.value.trim());

    if (!profile.formspreeId) {
      const subject = encodeURIComponent(`Portfolio: ${String(data.get('name'))}`);
      const body = encodeURIComponent(`${String(data.get('message'))}\n\n${String(data.get('name'))} <${String(data.get('email'))}>`);
      status.innerHTML = ui('form.mail');
      window.location.href = `mailto:${emailAddress()}?subject=${subject}&body=${body}`;
      return;
    }

    form.classList.add('is-sending');
    submit.disabled = true;
    label.innerHTML = ui('form.sending');
    status.textContent = '';
    try {
      const res = await fetch(`https://formspree.io/f/${encodeURIComponent(profile.formspreeId)}`, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      form.reset();
      form.classList.add('is-sent');
      status.innerHTML = ui('form.ok');
      lock();
    } catch {
      form.classList.add('is-error');
      status.innerHTML = ui('form.err');
    } finally {
      form.classList.remove('is-sending');
      if (!sent) {
        submit.disabled = false;
        label.innerHTML = ui('form.send');
      }
    }
  });
}
