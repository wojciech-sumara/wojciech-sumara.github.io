# System tests of the portfolio site

Python 3.13 · pytest · Playwright · pytest-xdist · pytest-html · axe-core · requests · pydantic

The built site tested as a whole, from the outside, through a real browser and HTTP: what works (the interface, the API) and how well (security, accessibility, performance). Each test checks one part of the site; the folder keeps the usual name, `e2e/`.

The site tests itself: every push to `main` (and a run on the 1st of every month) builds it, runs these tests in a desktop and a mobile browser, the most important of them also in WebKit and Firefox, measures its performance, and publishes the site only when everything passes. The results of that run are shown on the site itself, on [/report/](https://wojciech-sumara.github.io/report/).

## What is tested

| Area | Folder | What it checks |
| --- | --- | --- |
| UI | `tests/ui_tests` | the hero and the 3D core (the boot sequence once per tab, standby, activation, its voice line in the page language, the sound and power switches, keyboard focus, the menu of tiles around the core and its panels), sections appearing while scrolling, no sideways scrolling, nothing below the footer, the contact form, the menu and "More", the language switch (and `?lang=pl`), the terminal and every command it lists (and the link of `traceroute` to the 404 page), "Now learning" in the hero, the learning log (notes, topic filters), the test report page (served made-up results): its results folded by kind of test, its performance panel, the accessibility statement and its latest scans, the 404 page, the certificate preview (paging, Escape, focus back on its button), the effects (target lock, sonar ping, tab title), the privacy notice (from the contact form and the footer of every page), "Under the hood" (`/tech/`: its pipeline diagram building itself from particles and following the layout, drawn at once with reduced motion, the numbers of the latest run and of the unit tests, the devices of `config/site.yaml`, its example of a missing address), the site without JavaScript (the pages are written while building: every section shown at once, the contact form posting to Formspree by itself, the pages that need JavaScript saying so) |
| Security | `tests/security_tests` | XSS payloads typed into the terminal and put in a missing address are shown as text (a dialog or a request they caused fails the test), notes contain no active HTML, links to new tabs carry `rel="noopener noreferrer"`, pages load nothing from other servers, the contact e-mail is not written whole in the HTML or scripts, every page declares a Content Security Policy and it blocks injected code, a referrer policy and a guard against framing (a page inside a frame of another site shows only a link), `security.txt` (RFC 9116) |
| Accessibility | `tests/accessibility_tests` | axe-core scan of every page, of the open certificate preview, of the online core with a panel of its menu open and of the test report with its results open (WCAG 2.2 A + AA and best practices): no critical or serious issue |
| Performance | `tests/performance_tests` | Core Web Vitals (LCP, CLS), what each page loads (size, scripts, requests) and the 3D core resting off screen, against the budgets in `config/performance.yaml`: a stage of its own (below). The measured values are shown on the report page |
| HTTP / SEO | `tests/api_tests` | without a browser: pages answer 200 with HTML, a missing address answers 404, the link preview image is a JPEG of the declared size, the report data is valid JSON, the voice lines of the core are MP3 files, every page links the icons and the web manifest and they are what they claim (ICO, SVG, PNG sizes); title, description, canonical address, link preview and language tags, `robots.txt`, `sitemap.xml` (every address in it works), schema.org Person |
| Content | `tests/content_tests` | no placeholders (`[text in brackets]`, example links) left on the site: run on its own before publishing, not part of the default run |

Browser tests run once per device from `config/site.yaml` (desktop: Desktop Chrome 1280×720, mobile: Pixel 7). Tests marked `cross_browser` (what a visitor sees and uses most: the home page and the core, navigation, the contact form, the terminal, the learning log, the report, the certificates, the 404 page) also run on the `cross_browser_devices`: iphone (iPhone 15, WebKit, the engine of Safari) and firefox (Desktop Firefox); each browser engine starts once per worker, the first time a test needs it. In every browser test, an HTTP error, a failed request, a JavaScript or console error or a dialog fails the test, unless the test expects it (`helpers/bad_responses.py`).

## Install

You need Python 3.13 and Node.js 22 (Node builds and serves the site).

```bash
# in the repository root: the site
npm install
npm test        # the unit tests: their number is shown on /tech/ (a test checks it is there)
npm run build

# in e2e/: the tests
cd e2e
python -m venv .venv
.venv\Scripts\activate            # Windows (PowerShell / cmd)
source .venv/bin/activate         # macOS / Linux / Git Bash on Windows: source .venv/Scripts/activate
pip install -r requirements.txt
pip install -r requirements-dev.txt   # ruff, pyright, pip-audit, uv (code checks and the lock file)
python -m playwright install chromium webkit firefox   # WebKit and Firefox: the cross_browser tests
```

## Run

All commands are run in `e2e/` with the virtual environment active. The tests use the built site (`dist/`): run `npm run build` in the root after changing the site.

```bash
python -m pytest                          # the main stage: everything (4 tests at a time) except performance and content
python -m pytest -m performance -n 0 --html=report-performance.html --junitxml=junit-performance.xml   # then performance
python -m pytest -m smoke                 # the quickest check that the site works
python -m pytest -m "security or api"     # areas by marker
python -m pytest tests/ui_tests/test_terminal.py
python -m pytest -k "learning_log and desktop"
python -m pytest -m cross_browser -k "iphone or firefox"   # only Safari's engine and Firefox
python -m pytest -m test -n 0             # the test you are working on (mark it @pytest.mark.test), one at a time
python -m pytest -m content -n 0          # placeholders left on the site (before publishing)
python -m pytest --env production       # the live site: https://wojciech-sumara.github.io/
```

- **Performance runs on its own, after the main stage and one test at a time:** four browsers at once (each drawing the 3D core) slow each other down, and the timings would measure the machine instead of the site. That stage adds its results to the report page data of the main one (`dist/report/results.json`). The budgets are in `config/performance.yaml`: when a change makes a page heavier on purpose, raise its budget there.

- `-n 0` runs the tests one by one: the console log is easier to follow while debugging.
- `headless: false` in `config/browser_config.yaml` shows the browser; `slow_mo` slows every action down (ms).
- The local environment serves `dist/` itself with `vite preview` on port 4173. When something already answers there (e.g. `npm run preview`), that server is used.

### Markers

| Marker | Meaning |
| --- | --- |
| `ui`, `security`, `accessibility`, `performance`, `api`, `content` | the area of a test (every test file sets one) |
| `smoke` | the quickest check that the site works |
| `test` | the test being worked on right now (`pytest -m test -n 0`) |
| `desktop_only` | runs in the desktop browser only |
| `cross_browser` | also runs in WebKit (iPhone 15) and Firefox (`cross_browser_devices` in `config/site.yaml`) |
| `reduced_motion` | the browser asks for reduced motion (no animations to wait for) |
| `phone_only` | runs on the phones only (the touch screens: mobile, and iphone when also `cross_browser`) |
| `needs_webgl` | needs the live 3D core: does not run in Firefox, which has no WebGL 2 on GitHub's Linux runner (no graphics card; the site then shows the still picture of the core), and is skipped, with the reason in the report, wherever else the browser has no WebGL 2 |
| `boot_sequence` | the boot sequence plays as on a first visit (every other browser test starts as if it had already played in that tab) |
| `expects_not_found` | the test opens a missing address on purpose: its 404 does not fail the test |
| `expects_csp_violation` | the test injects code on purpose: the policy refusing it (a console error) does not fail the test |
| `javascript_disabled` | the browser runs no JavaScript (the scripts the page preloads, cancelled by the browser, do not fail the test) |

Markers are registered in `pytest.ini` (`--strict-markers`: a typo fails the run).

## Results

| Where | What |
| --- | --- |
| `report.html`, `report-performance.html` | pytest-html report of each stage; a failed browser test has its screenshot embedded |
| `junit.xml`, `junit-performance.xml` | JUnit XML (for CI tools) |
| `logs/logs_web.log` | the whole run, with the worker of each line (`gw0`…`gw3`) |
| `logs/<area>.log` | the same, per area: `ui.log`, `security.log`, `accessibility.log`, `performance.log`, `api.log` |
| `logs/site_server.log` | output of the local `vite preview` server |
| `screenshots/` | the page at the moment a test failed |
| `traces/` | Playwright trace of a failed test: `python -m playwright show-trace traces/<name>.zip` |
| `axe-reports/` | axe-core HTML and JSON report of a page where axe found anything |
| `../dist/report/results.json` | the results for the site's own report page (whole stages only: not with `-k`, another `-m` or a path); the performance stage measures and logs its values (LCP, CLS, KB, requests) |

Each run starts by deleting the logs, screenshots, traces and axe reports of the previous one; the performance stage keeps those of the main stage and adds to its log. In GitHub Actions all of these are kept as the `test-results` artifact of the run.

## How it works

```
e2e/
├── conftest.py            fixtures and hooks: environment, browser, device, logs, screenshots, traces, report data
├── pytest.ini             options and markers
├── config/                site.yaml (environments, devices), browser_config.yaml, performance.yaml (budgets), pydantic models, loader
├── test_data/             expected texts and addresses, XSS payloads, a sample run for the report page
├── pages/                 page objects: one class per page or part of it (actions and checks)
├── api/                   HTTP client and controller (requests) for checks without a browser
├── helpers/               bad responses, local server, GitHub Pages 404, report data, small utilities
├── tests/                 the tests, one folder per area
└── ci/check_repo_pii.py   no personal data or hidden characters in the repository
```

- **Configuration** is read only through `config/config_loader.py` and validated by pydantic models (unknown keys are errors) when the run starts.
- **GitHub Pages 404:** GitHub Pages answers a missing address with the site's `404.html`. Plain `vite preview` does not; this site's preview does (a plugin in `vite.config.ts`), and the tests also put that behaviour in place in the browser (`helpers/github_pages.py`), so they do not depend on which server answers.
- **Report page data:** `helpers/site_report.py` collects the results (title = first line of the test's docstring, area, device, parameter) and writes `dist/report/results.json`, which the published site shows on `/report/`.

## Writing tests

- A test is a flat list of page object calls: no `if`, loops, `assert` or helpers in a test. A value returned by one call may be passed to the next (`sent = home.submit_empty_contact_form()`, then `home.check_contact_form_blocks_empty_message(sent)`).
- Every test has a docstring; its first line is the title shown in the reports and on the site's report page (add its Polish version to `TITLES_PL` in `src/pages/report.ts`).
- Page objects keep their locators private (`self._name`), group their methods under `internal helper utilities`, `actions` and `assertions`, and log what they do (`self._logger`). Every check logs the failure before raising it:

  ```python
  try:
      expect(self._status).to_contain_text("No report yet")
  except AssertionError as e:
      self._logger.error(f"The report page does not explain the missing report: {e}")
      raise
  ```

- Expected data goes into `test_data/`, addresses and settings into `config/`, never into the tests.
- A measured value goes to the report page with the `record_measurement` fixture, before it is checked (so a value over its budget is shown too): `record_measurement("web_vitals", vitals)`. `helpers/site_report.py` lists the names it accepts (`MEASUREMENTS`).
- A state that lasts a moment (the sonar ping, the tab title after coming back) is recorded by the page itself, then checked: under load one Playwright call can take over a second, so polling for it misses it at random. See `_RECORD_PINGS_JS` and `_RECORD_TAB_TITLES_JS` in `pages/site_layout_page.py`, and `_RECORD_BOOT_JS` in `pages/core_page.py` (the boot sequence, recorded from the very start of the page).
- Something that lasts a few seconds by design (the panel a tap opens around the core closes after 5 s) is checked on a stopped clock (Playwright's `page.clock`): `take_over_page_clock` before opening the page, `stop_page_clock` before the action, then `move_page_clock_on` to let time pass (all in `pages/core_page.py`). On GitHub's runner one Playwright call can take over a second, so a few checks outlast the 5 s.
- `page.wait_for_function` takes a function (`"() => window.__pings > 0"`), never a bare expression: Playwright re-checks an expression with `eval`, which the site's Content Security Policy blocks (the check then fails at random, whenever its first try is false).
- Opening the home page (`HomePage.open`, `open_section`, `reload`, `SiteLayoutPage.open_page`) waits until its 3D core has compiled its shaders: `data-state="warm"` on the core's canvas (`wait_for_core_to_warm_up` in `helpers/helpers.py`). On a machine without a graphics card WebKit compiles them on the processor and draws no frame meanwhile (on GitHub's runner for ~14 s), and a click, which waits for its element to stand still from one frame to the next, times out. For the same reason page objects scroll with `scroll_to_middle` from `helpers/helpers.py`, never with `scroll_into_view_if_needed`. It also waits until what appears while scrolling has stopped sliding in: a click on it meanwhile can press the mouse on it and release it beside it, which is no click.
- A known bug of the site is not marked `xfail`: the test fails until the site is fixed.

## Code checks

```bash
ruff format .              # formatting
ruff check .               # lint (import order, modern syntax, common bugs)
pyright                    # types
python ci/check_repo_pii.py   # e-mail addresses and invisible characters in the whole repository
pip-audit -r requirements.txt --disable-pip   # known vulnerabilities in the dependencies
```

GitHub Actions runs all of them before the tests (`.github/workflows/deploy.yml`); pip-audit only reports.

## Dependencies

`requirements.in` lists the direct dependencies (edited by hand). `requirements.txt` pins every package with its hashes and is generated from it with uv:

```bash
uv pip compile requirements.in --universal --generate-hashes --python-version 3.13 --no-header --exclude-newer <date> -o requirements.txt
```

Then put back the first line of `requirements.txt` (the comment that it is generated). `--exclude-newer` takes only releases published before the date, so the same command gives the same result later.

Dependabot (`.github/dependabot.yml`) opens a pull request once a month with new versions of these packages (both files, hashes included), of the site's npm packages and of the GitHub Actions; the workflow runs all the checks and tests on it.
