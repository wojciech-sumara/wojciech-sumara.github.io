"""
Fixtures and hooks of the test run.

- --env <name> (config/site.yaml): local (default) serves the built site from dist/; production tests the live site.
- Every browser test runs once per device of config/site.yaml (desktop, mobile: Chromium); desktop_only keeps it to
  desktop. A test marked cross_browser runs also in the other engines: iphone (WebKit, as Safari) and firefox.
- The home page's boot sequence plays once per tab session: every test starts in a tab that has seen it already
  (the page shows at once, as for a visitor coming back), except the tests marked boot_sequence.
- A test fails when the browser saw an HTTP error, a failed request, a JavaScript or console error, or a dialog
  (helpers/bad_responses.py), unless the test expects it (marker expects_not_found).
- On failure: a screenshot in screenshots/ (also embedded in report.html) and a Playwright trace in traces/
  (open it with: python -m playwright show-trace traces/<name>.zip).
- Logs: logs/logs_web.log (whole run) and logs/<area>.log (ui, security, accessibility, api, content).
- A full local run writes the results for the site's own test report page: dist/report/results.json.
"""

import base64
import logging
import os
import re
import shutil
from collections.abc import Iterator
from pathlib import Path

import pytest
from playwright.sync_api import Browser, Page, Playwright, expect
from pytest_html import extras as html_extras
from pytest_playwright_axe import Axe

from api.site_client import SiteClient
from api.site_controller import SiteController
from config.config_loader import (
    load_all_devices,
    load_cross_browser_device_names,
    load_device_names,
    load_environment,
    load_performance_budgets,
    load_site_config,
    load_test_config,
)
from config.site_config import Environment
from helpers.bad_responses import (
    BadResponses,
    aborted_request,
    blocked_by_content_security_policy,
    expected_not_found_document,
    script_not_run_without_javascript,
)
from helpers.github_pages import emulate_not_found_page
from helpers.site_report import SiteReport
from helpers.site_server import SiteServer

E2E_DIR = Path(__file__).parent
REPO_DIR = E2E_DIR.parent
DIST_DIR = REPO_DIR / "dist"
LOGS_DIR = E2E_DIR / "logs"
SCREENSHOTS_DIR = E2E_DIR / "screenshots"
TRACES_DIR = E2E_DIR / "traces"
AXE_REPORTS_DIR = E2E_DIR / "axe-reports"

# how long a Playwright action (click, fill, hover) may wait, in ms. On GitHub's runner, with four browsers drawing the
# home page's 3D core on the processor, every step of a click (find, stand still, scroll, press) can take 3-5 s
ACTION_TIMEOUT_MS = 30000
# how long opening a page may take: Firefox and WebKit draw the 3D core on the CPU, and with four browsers at work in
# parallel the home page can take longer than an action to load (about 3 s alone)
NAVIGATION_TIMEOUT_MS = 30000
# what public/boot-gate.js keeps in the session storage once the boot sequence has played
_BOOT_SEEN_JS = "try { sessionStorage.setItem('core-boot-seen', '1'); } catch (e) {}"
# whether the browser can draw WebGL 2 on this machine, asked on the blank page before the test opens the site (the
# context goes with that page; releasing it by hand would make WebKit write "context lost" to the console)
_HAS_WEBGL2_JS = "() => document.createElement('canvas').getContext('webgl2') !== null"
_NO_WEBGL_REASON = (
    "This browser has no WebGL 2 on this machine (Firefox on a Linux runner without a graphics card, for one): "
    "the site shows the still picture of the core instead."
)
# the two stages of a whole run, by their -m selection (pytest.ini): the main one, then the performance one alone
MAIN_STAGE = "not content and not performance"
PERFORMANCE_STAGE = "performance"
EXPECT_TIMEOUT_MS = 10000

LOG_FORMAT = "%(asctime)s [%(levelname)s] [%(worker)s] %(name)s: %(message)s"

SITE_SERVER_KEY = pytest.StashKey[SiteServer]()

logger = logging.getLogger("conftest")


