import { certificates } from '../content/certificates';
import { goals } from '../content/goals';
import { profile } from '../content/profile';
import { projects } from '../content/projects';
import { delay, esc, ext, icons, sectionHead, tx, txList, ui } from './html';
import { timeline } from './timeline';

const pad2 = (n: number) => String(n).padStart(2, '0');

export function renderProjects(index: number): string {
  const cards = projects
    .map(
      (p, i) => `
      <div class="project-wrap rv" ${delay(i, 110)}>
      <article class="project panel" data-tilt>
        <span class="project__glare" aria-hidden="true"></span>
        <header class="project__head">
          <span class="project__code">PRJ-${pad2(i + 1)}</span>
          <span class="project__signal" aria-hidden="true"><i></i><i></i><i></i></span>
        </header>
        <h3 class="project__title">${tx(p.title)}</h3>
        <p class="project__desc">${tx(p.description)}</p>
        <ul class="tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="project__links">
          ${p.github ? ext(p.github, `${icons.github}${ui('projects.code')}`) : ''}
          ${p.demo ? ext(p.demo, `${icons.external}${ui('projects.demo')}`) : ''}
          ${p.report ? `<a class="link" href="${esc(p.report)}">${icons.pulse}${ui('projects.report')}</a>` : ''}
        </div>
      </article>
      </div>`,
    )
    .join('');

  return `
  <section class="section" id="projects">
    ${sectionHead(index, 'sec.projects')}
    <div class="projects">${cards}</div>
  </section>`;
}

/** Same timeline as Experience: name, issuer · kind, date badge, points, tags, "Show certificate" and "Verify". */
export function renderCertificates(index: number): string {
  const entries = certificates.map((c, i) => {
    const show = c.image
      ? `<button type="button" class="cert-btn" data-cert-open="${i}" data-cert-image="${esc(c.image)}">${icons.eye}<span>${ui('cert.show')}</span></button>`
      : '';
    const verify = c.url ? ext(c.url, `${ui('cert.verify')}${icons.external}`) : '';
    return {
      title: c.name,
      org: c.issuer,
      meta: ui(c.kind === 'course' ? 'cert.course' : 'cert.certificate'),
      period: c.date,
      points: c.points,
      tags: c.tags,
      extra: show || verify ? `<p class="entry__link entry__actions">${show}${verify}</p>` : '',
    };
  });

  return `
  <section class="section" id="certificates">
    ${sectionHead(index, 'sec.certificates')}
    ${timeline(entries)}
    ${certificates.some((c) => c.image) ? certViewer() : ''}
  </section>`;
}

/** The preview window of a certificate (filled and opened by src/certificates.ts). */
function certViewer(): string {
  const corners = ['tl', 'tr', 'bl', 'br'].map((c) => `<span class="cert-viewer__corner cert-viewer__corner--${c}"></span>`).join('');
  return `
    <dialog class="cert-viewer" data-cert-viewer aria-labelledby="cert-viewer-title">
      <div class="cert-viewer__frame" data-cert-frame>
        <span class="cert-viewer__corners" aria-hidden="true">${corners}</span>
        <header class="cert-viewer__head">
          <div class="cert-viewer__heading">
            <p class="cert-viewer__kicker"><span data-cert-kind></span><span class="cert-viewer__count" data-cert-count></span></p>
            <h2 class="cert-viewer__title" id="cert-viewer-title" data-cert-title></h2>
            <p class="cert-viewer__issuer" data-cert-issuer></p>
          </div>
          <button type="button" class="cert-viewer__icon-btn" data-cert-close>${icons.close}<span class="sr-only">${ui('cert.close')}</span></button>
        </header>
        <div class="cert-viewer__stage" data-cert-stage>
          <img class="cert-viewer__img" data-cert-img alt="" />
          <span class="cert-viewer__scan" aria-hidden="true"></span>
        </div>
        <footer class="cert-viewer__foot">
          <button type="button" class="cert-viewer__icon-btn" data-cert-prev>${icons.back}<span class="sr-only">${ui('cert.prev')}</span></button>
          <span class="cert-viewer__links">
            <a class="btn" data-cert-verify target="_blank" rel="noopener noreferrer">${ui('cert.verify')}${icons.external}</a>
            <a class="link" data-cert-full target="_blank" rel="noopener noreferrer">${ui('cert.full')}${icons.external}</a>
          </span>
          <button type="button" class="cert-viewer__icon-btn" data-cert-next>${icons.arrow}<span class="sr-only">${ui('cert.next')}</span></button>
        </footer>
      </div>
    </dialog>`;
}

