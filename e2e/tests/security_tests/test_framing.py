"""
Clickjacking: another site could show this one in an invisible frame, under a decoy button, and trick a visitor into
clicking it. The usual defence is an HTTP header (X-Frame-Options or frame-ancestors), which GitHub Pages cannot send,
so every page guards itself before its first paint (public/frame-guard.js).
"""

from urllib.parse import urljoin

import pytest

from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses, load_site_data

pytestmark = pytest.mark.security

PAGES = load_page_addresses()
FRAME_GUARD = load_site_data()["frame_guard"]


@pytest.mark.cross_browser
@pytest.mark.parametrize(
    "address",
    [
        pytest.param(PAGES["home"], id="home"),
        pytest.param(PAGES["privacy"], id="privacy"),
    ],
)
def test_page_in_frame_of_another_site_shows_only_a_link(site_test_page, site_url, address):
    """Inside a frame of another site the page hides everything and shows only a link that opens it in its own tab."""
    layout = SiteLayoutPage(site_test_page)
    url = urljoin(site_url, address)
    layout.open_inside_frame_of_another_site(url)
    layout.check_framed_page_shows_only_its_guard(url, FRAME_GUARD["title"], FRAME_GUARD["link"])
