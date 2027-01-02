"""
Lab measurements in a headless browser, against the budgets in config/performance.yaml. They catch a change that
makes the site heavier or slower; they do not replace measurements on real devices.
"""

import pytest

from config.config_loader import load_performance_budgets
from pages.home_page import HomePage
from pages.performance_page import PerformancePage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses

pytestmark = pytest.mark.performance

PAGES = load_page_addresses()
BUDGETS = load_performance_budgets()
VITALS_PAGES = [
    pytest.param(PAGES["home"], id="home"),
    pytest.param(PAGES["learning-log"], id="learning-log"),
    pytest.param(PAGES["report"], id="report"),
    pytest.param(PAGES["accessibility"], id="accessibility"),
    pytest.param(PAGES["tech"], id="tech"),
    pytest.param(PAGES["ai"], id="ai"),
]
WEIGHT_PAGES = [
    pytest.param(PAGES["home"], BUDGETS.page_weight["home"], id="home"),
    pytest.param(PAGES["learning-log"], BUDGETS.page_weight["learning-log"], id="learning-log"),
    pytest.param(PAGES["report"], BUDGETS.page_weight["report"], id="report"),
    pytest.param(PAGES["accessibility"], BUDGETS.page_weight["accessibility"], id="accessibility"),
    pytest.param(PAGES["tech"], BUDGETS.page_weight["tech"], id="tech"),
    pytest.param(PAGES["ai"], BUDGETS.page_weight["ai"], id="ai"),
]


@pytest.mark.parametrize("address", VITALS_PAGES)
def test_page_meets_core_web_vitals(site_test_page, record_measurement, address):
    """The page shows its main content quickly and its layout does not jump (LCP and CLS within budget)."""
    layout = SiteLayoutPage(site_test_page)
    performance = PerformancePage(site_test_page)
    layout.open_page(address)
    vitals = performance.get_web_vitals()
    record_measurement("web_vitals", vitals)
    performance.check_web_vitals_within_budget(vitals, BUDGETS.web_vitals)


@pytest.mark.desktop_only
@pytest.mark.reduced_motion
@pytest.mark.parametrize(("address", "weight_budget"), WEIGHT_PAGES)
def test_page_stays_within_weight_budget(site_test_page, record_measurement, address, weight_budget):
    """Everything the page loads, scrolled to the end, stays within its size and request budget."""
    layout = SiteLayoutPage(site_test_page)
    performance = PerformancePage(site_test_page)
    layout.open_page(address)
    layout.scroll_through_the_page()
    weight = performance.get_page_weight()
    record_measurement("page_weight", weight)
    performance.check_page_weight_within_budget(weight, weight_budget)


def test_3d_core_rests_when_out_of_view(site_test_page, record_measurement):
    """The 3D core draws only while it is on screen: scrolled away, it stops and leaves the processor alone."""
    home = HomePage(site_test_page)
    performance = PerformancePage(site_test_page)
    performance.start_counting_3d_draws()
    home.open()
    home.check_3d_core_started()
    on_screen = performance.get_3d_draws_per_second()
    home.scroll_to_section("contact")
    off_screen = performance.get_3d_draws_per_second()
    draws = {"on_screen": on_screen, "off_screen": off_screen}
    record_measurement("core_draws", draws)
    performance.check_3d_core_rests_off_screen(draws)