export function renderGoals(index: number): string {
  const stages = goals
    .map(
      (g, i) => `
      <li class="stage panel rv" ${delay(i, 140)}>
        <div class="stage__top">
          <span class="stage__orbit" style="--speed:${7 + i * 4}s" aria-hidden="true"><i></i></span>
          <span class="stage__num">${pad2(i + 1)}</span>
        </div>
        <h3 class="stage__name">${tx(g.stage)}</h3>
        <p class="stage__horizon">${tx(g.horizon)}</p>
        ${txList(g.items, 'stage__items')}
        <div class="stage__progress">
          <span class="bar"><span class="bar__fill" style="--v:${g.progress / 100}"></span></span>
          <span class="stage__pct">${g.progress}%</span>
        </div>
      </li>`,
    )
    .join('');

  return `
  <section class="section" id="goals">
    ${sectionHead(index, 'sec.goals')}
    <p class="section__lead rv">${ui('goals.lead')}</p>
    <div class="mission">
      <span class="mission__path" aria-hidden="true"></span>
      <ol class="mission__list">${stages}</ol>
    </div>
  </section>`;
}

/**
 * The e-mail address with its "Copy" button, first on the list of channels. Added by src/contact.ts while the page
 * runs, never while building: the whole address is not written in the site's HTML or code (address-harvesting bots).
 */
export function emailChannel(email: string): string {
  return `<li class="channel"><span class="channel__icon">${icons.mail}</span>
        <a href="mailto:${esc(email)}">${esc(email)}</a>
        <button type="button" class="channel__copy" data-copy-email>${icons.copy}<span data-copy-label>${ui('contact.copy')}</span></button></li>`;
}

export function renderContact(index: number): string {
  const { linkedin, github, formspreeId } = profile;
  const channels = [
    linkedin && `<li class="channel"><span class="channel__icon">${icons.linkedin}</span>${ext(linkedin, `LinkedIn ${icons.external}`, '')}</li>`,
    github && `<li class="channel"><span class="channel__icon">${icons.github}</span>${ext(github, `GitHub ${icons.external}`, '')}</li>`,
  ]
    .filter(Boolean)
    .join('');

  return `
  <section class="section" id="contact">
    ${sectionHead(index, 'sec.contact')}
    <div class="contact">
      <div class="contact__info rv">
        <h3 class="contact__title">${ui('contact.title')}</h3>
        <p class="contact__lead">${ui('contact.lead')}</p>
        <ul class="channels" data-channels>${channels}</ul>
      </div>
      ${
        // Without JavaScript the browser sends the form to Formspree itself (and checks the fields in its own language);
        // with no Formspree ID the form needs the script (it opens the e-mail app), so it is hidden then (noscript.css).
        formspreeId
          ? `<form class="form panel rv" data-form action="https://formspree.io/f/${esc(encodeURIComponent(formspreeId))}" method="post" ${delay(1, 120)}>`
          : `<form class="form panel rv" data-form data-needs-js ${delay(1, 120)}>`
      }
        <span class="form__scan" aria-hidden="true"></span>
        <div class="form__row">
          <label for="f-name">${ui('form.name')}</label>
          <input id="f-name" name="name" autocomplete="name" required maxlength="100" aria-describedby="f-name-error" />
          <p class="form__error" id="f-name-error" hidden></p>
        </div>
        <div class="form__row">
          <label for="f-email">${ui('form.email')}</label>
          <input id="f-email" name="email" type="email" autocomplete="email" required maxlength="200" aria-describedby="f-email-error" />
          <p class="form__error" id="f-email-error" hidden></p>
        </div>
        <div class="form__row">
          <label for="f-message">${ui('form.message')}</label>
          <textarea id="f-message" name="message" rows="5" required maxlength="5000" aria-describedby="f-message-error"></textarea>
          <p class="form__error" id="f-message-error" hidden></p>
        </div>
        <input class="form__hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <button class="btn btn--primary form__submit" type="submit"><span data-form-label>${ui('form.send')}</span></button>
        <p class="form__status" role="status" aria-live="polite" data-form-status></p>
        <p class="form__privacy">${ui('form.privacy')} <a href="privacy/">${ui('nav.privacy')}</a></p>
      </form>
    </div>
  </section>`;
}
