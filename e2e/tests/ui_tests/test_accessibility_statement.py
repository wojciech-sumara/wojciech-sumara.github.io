import pytest

from pages.accessibility_statement_page import AccessibilityStatementPage
from pages.report_page import ReportPage
from test_data.data_loader import load_report_sample

pytestmark = pytest.mark.ui

REPORT_SAMPLE = load_report_sample()


def test_statement_shows_latest_accessibility_checks(site_test_page):
    """The accessibility statement shows how many automated accessibility scans the published version passed."""
    report = ReportPage(site_test_page)
    statement = AccessibilityStatementPage(site_test_page)
    report.serve_results(REPORT_SAMPLE)
    statement.open()
    statement.check_latest_checks_are_shown(REPORT_SAMPLE)
