import logging

from playwright.sync_api import Page, expect


class AccessibilityStatementPage:
    """The accessibility statement (accessibility/): the latest automated accessibility checks, then the statement."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("AccessibilityStatementPage")
        self._checks_score = page.locator("[data-a11y-score]")
        self._checks_meta = page.locator("[data-a11y-meta]")
        self._parts = page.locator(".statement__part")

    # ------------------------------------ actions ------------------------------------
    def open(self) -> None:
        self._logger.info("Opening the accessibility statement.")
        self.page.goto("accessibility/")
        self.page.wait_for_load_state("load")

    # ------------------------------------ assertions ------------------------------------
    def check_statement_is_shown(self) -> None:
        """The statement is there: its parts, each with a heading (the panel of the latest checks aside)."""
        self._logger.info("Checking that the accessibility statement is shown.")
        try:
            expect(self._parts).not_to_have_count(0)
            expect(self._parts.first).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"The accessibility statement is not shown: {e}")
            raise

    def check_latest_checks_are_shown(self, results: dict) -> None:
        """The panel shows how many accessibility scans of the run passed, and on which devices they ran."""
        scans = [test for test in results["tests"] if test.get("area") == "accessibility"]
        passed = sum(1 for test in scans if test["status"] in ("passed", "flaky"))
        devices = [project["name"] for project in results["projects"]]
        self._logger.info(f"Checking the latest accessibility checks: {passed}/{len(scans)} on {devices}.")
        try:
            expect(self._checks_score).to_have_text(f"{passed}/{len(scans)}")
            for device in devices:
                expect(self._checks_meta).to_contain_text(device)
            expect(self._parts).not_to_have_count(0)
        except AssertionError as e:
            self._logger.error(f"The accessibility statement does not show the latest checks: {e}")
            raise