# ------------------------------------ logging ------------------------------------
class _WorkerFilter(logging.Filter):
    """Adds the pytest-xdist worker (gw0, gw1, ...) to every record: parallel tests write to the same log file."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.worker = os.environ.get("PYTEST_XDIST_WORKER", "main")
        return True


class _TestAreaLogHandler(logging.Handler):
    """Copies the records of a running test to logs/<area>.log, e.g. logs/security.log for tests/security_tests."""

    def __init__(self, directory: Path, formatter: logging.Formatter):
        super().__init__(level=logging.INFO)
        self._directory = directory
        self._files: dict[str, logging.FileHandler] = {}
        self.area: str | None = None
        self.setFormatter(formatter)
        self.addFilter(_WorkerFilter())

    def emit(self, record: logging.LogRecord) -> None:
        if self.area is None:
            return
        handler = self._files.get(self.area)
        if handler is None:
            handler = logging.FileHandler(self._directory / f"{self.area}.log", encoding="utf-8")
            handler.setFormatter(self.formatter)
            self._files[self.area] = handler
        handler.emit(record)

    def close(self) -> None:
        for handler in self._files.values():
            handler.close()
        super().close()


_area_handler: _TestAreaLogHandler | None = None


def _configure_logging(is_worker: bool, keep_previous: bool) -> None:
    global _area_handler
    if not is_worker and not keep_previous:
        # a fresh run: old logs, screenshots, traces and axe reports go (workers start after this); the
        # performance stage keeps those of the main stage before it, and adds to its log
        for directory in (LOGS_DIR, SCREENSHOTS_DIR, TRACES_DIR, AXE_REPORTS_DIR):
            shutil.rmtree(directory, ignore_errors=True)
    LOGS_DIR.mkdir(exist_ok=True)
    formatter = logging.Formatter(LOG_FORMAT)
    file_handler = logging.FileHandler(LOGS_DIR / "logs_web.log", encoding="utf-8")
    file_handler.setLevel(logging.INFO)
    file_handler.setFormatter(formatter)
    file_handler.addFilter(_WorkerFilter())
    _area_handler = _TestAreaLogHandler(LOGS_DIR, formatter)
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    root.addHandler(file_handler)
    root.addHandler(_area_handler)


def _area_of(item: pytest.Item) -> str:
    """tests/ui_tests/test_x.py -> 'ui'"""
    return item.path.parent.name.removesuffix("_tests")


# ------------------------------------ run setup ------------------------------------
def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption(
        "--env",
        default=os.environ.get("SITE_ENV", "local"),
        help="Environment from config/site.yaml: local (built site from dist/, default) or production. Also: SITE_ENV.",
    )


def _whole_stage(config: pytest.Config) -> str | None:
    """Which whole stage of the tests runs: "main" (the default selection of pytest.ini) or "performance" (run
    after it, alone). Only whole stages may stand for the site on its test report page; None for any other run."""
    if config.args_source != pytest.Config.ArgsSource.TESTPATHS or config.option.keyword or getattr(config.option, "lf", False):
        return None
    return {MAIN_STAGE: "main", PERFORMANCE_STAGE: "performance"}.get(config.option.markexpr)


def pytest_configure(config: pytest.Config) -> None:
    is_worker = hasattr(config, "workerinput")
    _configure_logging(is_worker, keep_previous=_whole_stage(config) == "performance")
    expect.set_options(timeout=EXPECT_TIMEOUT_MS)
    try:
        load_site_config()
        environment = load_environment(config.option.env)
    except ValueError as e:
        raise pytest.UsageError(str(e)) from e
    if is_worker or config.option.collectonly or config.option.help:
        return
    logger.info(f"Environment '{config.option.env}': {environment.url}")
    if environment.serve_build:
        server = SiteServer(environment.url, REPO_DIR, LOGS_DIR / "site_server.log")
        server.start()
        config.stash[SITE_SERVER_KEY] = server
        stage = _whole_stage(config)
        if stage:
            report = SiteReport(
                DIST_DIR / "report" / "results.json",
                load_all_devices(),
                budgets=load_performance_budgets().model_dump(),
                add_to_main_run=stage == "performance",
            )
            config.pluginmanager.register(report, "site_report")


def pytest_unconfigure(config: pytest.Config) -> None:
    server = config.stash.get(SITE_SERVER_KEY, None)
    if server is not None:
        server.stop()


# Firefox has no WebGL 2 on GitHub's Linux runner (no graphics card): a test of the live 3D core would only ever be
# skipped there, so it does not run in Firefox at all (it does in Chromium and in WebKit)
_ENGINE_WITHOUT_WEBGL_ON_CI = "Firefox"


def pytest_generate_tests(metafunc: pytest.Metafunc) -> None:
    """Browser tests run once per device; desktop_only keeps a test to the desktop browser, phone_only to the phones;
    cross_browser adds the devices of the other browser engines, but not Firefox for a test marked needs_webgl."""
    if "device" in metafunc.fixturenames:
        desktop_only = metafunc.definition.get_closest_marker("desktop_only") is not None
        names = ["desktop"] if desktop_only else load_device_names()
        if metafunc.definition.get_closest_marker("cross_browser"):
            names += load_cross_browser_device_names(desktop_only)
        devices = load_all_devices()
        if metafunc.definition.get_closest_marker("phone_only"):
            names = [name for name in names if not devices[name].startswith("Desktop")]
        if metafunc.definition.get_closest_marker("needs_webgl"):
            names = [name for name in names if _ENGINE_WITHOUT_WEBGL_ON_CI not in devices[name]]
        metafunc.parametrize("device", names, indirect=True)


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    """What the report page shows for each test: title (first line of the docstring), area, device, parameter."""
    for item in items:
        doc = getattr(getattr(item, "function", None), "__doc__", None) or item.name
        callspec = getattr(item, "callspec", None)
        params = callspec.params if callspec else {}
        device = str(params.get("device", ""))
        # the test id without the device: "desktop-img-onerror" -> "img-onerror", "mobile" -> ""
        variant = callspec.id if callspec else ""
        if device:
            variant = "" if variant == device else variant.removeprefix(f"{device}-").removesuffix(f"-{device}")
        item.user_properties += [
            ("title", doc.strip().splitlines()[0]),
            ("area", _area_of(item)),
            ("device", device),
            ("variant", variant),
        ]


def pytest_html_report_title(report) -> None:
    report.title = "Portfolio site - test report (pytest + Playwright)"


# ------------------------------------ per test: logs, screenshot, trace ------------------------------------
@pytest.hookimpl(wrapper=True)
def pytest_runtest_protocol(item: pytest.Item, nextitem: pytest.Item | None):
    if _area_handler is not None:
        _area_handler.area = _area_of(item)
    logger.info(f"========== START {item.nodeid}")
    try:
        return (yield)
    finally:
        logger.info(f"========== END {item.nodeid}")
        if _area_handler is not None:
            _area_handler.area = None


@pytest.hookimpl(wrapper=True)
def pytest_runtest_call(item: pytest.Item):
    """A test marked needs_webgl is skipped (not failed) where the browser cannot draw WebGL 2 on this machine (a
    safety net: Firefox, which has none on GitHub's runner, does not run them at all): asked of the browser itself on
    a throwaway canvas, so a site that wrongly gives up on WebGL still fails."""
    page = getattr(item, "funcargs", {}).get("site_test_page")
    if item.get_closest_marker("needs_webgl") and isinstance(page, Page) and not page.evaluate(_HAS_WEBGL2_JS):
        pytest.skip(_NO_WEBGL_REASON)
    return (yield)


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo):
    report: pytest.TestReport = yield
    setattr(item, f"rep_{report.when}", report)
    page = getattr(item, "funcargs", {}).get("site_test_page")
    if report.when == "call" and report.failed and isinstance(page, Page) and not page.is_closed():
        _attach_screenshot(item, report, page)
    return report


def _file_name(item: pytest.Item) -> str:
    return re.sub(r"[^A-Za-z0-9_.-]+", "_", item.nodeid.split("::", 1)[-1])[:120]


def _attach_screenshot(item: pytest.Item, report: pytest.TestReport, page: Page) -> None:
    try:
        SCREENSHOTS_DIR.mkdir(exist_ok=True)
        path = SCREENSHOTS_DIR / f"{_file_name(item)}.png"
        # caret as it is: hiding it injects a style, which the site's policy refuses (WebKit logs that as an error)
        png = page.screenshot(path=path, caret="initial")
        logger.error(f"Screenshot of the failed test: {path.relative_to(E2E_DIR)}")
        image = html_extras.png(base64.b64encode(png).decode("ascii"))
        # pytest-html reads the "extras" it finds on the report (not a declared attribute of TestReport)
        report.extras = [*getattr(report, "extras", []), image]  # pyright: ignore[reportAttributeAccessIssue]
    except Exception as e:
        logger.warning(f"Could not take a screenshot of the failed test: {e}")


# ------------------------------------ fixtures: environment ------------------------------------
@pytest.fixture(scope="session")
def site_env(pytestconfig: pytest.Config) -> Environment:
    return load_environment(pytestconfig.option.env)


@pytest.fixture(scope="session")
def site_url(site_env: Environment) -> str:
    return site_env.url


@pytest.fixture
def record_measurement(request: pytest.FixtureRequest):
    """Puts a measured value into the results of the test: the report page shows it (helpers/site_report.py,
    MEASUREMENTS). Record before checking, so a value over its budget is shown too."""

    def _record(name: str, values: dict) -> None:
        request.node.user_properties.append((name, values))

    return _record


@pytest.fixture(scope="session")
def production_url() -> str:
    """The address of the published site: the pages name it (canonical address, sitemap) in every environment."""
    return load_environment("production").url


# ------------------------------------ fixtures: browser ------------------------------------
@pytest.fixture(scope="session")
def browser_options() -> dict:
    return load_test_config()


@pytest.fixture(scope="session")
def _browsers(playwright: Playwright, browser_options: dict) -> Iterator[dict[str, Browser]]:
    """The browsers of the run, by engine (chromium, webkit, firefox), each started the first time a test needs it."""
    started: dict[str, Browser] = {}

    class _Browsers(dict):
        def __missing__(self, engine: str) -> Browser:
            options = {"headless": browser_options.get("headless", True), "slow_mo": browser_options.get("slow_mo", 0)}
            browser = getattr(playwright, engine).launch(**options)
            logger.info(f"{engine} {browser.version} started.")
            self[engine] = started[engine] = browser
            return browser

    yield _Browsers()
    for browser in started.values():
        browser.close()


@pytest.fixture
def device(request: pytest.FixtureRequest, playwright: Playwright) -> dict:
    """The Playwright device descriptor for the device name the test runs with (desktop, mobile, iphone, firefox),
    with the engine it runs in (default_browser_type)."""
    return dict(playwright.devices[load_all_devices()[request.param]])


@pytest.fixture
def site_test_page(request: pytest.FixtureRequest, _browsers: dict[str, Browser], device: dict, site_env: Environment) -> Iterator[Page]:
    """A new page of the site in a fresh browser context (device, language and storage of its own), in the browser
    engine of the device."""
    options = {**device, "base_url": site_env.url}
    engine = options.pop("default_browser_type", "chromium")
    if request.node.get_closest_marker("reduced_motion"):
        options["reduced_motion"] = "reduce"
    javascript_disabled = request.node.get_closest_marker("javascript_disabled") is not None
    if javascript_disabled:
        options["java_script_enabled"] = False
    context = _browsers[engine].new_context(**options)
    context.set_default_timeout(ACTION_TIMEOUT_MS)
    context.set_default_navigation_timeout(NAVIGATION_TIMEOUT_MS)
    if not request.node.get_closest_marker("boot_sequence"):
        context.add_init_script(_BOOT_SEEN_JS)
    context.tracing.start(screenshots=False, snapshots=True)
    if site_env.serve_build:
        emulate_not_found_page(context, site_env.url, DIST_DIR / "404.html")
    tolerances = [aborted_request]
    if request.node.get_closest_marker("expects_not_found"):
        tolerances.append(expected_not_found_document)
    if request.node.get_closest_marker("expects_csp_violation"):
        tolerances.append(blocked_by_content_security_policy)
    if javascript_disabled:
        tolerances.append(script_not_run_without_javascript)
    bad_responses = BadResponses(tolerances)
    page = context.new_page()
    bad_responses.add_page(page)

    yield page

    bad_responses.detach()
    call_report = getattr(request.node, "rep_call", None)
    failed = call_report is None or call_report.failed
    try:
        bad_responses.assert_no_bad_responses()
    except AssertionError:
        failed = True
        raise
    finally:
        if failed:
            TRACES_DIR.mkdir(exist_ok=True)
            trace = TRACES_DIR / f"{_file_name(request.node)}.zip"
            context.tracing.stop(path=trace)
            logger.error(f"Playwright trace of the failed test: {trace.relative_to(E2E_DIR)}")
        else:
            context.tracing.stop()
        context.close()


# ------------------------------------ fixtures: HTTP (no browser) ------------------------------------
@pytest.fixture(scope="session")
def site_client(site_url: str) -> Iterator[SiteClient]:
    client = SiteClient(site_url)
    yield client
    client.close()


@pytest.fixture
def site_controller(site_client: SiteClient) -> SiteController:
    return SiteController(site_client)


# ------------------------------------ fixtures: accessibility ------------------------------------
@pytest.fixture(scope="session")
def axe() -> Axe:
    return Axe(output_directory=AXE_REPORTS_DIR)


@pytest.fixture
def axe_report_name(request: pytest.FixtureRequest) -> str:
    """The file name of the axe report of this test (axe-reports/<name>.html and .json)."""
    return _file_name(request.node)
