import pytest

from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_site_data

pytestmark = pytest.mark.ui

SITE = load_site_data()


@pytest.mark.desktop_only
def test_target_lock_surrounds_hovered_link(site_test_page):
    """With a mouse, HUD brackets lock onto the link under the pointer."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page("./")
    layout.hover_menu_link("projects")
    layout.check_target_lock_surrounds_menu_link("projects")


def test_click_sends_sonar_ping(site_test_page):
    """A click or a tap sends out a sonar ping that fades away."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page("./")
    layout.start_recording_sonar_pings()
    layout.click_empty_space()
    layout.check_sonar_ping_spreads_and_fades()


@pytest.mark.desktop_only
def test_tab_title_calls_the_visitor_back(site_test_page):
    """On another tab the title says "Signal lost"; back on the tab it greets the visitor, then returns."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page("./")
    title = layout.get_tab_title()
    layout.record_tab_titles()
    layout.switch_to_another_tab()
    layout.come_back_to_tab()
    layout.check_tab_titles_were([SITE["tab_titles"]["away"], SITE["tab_titles"]["back"], title])
