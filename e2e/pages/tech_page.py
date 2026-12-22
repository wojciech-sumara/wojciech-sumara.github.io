import logging
import re

from playwright.sync_api import Page, expect

_TECH_URL_RE = re.compile(r"/tech/(\?.*)?$")

# The brightest particle (alpha 0-255) on the canvas just above the top of each node of the pipeline, where the
# particles of its ring settle. Places come from the layout (a node that has just gathered may still be scaling up);
# the canvas reaches past the diagram and is scaled for the screen's pixel density.
_RING_TOPS_JS = """(canvas) => {
    const root = canvas.parentElement;
    const ratio = canvas.width / canvas.offsetWidth;
    const pen = canvas.getContext('2d');
    const offsetIn = (el) => {
        let x = 0;
        let y = 0;
        for (let at = el; at && at !== root; at = at.offsetParent) {
            x += at.offsetLeft;
            y += at.offsetTop;
        }
        return { x, y };
    };
    return [...root.querySelectorAll('[data-stage] .pipeline__node')].map((node) => {
        const at = offsetIn(node);
        const x = Math.round((at.x - canvas.offsetLeft + node.offsetWidth / 2) * ratio);
        const y = Math.round((at.y - canvas.offsetTop - 3) * ratio);
        const half = Math.max(3, Math.round(4 * ratio));
        const data = pen.getImageData(x - half, y - half, half * 2, half * 2).data;
        let brightest = 0;
        for (let i = 3; i < data.length; i += 4) brightest = Math.max(brightest, data[i]);
        return brightest;
    });
}"""

# whether the canvas holds anything drawn at all
_CANVAS_DRAWN_JS = """(canvas) => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
    return false;
}"""

# The canvas of the core reaches above the core: in the band above its square the particles fall, in the square they
# land. The brightest particle (alpha 0-255) in the band, the share of the square lit by particles, and a coarse sample
# of the square to tell one frame from another.
_CORE_PIXELS_JS = """(canvas) => {
    const ratio = canvas.width / canvas.offsetWidth;
    const square = Math.round(canvas.offsetWidth * ratio);
    const band = Math.max(0, canvas.height - square - 1);
    const pen = canvas.getContext('2d');
    let above = 0;
    if (band > 0) {
        const data = pen.getImageData(0, 0, canvas.width, band).data;
        for (let i = 3; i < data.length; i += 4) above = Math.max(above, data[i]);
    }
    const data = pen.getImageData(0, canvas.height - square, canvas.width, square).data;
    let lit = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 60) lit++;
    const step = Math.max(1, Math.round(3 * ratio));
    const sample = [];
    for (let y = 0; y < square; y += step) for (let x = 0; x < canvas.width; x += step) sample.push(data[(y * canvas.width + x) * 4 + 3]);
    return { above, lit: lit / (data.length / 4), sample };
}"""

# CSS draws the links between the stages itself (::after) when there are no particles
_CSS_LINKS_JS = """(stages) => stages.slice(0, -1).map((s) => getComputedStyle(s, '::after').display !== 'none'
    && getComputedStyle(s, '::after').content !== 'none')"""

_ENGINES = {"chromium": "Chromium", "webkit": "WebKit", "firefox": "Firefox"}


