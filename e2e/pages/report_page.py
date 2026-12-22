import json
import logging
import re

from playwright.sync_api import Page, Route, expect

from helpers.helpers import scroll_to_middle

# texts of the status line by the state of the run (texts.ts: report.*)
STATUS_TEXT = {
    "failed": "Some tests failed",
    "ok-ci": "All tests passed · site deployed",
    "ok-local": "All tests passed · local run",
}


class ReportPage:
    """The test report page (report/): the results of the run that built the site, read from report/results.json."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("ReportPage")
        self._status = page.locator(".report-status")
        self._score = page.locator(".report-tiles .stat__value").first
        self._rows = page.locator(".matrix tbody tr")
        self._areas = page.locator(".matrix-area")
        self._log_lines = page.locator(".report-log__line")
        self._pipeline_steps = page.locator(".pipeline__step")
        self._performance_cards = page.locator("[data-perf-page]")
        self._core_card = page.locator("[data-perf-core]")

    # ------------------------------------ internal helper utilities ------------------------------------
    @staticmethod
    def _measured(results: dict, name: str) -> list[dict]:
        """The tests of a run that measured something of this kind (web_vitals, page_weight, core_draws)."""
        return [test for test in results["tests"] if name in test.get("measured", {})]

    @staticmethod
    def _areas_of(results: dict) -> dict[str, list[tuple[str, str]]]:
        """The kinds of test of a run (ui, security …) with their rows: one per test and parameter."""
        areas: dict[str, list[tuple[str, str]]] = {}
        for test in results["tests"]:
            rows = areas.setdefault(test.get("area", "ui"), [])
            if (row := (test["title"], test.get("variant", ""))) not in rows:
                rows.append(row)
        return areas

    def _performance_card(self, page_id: str):
        return self.page.locator(f'[data-perf-page="{page_id}"]')

    def _area(self, area: str):
        return self.page.locator(f'.matrix-area[data-area="{area}"]')

    def _area_button(self, area: str):
        return self._area(area).locator("[data-area-toggle]")

    # ------------------------------------ actions ------------------------------------
    def serve_results(self, results: dict) -> None:
        """The page gets these results instead of report/results.json (set before opening the page)."""
        self._logger.info(f"Serving made-up results: {results.get('totals') or 'pending'}.")

        def _fulfill(route: Route) -> None:
            route.fulfill(status=200, content_type="application/json", body=json.dumps(results))

        self.page.route(re.compile(r"/report/results\.json(\?|$)"), _fulfill)

    def open(self) -> None:
        self._logger.info("Opening the test report page.")
        self.page.goto("report/")
        self.page.wait_for_load_state("load")

    def toggle_result_area(self, area: str) -> None:
        """Opens (or folds) the results of one kind of test, e.g. 'security'."""
        self._logger.info(f"Clicking the results of the area '{area}'.")
        self._area_button(area).click()

    def open_all_result_areas(self, results: dict) -> None:
        for area in self._areas_of(results):
            self.toggle_result_area(area)

    # ------------------------------------ assertions ------------------------------------
    def check_results_are_shown(self, results: dict) -> None:
        """The status, the score (passed / all) and one row per test (with its parameter), grouped by area."""
        totals = results["totals"]
        state = "failed" if totals["failed"] else ("ok-ci" if results.get("ci") else "ok-local")
        score = f"{totals['passed'] + totals.get('flaky', 0)}/{totals['total']}"
        areas = self._areas_of(results)
        rows = [row for area_rows in areas.values() for row in area_rows]
        self._logger.info(f"Checking the report: '{STATUS_TEXT[state]}', {score}, {len(rows)} row(s) in {len(areas)} area(s).")
        try:
            expect(self._status).to_have_text(re.compile(rf"^\s*{re.escape(STATUS_TEXT[state])}\s*$", re.IGNORECASE), use_inner_text=True)
            expect(self._score).to_have_text(score)
            expect(self._rows).to_have_count(len(rows))
            expect(self._areas).to_have_count(len(areas))
            for row, (title, variant) in zip(self._rows.all(), rows, strict=True):
                expect(row).to_contain_text(title)
                if variant:
                    expect(row).to_contain_text(variant)
            # the console log: the command, the summary and one line per test result
            expect(self._log_lines).to_have_count(len(results["tests"]) + 3)
        except AssertionError as e:
            self._logger.error(f"The report page does not show the results: {e}")
            raise

    def check_performance_is_shown(self, results: dict) -> None:
        """One card per measured page with its LCP and CLS on every device and its weight; the 3D core on its own.
        Each card is scrolled into view first: its numbers count up when it appears."""
        vitals, weights, core = (self._measured(results, name) for name in ("web_vitals", "page_weight", "core_draws"))
        pages = list(dict.fromkeys(test["variant"] for test in vitals + weights))
        self._logger.info(f"Checking the performance panel: pages {pages}, the 3D core on {len(core)} device(s).")
        try:
            expect(self._performance_cards).to_have_count(len(pages))
            for test in vitals + weights:
                card = self._performance_card(test["variant"])
                scroll_to_middle(card)
                measured = test["measured"]
                if "web_vitals" in measured:
                    expect(card).to_contain_text(re.compile(rf"\b{measured['web_vitals']['lcp_ms']}\s*ms\b"))
                    expect(card).to_contain_text(f"{measured['web_vitals']['cls']:.3f}")
                if "page_weight" in measured:
                    expect(card).to_contain_text(re.compile(rf"\b{measured['page_weight']['total_kb']}\s*KB\b"))
            scroll_to_middle(self._core_card)
            for test in core:
                expect(self._core_card).to_contain_text(str(test["measured"]["core_draws"]["on_screen"]))
        except AssertionError as e:
            self._logger.error(f"The report page does not show the measured performance: {e}")
            raise

    def check_result_areas_are_folded(self, results: dict) -> None:
        """Every kind of test shows its name and score (passed / all) with its results folded away."""
        areas = self._areas_of(results)
        self._logger.info(f"Checking that the results of {list(areas)} are folded.")
        try:
            expect(self._areas).to_have_count(len(areas))
            for area in areas:
                tests = [test for test in results["tests"] if test.get("area", "ui") == area]
                passed = sum(test["status"] in ("passed", "flaky") for test in tests)
                expect(self._area_button(area)).to_have_attribute("aria-expanded", "false")
                expect(self._area_button(area)).to_contain_text(f"{passed}/{len(tests)}")
                for row in self._area(area).locator("tbody tr").all():
                    expect(row).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The results are not folded: {e}")
            raise

    def check_result_area_is_open(self, results: dict, area: str) -> None:
        """The results of this kind of test are shown, one row per test; the other kinds stay folded."""
        areas = self._areas_of(results)
        self._logger.info(f"Checking that the results of '{area}' are open: {len(areas[area])} row(s).")
        try:
            expect(self._area_button(area)).to_have_attribute("aria-expanded", "true")
            rows = self._area(area).locator("tbody tr")
            expect(rows).to_have_count(len(areas[area]))
            for row, (title, _variant) in zip(rows.all(), areas[area], strict=True):
                expect(row).to_be_visible()
                expect(row).to_contain_text(title)
            for other in areas.keys() - {area}:
                expect(self._area_button(other)).to_have_attribute("aria-expanded", "false")
                expect(self._area(other).locator("tbody tr").first).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The results of '{area}' are not open: {e}")
            raise

    def check_no_report_yet_is_explained(self) -> None:
        self._logger.info("Checking the message about a missing report.")
        try:
            expect(self._status).to_have_class(re.compile(r"\breport-status--pending\b"))
            expect(self._status).to_contain_text("No report yet")
            expect(self._rows).to_have_count(0)
            expect(self._pipeline_steps).to_have_count(5)
        except AssertionError as e:
            self._logger.error(f"The report page does not explain the missing report: {e}")
            raise
