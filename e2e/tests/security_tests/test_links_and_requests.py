import pytest

from pages.home_page import HomePage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses

pytestmark = pytest.mark.security

PAGES = load_page_addresses()
SITE_PAGES = [
    pytest.param(PAGES["home"], id="home"),
    pytest.param(PAGES["learning-log"], id="learning-log"),
    pytest.param(PAGES["report"], id="report"),
    pytest.param(PAGES["accessibility"], id="accessibility"),
    pytest.param(PAGES["privacy"], id="privacy"),
    pytest.param(PAGES["tech"], id="tech"),
    pytest.param(PAGES["ai"], id="ai"),
]


@pytest.mark.desktop_only
@pytest.mark.parametrize("address", SITE_PAGES)
def test_new_tab_links_cannot_reach_back(site_test_page, address):
    """Every link that opens a new tab carries rel="noopener noreferrer"."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page(address)
    layout.check_new_tab_links_are_protected()


@pytest.mark.reduced_motion
@pytest.mark.parametrize("address", SITE_PAGES)
def test_page_loads_nothing_from_other_servers(site_test_page, site_url, address):
    """The page loads nothing from other servers: no trackers, CDNs or external fonts."""
    layout = SiteLayoutPage(site_test_page)
    requests = layout.start_recording_requests()
    layout.open_page(address)
    layout.scroll_through_the_page()
    layout.check_requests_stay_on_site(requests, site_url)


@pytest.mark.desktop_only
def test_e_mail_is_not_written_in_page_sources(site_test_page, site_controller):
    """The contact e-mail shown on the page is not written whole in its HTML or scripts (bots cannot harvest it)."""
    home = HomePage(site_test_page)
    home.open()
    e_mail = home.get_contact_e_mail()
    sources = site_controller.get_page_sources(PAGES["home"])
    site_controller.check_text_is_not_in_sources(e_mail, sources)
