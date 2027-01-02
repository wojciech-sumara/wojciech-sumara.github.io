import pytest

from pages.report_page import ReportPage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_long_report_sample, load_page_addresses

pytestmark = pytest.mark.ui

PAGES = load_page_addresses()
LONG_REPORT_SAMPLE = load_long_report_sample()


@pytest.mark.cross_browser
@pytest.mark.reduced_motion
@pytest.mark.parametrize(
    "address",
    [
        pytest.param(PAGES["home"], id="home"),
        pytest.param(PAGES["learning-log"], id="learning-log"),
        pytest.param(PAGES["report"], id="report"),
        pytest.param(PAGES["accessibility"], id="accessibility"),
        pytest.param(PAGES["privacy"], id="privacy"),
        pytest.param(PAGES["tech"], id="tech"),
        pytest.param(PAGES["ai"], id="ai"),
    ],
)
def test_page_ends_with_its_footer(site_test_page, address):
    """Nothing scrolls below the footer of the page, also with a long test run in the report."""
    report = ReportPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    report.serve_results(LONG_REPORT_SAMPLE)
    layout.open_page(address)
    layout.scroll_through_the_page()
    layout.check_page_ends_with_footer()
