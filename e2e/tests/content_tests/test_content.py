"""
Not part of the default run: it fails until the site's content is filled in. Run it before publishing:
python -m pytest -m content
"""

import pytest

from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses

pytestmark = [pytest.mark.content, pytest.mark.desktop_only]

PAGES = load_page_addresses()


@pytest.mark.parametrize(
    "address",
    [
        pytest.param(PAGES["home"], id="home"),
        pytest.param(PAGES["learning-log"], id="learning-log"),
        pytest.param(PAGES["accessibility"], id="accessibility"),
        pytest.param(PAGES["privacy"], id="privacy"),
        pytest.param(PAGES["tech"], id="tech"),
        pytest.param(PAGES["ai"], id="ai"),
    ],
)
def test_no_placeholders_left(site_test_page, address):
    """The page has no placeholders left: no [text in brackets] and no example links, in English or Polish."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page(address)
    layout.check_no_placeholders_left()
