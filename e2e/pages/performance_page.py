import logging

from playwright.sync_api import Page

from config.site_config import PageWeightBudget, WebVitalsBudget

# Core Web Vitals from the browser's own measurements (buffered: also what happened before this call)
_WEB_VITALS_JS = """() => new Promise(resolve => {
    const result = { lcp: 0, cls: 0, fcp: 0 };
    new PerformanceObserver(list => {
        for (const entry of list.getEntries()) result.lcp = entry.renderTime || entry.loadTime || entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) result.cls += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
    result.fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
    // the observers hand over the buffered entries asynchronously
    setTimeout(() => resolve(result), 200);
})"""

# everything the page has loaded, uncompressed, by kind
_PAGE_WEIGHT_JS = """() => {
    const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
    const kinds = { script: /\\.m?js(\\?|$)/, style: /\\.css(\\?|$)/, font: /\\.(woff2?|ttf|otf)(\\?|$)/, image: /\\.(png|jpe?g|webp|avif|gif|svg)(\\?|$)/ };
    const weight = { total: 0, requests: entries.length, script: 0, style: 0, font: 0, image: 0, other: 0 };
    for (const entry of entries) {
        const size = entry.decodedBodySize || 0;
        const kind = Object.keys(kinds).find(name => kinds[name].test(new URL(entry.name).pathname + new URL(entry.name).search)) ?? 'other';
        weight[kind] += size;
        weight.total += size;
    }
    return weight;
}"""

# counts the drawing calls of WebGL (the 3D core): added to the page before its scripts run
_COUNT_WEBGL_DRAWS_JS = """(() => {
    window.__webglDraws = 0;
    for (const context of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
        if (!context) continue;
        for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
            const original = context.prototype[name];
            if (!original) continue;
            context.prototype[name] = function (...args) {
                window.__webglDraws += 1;
                return original.apply(this, args);
            };
        }
    }
})()"""


class PerformancePage:
    """Performance of the page that is open: Core Web Vitals, what it loads, and the work of the 3D core."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("PerformancePage")

    # ------------------------------------ internal helper utilities ------------------------------------
    @staticmethod
    def _kb(size: int) -> int:
        return round(size / 1024)

    # ------------------------------------ actions ------------------------------------
    def start_counting_3d_draws(self) -> None:
        """Counts every WebGL drawing call from now on (call before opening the page)."""
        self._logger.info("Counting the WebGL drawing calls of the page.")
        self.page.add_init_script(_COUNT_WEBGL_DRAWS_JS)

    def get_3d_draws_per_second(self) -> int:
        """WebGL drawing calls in one second (after a moment for the page to settle)."""
        self.page.wait_for_timeout(500)
        before = self.page.evaluate("window.__webglDraws")
        self.page.wait_for_timeout(1000)
        draws = self.page.evaluate("window.__webglDraws") - before
        self._logger.info(f"WebGL drawing calls in one second: {draws}.")
        return draws

    def get_web_vitals(self) -> dict:
        """LCP and FCP (ms) and CLS of the page, measured once it has settled (late content and fonts included)."""
        self.page.wait_for_timeout(3000)
        measured = self.page.evaluate(_WEB_VITALS_JS)
        vitals = {"lcp_ms": round(measured["lcp"]), "cls": round(measured["cls"], 4), "fcp_ms": round(measured["fcp"])}
        self._logger.info(f"Web vitals of '{self.page.url}': LCP {vitals['lcp_ms']} ms, CLS {vitals['cls']}, FCP {vitals['fcp_ms']} ms.")
        return vitals

    def get_page_weight(self) -> dict:
        """What the page has loaded so far: KB (uncompressed) in all and by kind, and the number of requests."""
        measured = self.page.evaluate(_PAGE_WEIGHT_JS)
        kinds = ("total", "script", "style", "font", "image", "other")
        weight = {f"{kind}_kb": self._kb(measured[kind]) for kind in kinds} | {"requests": measured["requests"]}
        sizes = ", ".join(f"{kind} {weight[f'{kind}_kb']} KB" for kind in kinds[1:])
        self._logger.info(f"'{self.page.url}' loaded {weight['total_kb']} KB in {weight['requests']} requests ({sizes}).")
        return weight

    # ------------------------------------ assertions ------------------------------------
    def check_web_vitals_within_budget(self, vitals: dict, budget: WebVitalsBudget) -> None:
        self._logger.info(f"Checking LCP <= {budget.lcp_ms} ms and CLS <= {budget.cls}.")
        try:
            assert vitals["lcp_ms"] > 0, "The browser measured no Largest Contentful Paint"
            assert vitals["lcp_ms"] <= budget.lcp_ms, f"LCP {vitals['lcp_ms']} ms is over the budget of {budget.lcp_ms} ms"
            assert vitals["cls"] <= budget.cls, f"CLS {vitals['cls']} is over the budget of {budget.cls}: the layout jumps while loading"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_page_weight_within_budget(self, weight: dict, budget: PageWeightBudget) -> None:
        self._logger.info(
            f"Checking the budget: {budget.total_kb} KB in all, {budget.script_kb} KB of scripts, {budget.requests} requests."
        )
        try:
            assert weight["total_kb"] <= budget.total_kb, f"The page loads {weight['total_kb']} KB, the budget is {budget.total_kb} KB"
            assert weight["script_kb"] <= budget.script_kb, (
                f"The page loads {weight['script_kb']} KB of scripts, the budget is {budget.script_kb} KB"
            )
            assert weight["requests"] <= budget.requests, f"The page sends {weight['requests']} requests, the budget is {budget.requests}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_3d_core_rests_off_screen(self, draws: dict) -> None:
        """The core draws while it is on screen and stops once it is scrolled away: no work nobody sees."""
        self._logger.info(f"Checking the 3D core: {draws['on_screen']} draws/s on screen, {draws['off_screen']} off screen.")
        try:
            assert draws["on_screen"] > 0, "The 3D core drew nothing while on screen (does this browser have WebGL?)"
            assert draws["off_screen"] == 0, f"The 3D core keeps drawing off screen: {draws['off_screen']} drawing calls per second"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
