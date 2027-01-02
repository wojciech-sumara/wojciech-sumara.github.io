import pytest

from pages.accessibility_page import AccessibilityPage
from pages.certificates_page import CertificatesPage
from pages.core_page import CorePage
from pages.home_page import HomePage
from pages.report_page import ReportPage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses, load_report_sample, load_site_data

pytestmark = [pytest.mark.accessibility, pytest.mark.reduced_motion]

PAGES = load_page_addresses()
PANEL = load_site_data()["core"]["menu_panel"]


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
        pytest.param(PAGES["404"], id="404", marks=pytest.mark.expects_not_found),
    ],
)
def test_page_has_no_serious_accessibility_issues(site_test_page, axe, axe_report_name, address):
    """The page has no serious accessibility issues (axe-core, WCAG 2.2 AA)."""
    layout = SiteLayoutPage(site_test_page)
    accessibility = AccessibilityPage(site_test_page, axe)
    layout.open_page(address)
    layout.scroll_through_the_page()
    accessibility.check_no_serious_accessibility_issues(axe_report_name)


def test_certificate_preview_has_no_serious_accessibility_issues(site_test_page, axe, axe_report_name):
    """The open certificate preview has no serious accessibility issues (axe-core, WCAG 2.2 AA)."""
    home = HomePage(site_test_page)
    certificates = CertificatesPage(site_test_page)
    accessibility = AccessibilityPage(site_test_page, axe)
    home.open()
    title = certificates.open_preview(0)
    certificates.check_preview_shows(title, 1)
    accessibility.check_no_serious_accessibility_issues(axe_report_name)


@pytest.mark.desktop_only
def test_active_core_with_open_menu_has_no_serious_accessibility_issues(site_test_page, axe, axe_report_name):
    """The active core with its menu and an open panel has no serious accessibility issues (axe-core, WCAG 2.2 AA)."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    accessibility = AccessibilityPage(site_test_page, axe)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.point_at_menu_tile(PANEL["href"])
    core.check_menu_panel_shows(PANEL["title"]["en"])
    accessibility.check_no_serious_accessibility_issues(axe_report_name)


def test_report_with_open_results_has_no_serious_accessibility_issues(site_test_page, axe, axe_report_name):
    """The test report with its results by device open has no serious accessibility issues (axe-core, WCAG 2.2 AA)."""
    results = load_report_sample()
    report = ReportPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    accessibility = AccessibilityPage(site_test_page, axe)
    report.serve_results(results)
    report.open()
    report.open_all_result_areas(results)
    layout.scroll_through_the_page()
    accessibility.check_no_serious_accessibility_issues(axe_report_name)
