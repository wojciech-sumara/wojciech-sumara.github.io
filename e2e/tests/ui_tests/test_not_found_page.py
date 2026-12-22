import pytest

from pages.not_found_page import NotFoundPage
from test_data.data_loader import load_page_addresses

pytestmark = [pytest.mark.ui, pytest.mark.expects_not_found]

PAGES = load_page_addresses()


@pytest.mark.cross_browser
def test_missing_address_shows_signal_lost(site_test_page, site_url):
    """A missing address shows the "Signal lost" page, the requested path and a way back home."""
    lost = NotFoundPage(site_test_page)
    lost.open_missing_address(PAGES["404"])
    lost.check_signal_lost_is_shown(PAGES["404"])
    lost.go_home()
    lost.check_home_link_leads_to_home_page(site_url)
