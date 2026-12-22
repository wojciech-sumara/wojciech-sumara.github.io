import logging

from playwright.sync_api import Page
from pytest_playwright_axe import OPTIONS_WCAG_22AA, Axe

# issues that fail the test; "moderate" and "minor" ones are logged as warnings (and are in the axe report)
BLOCKING_IMPACTS = ("critical", "serious")


class AccessibilityPage:
    """An axe-core scan of the page that is open (WCAG 2.2 A and AA rules plus axe best practices)."""

    def __init__(self, page: Page, axe: Axe):
        self.page = page
        self._logger = logging.getLogger("AccessibilityPage")
        self._axe = axe

    # ------------------------------------ internal helper utilities ------------------------------------
    @staticmethod
    def _describe(violation: dict) -> str:
        targets = [", ".join(node.get("target", [])) for node in violation.get("nodes", [])][:5]
        return f"[{violation.get('impact')}] {violation.get('id')}: {violation.get('help')} ({len(violation.get('nodes', []))}x: {targets})"

    # ------------------------------------ assertions ------------------------------------
    def check_no_serious_accessibility_issues(self, report_name: str) -> None:
        """No critical or serious issue; an HTML and a JSON report land in axe-reports/ when axe finds anything."""
        self._logger.info(f"Scanning '{self.page.url}' with axe-core (WCAG 2.2 AA).")
        results = self._axe.run(self.page, filename=report_name, options=OPTIONS_WCAG_22AA, report_on_violation_only=True)
        violations = results.get("violations", [])
        blocking = [violation for violation in violations if violation.get("impact") in BLOCKING_IMPACTS]
        for violation in violations:
            if violation not in blocking:
                self._logger.warning(f"Accessibility issue (not blocking): {self._describe(violation)}")
        self._logger.info(f"axe-core: {len(results.get('passes', []))} rule(s) passed, {len(violations)} violated.")
        try:
            assert not blocking, "Serious accessibility issues:\n" + "\n".join(self._describe(violation) for violation in blocking)
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
