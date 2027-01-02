import pytest

from pages.home_page import HomePage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_site_data

pytestmark = pytest.mark.ui

SITE = load_site_data()


@pytest.mark.cross_browser
@pytest.mark.smoke
def test_menu_links_lead_to_sections(site_test_page):
    """Every link of the menu leads to a section of the home page."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page("./")
    layout.open_menu()
    layout.check_menu_links_lead_to_sections(SITE["menu_sections"])


@pytest.mark.cross_browser
def test_more_menu_lists_subpages(site_test_page):
    """The "More" menu lists the subpages: the learning log, AI, the test report, under the hood and the accessibility statement."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page("./")
    layout.open_more_menu()
    layout.check_more_menu_lists(SITE["subpages"])


@pytest.mark.cross_browser
@pytest.mark.smoke
def test_language_switch_stays_after_reload(site_test_page):
    """Switching to Polish changes the texts and stays after reloading the page."""
    home = HomePage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    home.open()
    layout.switch_language("pl")
    layout.check_language("pl")
    layout.check_texts(SITE["polish_texts"])
    home.reload()
    layout.check_language("pl")
    layout.check_texts(SITE["polish_texts"])


@pytest.mark.cross_browser
def test_polish_link_opens_polish_version(site_test_page):
    """A link with ?lang=pl opens the site in Polish."""
    home = HomePage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    home.open(lang="pl")
    layout.check_language("pl")
    layout.check_texts(SITE["polish_texts"])
