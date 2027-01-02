import pytest

from pages.home_page import HomePage
from pages.privacy_page import PrivacyPage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses, load_site_data

pytestmark = pytest.mark.ui

SITE = load_site_data()
PAGES = load_page_addresses()


@pytest.mark.cross_browser
@pytest.mark.parametrize("lang", ["en", "pl"])
def test_privacy_notice_opens_from_contact_form(site_test_page, lang):
    """The link under the contact form opens the privacy notice, with all its parts, in the language chosen on the site."""
    home = HomePage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    privacy = PrivacyPage(site_test_page)
    home.open()
    layout.switch_language(lang)
    home.follow_privacy_link_under_contact_form()
    privacy.check_notice_is_shown(SITE["privacy"]["title"][lang], SITE["privacy"]["parts"])


@pytest.mark.desktop_only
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
def test_footer_links_privacy_notice_and_accessibility_statement(site_test_page, address):
    """The footer of every page links the privacy notice and the accessibility statement."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page(address)
    layout.check_footer_links(SITE["footer_links"])


def test_footer_link_opens_privacy_notice(site_test_page):
    """The "Privacy notice" link in the footer opens the notice."""
    layout = SiteLayoutPage(site_test_page)
    privacy = PrivacyPage(site_test_page)
    layout.open_page(PAGES["learning-log"])
    layout.follow_footer_link("privacy/")
    privacy.check_notice_is_shown(SITE["privacy"]["title"]["en"], SITE["privacy"]["parts"])