class TechPage:
    """ "Under the hood" (tech/): how the site is built, tested and published. Its pipeline diagram and its core build
    themselves from particles; the numbers of tests come from the latest run (report/results.json) and the build (unit
    tests)."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("TechPage")
        self._title = page.locator("h1.page__title")
        self._parts = page.locator(".tech-part")
        self._pipeline = page.locator("[data-pipeline]")
        self._canvas = page.locator("[data-pipeline-canvas]")
        self._stages = page.locator("[data-stage]")
        self._stage_names = page.locator("[data-stage] .pipeline__name")
        self._stage_nodes = page.locator("[data-stage] .pipeline__node")
        self._stage_bodies = page.locator("[data-stage] .pipeline__body")
        self._tests_board = page.locator("[data-tests-board]")
        self._tests_total = page.locator("[data-tests-total]")
        self._tests_passed = page.locator("[data-tests-passed]")
        self._tests_of = page.locator("[data-tests-of]")
        self._tests_meta = page.locator("[data-tests-meta]")
        self._unit_total = page.locator("[data-unit-total]")
        self._devices = page.locator("[data-device]")
        self._missing_address_link = page.locator("[data-lost-link]")
        self._core = page.locator("[data-mini-core]")
        self._core_canvas = page.locator("[data-mini-core-canvas]")
        self._core_css_parts = page.locator("[data-mini-core] > span")

    def _area(self, area: str):
        return self.page.locator(f'[data-area="{area}"]')

    # ------------------------------------ actions ------------------------------------
    def open(self) -> None:
        self._logger.info('Opening "Under the hood".')
        self.page.goto("tech/")
        self.page.wait_for_load_state("load")

    def scroll_to_pipeline(self) -> None:
        self._logger.info("Scrolling to the pipeline diagram.")
        self._pipeline.scroll_into_view_if_needed()

    def scroll_to_core(self) -> None:
        self._logger.info("Scrolling to the core.")
        # by script: the core may still be sliding in (scroll_into_view_if_needed waits for it to stand still)
        self._core.evaluate("(el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })")

    def scroll_to_tests(self) -> None:
        self._logger.info("Scrolling to the numbers of the tests.")
        self._tests_board.scroll_into_view_if_needed()

    def follow_missing_address_link(self) -> None:
        self._logger.info("Following the example of a missing address.")
        self._missing_address_link.scroll_into_view_if_needed()
        self._missing_address_link.click()
        self.page.wait_for_load_state("load")

    def resize_window(self, width: int, height: int) -> None:
        self._logger.info(f"Resizing the window to {width}x{height}.")
        self.page.set_viewport_size({"width": width, "height": height})

    # ------------------------------------ assertions ------------------------------------
    def check_page_is_shown(self, title: str, parts: list[str]) -> None:
        """The page has its title (in the page's language) and all its parts, in this order, each with a heading."""
        self._logger.info(f"Checking the page '{title}': {len(parts)} parts.")
        try:
            expect(self.page).to_have_url(_TECH_URL_RE)
            # the visible language only (the title holds both); written in capitals by CSS
            expect(self._title).to_have_text(title, use_inner_text=True, ignore_case=True)
            expect(self._parts).to_have_count(len(parts))
            for i, part in enumerate(parts):
                expect(self._parts.nth(i)).to_have_id(part)
                expect(self._parts.nth(i).locator("h2")).not_to_be_empty()
        except AssertionError as e:
            self._logger.error(f"The page is not shown properly: {e}")
            raise

    def check_pipeline_builds_from_particles(self, stage_names: list[str]) -> None:
        """The diagram gathers from particles, stage by stage: in the end every stage is shown with its name, and the
        particles sit on the ring of every node."""
        self._logger.info(f"Waiting for the pipeline to build itself: {stage_names}.")
        try:
            expect(self._pipeline).to_have_attribute("data-state", "built", timeout=15000)
            expect(self._stages).to_have_count(len(stage_names))
            for i, name in enumerate(stage_names):
                expect(self._stages.nth(i)).to_have_class(re.compile(r"\bis-built\b"))
                expect(self._stage_names.nth(i)).to_have_text(name, use_inner_text=True, ignore_case=True)
                expect(self._stage_bodies.nth(i)).to_have_css("opacity", "1")
            self.check_particles_sit_on_every_node()
        except AssertionError as e:
            self._logger.error(f"The pipeline did not build itself: {e}")
            raise

    def check_particles_sit_on_every_node(self) -> None:
        """The particles of each node's ring are drawn where the node is now (the canvas follows the layout)."""
        self._logger.info("Checking the particles on the ring of every node.")
        expect(self._canvas).to_be_attached()
        # each frame redraws the particles: wait for two after a change of the layout
        self.page.evaluate("() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))")
        brightness = self._canvas.evaluate(_RING_TOPS_JS)
        assert all(b > 60 for b in brightness), f"No particles on the ring of some nodes (brightest particle per node, 0-255): {brightness}"

    def check_packets_run_through_every_stage(self) -> None:
        """Data packets run along the built pipeline and light up every stage, the last one ("Deploy") included."""
        self._logger.info("Waiting for a data packet to run through the whole pipeline.")
        try:
            last = self._stages.last
            expect(last).to_have_class(re.compile(r"\bis-hit\b"), timeout=15000)
            for i in range(self._stages.count()):
                expect(self._stages.nth(i)).to_have_class(re.compile(r"\bis-hit\b"))
        except AssertionError as e:
            self._logger.error(f"No data packet ran through the pipeline: {e}")
            raise

    def check_pipeline_is_drawn_at_once(self, stage_names: list[str]) -> None:
        """Without animation the diagram is drawn by CSS from the start: every node with its ring, the links between
        them, every name, and no particles."""
        self._logger.info("Checking the pipeline drawn without animation.")
        try:
            expect(self._pipeline).to_have_attribute("data-state", "static")
            expect(self._stages).to_have_count(len(stage_names))
            for i, name in enumerate(stage_names):
                expect(self._stage_names.nth(i)).to_have_text(name, use_inner_text=True, ignore_case=True)
                expect(self._stage_bodies.nth(i)).to_have_css("opacity", "1")
                expect(self._stage_nodes.nth(i)).to_have_css("opacity", "1")
                expect(self._stage_nodes.nth(i)).not_to_have_css("border-top-color", "rgba(0, 0, 0, 0)")
            links = self._stages.evaluate_all(_CSS_LINKS_JS)
            assert all(links), f"Some links between the stages are not drawn: {links}"
            assert not self._canvas.evaluate(_CANVAS_DRAWN_JS), "Particles are drawn although the page moves nothing"
        except AssertionError as e:
            self._logger.error(f"The pipeline is not drawn at once: {e}")
            raise

    def check_pipeline_needs_no_javascript(self, stage_names: list[str]) -> None:
        """Without JavaScript the diagram is a plain list drawn by CSS: every stage with its name."""
        self._logger.info("Checking the pipeline without JavaScript.")
        try:
            expect(self._pipeline).not_to_have_attribute("data-state", re.compile(".*"))
            expect(self._stages).to_have_count(len(stage_names))
            for i, name in enumerate(stage_names):
                expect(self._stage_names.nth(i)).to_have_text(name, use_inner_text=True, ignore_case=True)
                expect(self._stage_bodies.nth(i)).to_be_visible()
            links = self._stages.evaluate_all(_CSS_LINKS_JS)
            assert all(links), f"Some links between the stages are not drawn: {links}"
        except AssertionError as e:
            self._logger.error(f"The pipeline is not readable without JavaScript: {e}")
            raise

    def _core_pixels(self) -> dict:
        return self._core_canvas.evaluate(_CORE_PIXELS_JS)

    def _core_frames_differ(self, wait_ms: int) -> float:
        """The share of the core's sample that changes in `wait_ms`."""
        first = self._core_pixels()["sample"]
        self.page.wait_for_timeout(wait_ms)
        second = self._core_pixels()["sample"]
        return sum(abs(a - b) > 40 for a, b in zip(first, second, strict=True)) / len(first)

    def check_core_builds_from_falling_particles(self) -> None:
        """While the core builds itself, particles fall through the space above it; then all of them have landed on
        its sphere and rings, its CSS version is gone, and the rings keep turning (the picture changes)."""
        self._logger.info("Watching the core build itself from falling particles.")
        try:
            expect(self._core).to_have_attribute("data-state", re.compile("building|built"))
            # the rain lasts about three seconds of the core's own clock: catch a particle on its way down
            self.page.wait_for_function(
                f"(canvas) => ({_CORE_PIXELS_JS})(canvas).above > 100", arg=self._core_canvas.element_handle(), timeout=10000
            )
            expect(self._core).to_have_attribute("data-state", "built", timeout=15000)
            self.page.evaluate("() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))")
            pixels = self._core_pixels()
            assert pixels["above"] < 20, f"Particles are still falling above the built core (brightest {pixels['above']})"
            assert pixels["lit"] > 0.01, f"Too few particles in the core ({pixels['lit']:.2%} of it lit)"
            for i in range(self._core_css_parts.count()):
                expect(self._core_css_parts.nth(i)).to_be_hidden()
            changed = self._core_frames_differ(600)
            assert changed > 0.01, f"The rings of the core stand still ({changed:.2%} of the picture changed in 0.6 s)"
        except AssertionError as e:
            self._logger.error(f"The core did not build itself: {e}")
            raise

    def check_core_is_drawn_at_once(self) -> None:
        """Without animation the core is drawn at once, assembled, with nothing falling, and stays still."""
        self._logger.info("Checking the core drawn without animation.")
        try:
            expect(self._core).to_have_attribute("data-state", "static")
            pixels = self._core_pixels()
            assert pixels["above"] < 20, f"Particles fall above the core although the page moves nothing (brightest {pixels['above']})"
            assert pixels["lit"] > 0.01, f"Too few particles in the core ({pixels['lit']:.2%} of it lit)"
            changed = self._core_frames_differ(600)
            assert changed == 0, f"The core moves although the page moves nothing ({changed:.2%} of the picture changed in 0.6 s)"
        except AssertionError as e:
            self._logger.error(f"The core is not drawn at once: {e}")
            raise

    def check_core_needs_no_javascript(self) -> None:
        """Without JavaScript CSS draws the core: its sphere, rings and dial are shown, and the canvas stays empty."""
        self._logger.info("Checking the core without JavaScript.")
        try:
            expect(self._core).not_to_have_attribute("data-state", re.compile(".*"))
            expect(self._core_css_parts).to_have_count(6)
            for i in range(self._core_css_parts.count()):
                expect(self._core_css_parts.nth(i)).to_be_visible()
            assert not self._core_canvas.evaluate(_CANVAS_DRAWN_JS), "The canvas of the core is drawn without JavaScript"
        except AssertionError as e:
            self._logger.error(f"The core is not drawn without JavaScript: {e}")
            raise

    def check_numbers_of_latest_run(self, results: dict, areas: list[str]) -> None:
        """The numbers of the run the page got: all its tests, how many passed (the gauge), each area's tests, when it
        ran and on which devices."""
        total = results["totals"]["total"]
        passed = results["totals"]["passed"] + results["totals"]["flaky"]
        self._logger.info(f"Checking the numbers of the run: {passed}/{total}.")
        try:
            expect(self._tests_total).to_have_text(str(total))
            expect(self._tests_passed).to_have_text(str(passed))
            expect(self._tests_of).to_have_text(f"/{total}")
            expect(self._tests_board).to_have_class(re.compile(r"\bis-set\b"))
            for project in results["projects"]:
                expect(self._tests_meta).to_contain_text(project["name"])
            for area in areas:
                tests = [t for t in results["tests"] if (t.get("area") or "ui") == area]
                done = sum(1 for t in tests if t["status"] in ("passed", "flaky"))
                expected = f"{done}/{len(tests)}" if tests else "—"
                expect(self._area(area).locator("[data-area-count]")).to_have_text(expected)
        except AssertionError as e:
            self._logger.error(f"The numbers of the run are not shown: {e}")
            raise

    def check_no_run_yet(self, text: str) -> None:
        """Before the first run the page says the numbers come later, and shows no number of system tests."""
        self._logger.info("Checking the page before the first test run.")
        try:
            expect(self._tests_board).to_have_class(re.compile(r"\bis-pending\b"))
            expect(self._tests_meta).to_have_text(text, use_inner_text=True)
            expect(self._tests_total).to_have_text("—")
            expect(self._tests_passed).to_have_text("—")
        except AssertionError as e:
            self._logger.error(f"The page does not say there is no run yet: {e}")
            raise

    def check_unit_tests_are_counted(self) -> None:
        """The number of unit tests (from the npm test run before the build) is a whole number above zero."""
        self._logger.info("Checking the number of unit tests.")
        try:
            expect(self._unit_total).to_have_text(re.compile(r"^[1-9]\d*$"))
        except AssertionError as e:
            self._logger.error(f"The number of unit tests is not shown: {e}")
            raise

    def check_devices(self, devices: list[dict]) -> None:
        """The page lists the devices the tests run on, in their order, each with its browser engine and screen size."""
        self._logger.info(f"Checking the devices: {[d['name'] for d in devices]}.")
        try:
            expect(self._devices).to_have_count(len(devices))
            for i, device in enumerate(devices):
                card = self._devices.nth(i)
                size = device["viewport"]
                expect(card).to_have_attribute("data-device", device["name"])
                expect(card.locator("[data-engine]")).to_have_text(_ENGINES[device["engine"]])
                expect(card.locator("[data-viewport]")).to_have_text(f"{size['width']}×{size['height']}")
        except AssertionError as e:
            self._logger.error(f"The devices on the page are not those of the tests: {e}")
            raise
