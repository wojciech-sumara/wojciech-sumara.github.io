# Wojciech Sumara · Portfolio

[![Test & deploy](https://github.com/wojciech-sumara/wojciech-sumara.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/wojciech-sumara/wojciech-sumara.github.io/actions/workflows/deploy.yml)

Personal portfolio of a QA engineer: functional and non-functional testing (performance, accessibility, security), test automation, REST APIs, and AI and AI agents in testing. The repository is private: the site links to no code.

**Live site: [wojciech-sumara.github.io](https://wojciech-sumara.github.io)** (English, with a Polish version)

![Home page with the holographic core](docs/preview.jpg)

## Highlights

- **Holographic core:** a real-time 3D scene built with Three.js, hand-written GLSL shaders and bloom. The first visit of a session opens with a short boot sequence that types a system log. The core then waits in standby, a dim tower of rings, until a visitor clicks "Activate core": the rings drop into place, power arrives, the glass eye opens and the core says one line in the language of the page (a free text-to-speech voice, see [docs/voice.md](docs/voice.md)), pulsing as it speaks. Online, it only turns its eye toward the cursor, beats once every five seconds and scans on its own when the cursor rests. A switch in the HUD sends it back to standby, another turns the sound on or off.
- **Menu around the core:** the sections and the "More" pages sit around the online core as tiles. On a laptop or desktop screen pointing at a tile opens a panel beside the core with two or three sentences about where it leads and a "Go" button; it works with the keyboard too (Tab, Enter, Escape). On a phone the tiles go all round the core: a tap opens the panel as a card under the core, which closes by itself after 5 seconds, and a second tap goes there.
- **A site that tests itself:** every push runs the unit tests of the site's logic (Vitest) and the system tests (the built site tested as a whole from the outside; Python, pytest + Playwright) in a desktop and a mobile browser, and the most important of them also in Safari's engine (WebKit, on an iPhone screen) and in Firefox: what a visitor sees and uses, security checks (XSS, Content Security Policy, links, requests to other servers, the e-mail in the sources), accessibility (axe-core, WCAG 2.2 AA), HTTP and SEO checks, and performance against budgets (Core Web Vitals, page weight, the 3D core resting off screen). The site is published only when they all pass. The report page also shows what was measured: every page against its budget. The results of the run that built the live version are public on [/report/](https://wojciech-sumara.github.io/report/), and the hero shows the score (`TESTS passed/all`). See [e2e/README.md](e2e/README.md).
- **Interactive terminal:** after its scripted security scan, the terminal in the Cybersecurity section takes commands. `help` and the **i** button list every one of them: the main ones, then a group for the curious (red team mode, a port scan of the site, a `traceroute` that loses its signal in deep space, and more).
- **Courses and certificates:** each certificate opens in a holographic preview window (it unfolds from a beam of light and the scan materialises line by line), paged with the arrow keys and closed with Escape.
- **Now learning:** the course I am taking now and how far along I am, in the HUD next to the core.
- **Learning log:** what I learned, note by note, on [/log/](https://wojciech-sumara.github.io/log/), written in Markdown, in English and Polish.
- **Smooth on ordinary laptops:** the core renders without multisampling, and it lowers its resolution automatically if frames start to arrive late.
- **English and Polish:** a switch in the header changes the language. The choice is remembered, and `?lang=pl` links straight to the Polish version.
- **Many small animations:** a starfield with meteors, headings that decode themselves, cards that tilt toward the cursor, HUD readouts synced with the core's heartbeat, HUD brackets that lock onto whatever the mouse points at, a sonar ping on every click, a "More" menu that scans open, a tab title that calls you back when you switch tabs, and a radar on the "signal lost" 404 page.
- **Under the hood:** [/tech/](https://wojciech-sumara.github.io/tech/) describes, on the site itself, how it is built, tested and published: the stack, the 3D core, the tests (with the numbers of the run that published the version), the browsers and devices, the contact form, security, privacy, SEO and the 404 page. Its diagram of the pipeline builds itself from particles, stage by stage, and then data packets run along it (a canvas behind the HTML; without JavaScript or with reduced motion, CSS draws it). Its miniature core is built by particles falling from above onto a glass sphere and three rings, which then tumble in 3D (a 2D canvas with a little perspective math, `src/tech/space.ts`; with reduced motion it is drawn at once, without JavaScript CSS draws it).
- **AI, from a spark to agents:** [/ai/](https://wojciech-sumara.github.io/ai/) tells how artificial intelligence began, how neural networks and language models work, where AI is going, what AI agents are and what they mean for testing. It opens with a big bang: a point of light bursts and its particles settle into a neural network in 3D that comes alive (a 2D canvas, `src/ai/bigBang.ts`). The history lights up event by event while scrolling; a small network can be tried with sliders; a tokenizer learned from the page's own text (byte pair encoding) cuts any sentence into tokens; and a mini language model (a word-level neural network of about 16,000 parameters, `src/ai/model.ts`) learns from the page in a Web Worker, in a few seconds, then answers questions word by word, showing the words it weighed. No server and no API: nothing leaves the browser and nothing costs anything. An agent then works through a task round its loop of plan, act, observe and decide.
- **Accessible:** honours `prefers-reduced-motion`, works with the keyboard (including a skip link), and shows a still version of the core when WebGL is not available. The [accessibility statement](https://wojciech-sumara.github.io/accessibility/) says what the site meets and shows the results of its latest accessibility scans.
- **Works without JavaScript:** the pages are written while building, so with JavaScript turned off (or a script that failed to load) the home page, the accessibility statement, the privacy notice, `/tech/` and `/ai/` can still be read, and the contact form is sent by the browser itself. The scripts only bring the pages to life; the learning log and the test report, which need them, say so.
- **Secure by default:** a strict Content Security Policy (only the site's own scripts, no inline code) on every page, a referrer policy that gives other sites only the site's address, a guard against being shown in a frame of another site (clickjacking), and `/.well-known/security.txt` that says how to report a vulnerability. See [Security](#security) for what GitHub Pages cannot do.
- **Private by design:** no cookies, no analytics, nothing loaded from other servers. The [privacy notice](https://wojciech-sumara.github.io/privacy/) says what happens to a message sent through the contact form (GDPR).
- **Found by search engines:** a description, a canonical address and link preview tags on every page, links between the English and Polish versions (hreflang), `sitemap.xml` and `robots.txt` generated while building, and schema.org data about me on the home page.
- **No backend, no cost:** a static site on GitHub Pages. The contact form sends through Formspree's free plan (with no form ID in `profile.ts`, it opens the visitor's e-mail app instead). The e-mail address is never written whole in the code, which keeps it away from address-harvesting bots.

## Built with

TypeScript · Vite · Three.js · CSS · Markdown (marked) · Vitest · Python · pytest · Playwright · axe-core · GitHub Actions · Dependabot

## Run locally

You need Node.js 22 or newer.

```bash
npm install
npm run dev        # development server with live reload
npm run build      # type-check, then build into dist/
npm run preview    # serve the built site (a missing address shows the 404 page, as on GitHub Pages)
npm test           # unit tests (Vitest)
```

The unit tests sit next to the code they test (`src/**/*.test.ts`): the terminal's commands (what a visitor types is printed as text), the contact form's checks, the Markdown of the notes (no HTML runs, no unsafe links), the language switch, the place of the core on the screen, the test report's numbers, the geometry of the particle diagram, the 3D math of the miniature core, and the mini language model, the tokenizer and the network of the AI page. `npm test` also writes its results to `.vitest/results.json` (not in the repository); the next `npm run build` shows their number on `/tech/`. The system tests are in `e2e/` (Python 3.13, pytest + Playwright): [e2e/README.md](e2e/README.md) shows how to install and run them.

## Editing the content

All texts live in `src/content/`. Each text is written in both languages, as `{ en: '…', pl: '…' }`; a plain string is shown the same in both.

| File | What it holds |
| --- | --- |
| `profile.ts` | name, e-mail, links, photo, contact form ID, and the address of the site (`site`) |
| `about.ts` | about me and skills |
| `experience.ts` | work history |
| `projects.ts` | projects |
| `certificates.ts` | courses and certificates, with the file of each scan (`image`) |
| `goals.ts` | goals |
| `aiQa.ts` | the "AI and AI agents in testing" section, including the lines the agent's log types |
| `security.ts` | the cybersecurity section, including the lines the terminal types |
| `learning.ts` | "Now learning" in the hero: the course and its progress |
| `accessibility.ts` | the accessibility statement |
| `privacy.ts` | the privacy notice |
| `ai.ts` | the AI page (`/ai/`): its history, how it works, agents and AI in testing; the mini model learns from these texts (all but the timeline's stories) |
| `tech.ts` | "Under the hood" (`/tech/`): the pipeline, the stack, the core, the tests, the devices (keep them as in `e2e/config/site.yaml`: a test compares them), security, SEO |
| `notes/` | the notes of the learning log (see below) |
| `texts.ts` | menu, headings, buttons, form labels and the texts of the subpages |

Put the photo in the `public/` folder, then write its file name in `profile.ts`. Certificate scans go into `public/certificates/` (JPG, PNG, WebP or SVG; a PDF has to be saved as an image first; cover any personal data you do not want published), named in `image` in `certificates.ts`. To list any placeholder text that is still left on the site, run `npm run build`, then `python -m pytest -m content` in `e2e/`.

### Changing the address of the site

The address is written in one place, `site` in `src/content/profile.ts`: the canonical addresses, link previews, the sitemap, `robots.txt` and `security.txt` take it from there. Also change `production` in `e2e/config/site.yaml` (a test checks that the two agree), and the links in this README.

### Adding a note to the learning log

Each note is a Markdown file in `src/content/notes/`, one per language: `<name>.en.md` and/or `<name>.pl.md` (a note can exist in one language only). The file starts with a short header:

```markdown
---
title: How I test for IDOR
date: 2026-12-01
tags: security, api
summary: One or two sentences shown on the list of notes.
---

## What I learned
…
```

Add `draft: true` to the header to keep a note off the published site while you write it. HTML in a note is shown as text and never runs, so payloads can be quoted freely; put them in code blocks. Images go into `public/notes/` and are linked as `![description](image.png)`. `note-template.*.md` shows everything a note can contain.

## The test report

`e2e/helpers/site_report.py` is a small pytest plugin. At the end of a full test run it writes the results into `dist/report/results.json` (the performance stage, run after the main one, adds its results to them), next to the built site, so the GitHub Actions run publishes them together with the version it has just tested. The report page, the accessibility statement, `/tech/` and the hero read it. Until the first run, `public/report/results.json` stands in for it (the pages then explain that there is no report yet).

## Security

GitHub Pages serves files only: it cannot send HTTP headers of the site's choosing. So:

- **Content Security Policy** is a `<meta>` tag on every page (`vite.config.ts`). A policy in a `<meta>` tag ignores `frame-ancestors`, `report-uri` and `sandbox`.
- **Framing (clickjacking):** without `frame-ancestors` or `X-Frame-Options`, any site could show these pages in a frame. A small script at the top of every page (`public/frame-guard.js`) checks before the first paint whether the page is inside a frame; if it is, CSS hides the whole page and it shows only a link that opens it in its own tab. It never navigates the other site's window by itself (browsers block that without a click). Its limits: it needs JavaScript, so a frame with `sandbox` and no `allow-scripts` still shows the page, although then nothing on it runs and the contact form cannot be sent either; and it hides the page rather than refusing to load it. There is nothing to steal here (no accounts, no cookies), so this is enough for this site. On a host that can send headers, `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY` would replace it.
- **Referrer policy:** `<meta name="referrer" content="strict-origin-when-cross-origin">` on every page: a link to another site tells it only `https://wojciech-sumara.github.io`, never the page or its `?parameters`.
- **HTTPS** is GitHub's (Settings → Pages → Enforce HTTPS); `github.io` is on the browsers' HSTS preload list.

## Deployment

Every push to `main` checks the test code (ruff, pyright, a scan for personal data), runs the unit tests, builds the site, runs the system tests in Chromium, WebKit and Firefox, measures its performance and then publishes the site to GitHub Pages (`.github/workflows/deploy.yml`). The test report, logs, screenshots and traces of each run are kept as an artifact of the run. Before the first deployment, open the repository's **Settings → Pages** and set **Source** to **GitHub Actions**.

The same workflow also runs on the 1st of every month, so the site is tested against the newest browsers and `security.txt` gets a fresh expiry date even when nothing has changed. GitHub switches scheduled runs off in a repository with no activity for 60 days; **Actions → Test & deploy → Enable workflow** switches them back on.

Dependabot (`.github/dependabot.yml`) checks once a month for new versions of the site's packages (npm), of the test packages (pip) and of the actions the workflow uses, and opens one pull request for each group; the workflow tests it before anything is merged. `npm audit` and `pip-audit` report known vulnerabilities in every run.

## Credits

- [Three.js](https://threejs.org) (MIT License)
- [marked](https://marked.js.org) (MIT License)
- Icons (`public/favicon.svg` and the PNG and ICO files made from it): drawn for this site
- Fonts: Chakra Petch, Inter and JetBrains Mono (SIL Open Font License), served from the site itself via [Fontsource](https://fontsource.org)
- The voice of the core: [Piper](https://github.com/rhasspy/piper) voice `en_US-joe-medium` (CC0) in English, and [Chatterbox Multilingual](https://github.com/resemble-ai/chatterbox) (MIT) speaking Polish in the same voice ([docs/voice.md](docs/voice.md))

The design, the 3D core, its sounds (generated in the browser with the Web Audio API) and all the code are original work.

© 2026 Wojciech Sumara
