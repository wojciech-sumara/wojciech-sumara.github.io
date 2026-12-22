import pytest

from test_data.data_loader import load_page_addresses, load_site_data

pytestmark = pytest.mark.api

SITE = load_site_data()
PAGES = load_page_addresses()
SEARCHABLE_PAGES = [PAGES[page_id] for page_id in SITE["searchable_pages"]]


@pytest.mark.parametrize("address", [pytest.param(PAGES[page_id], id=page_id) for page_id in SITE["searchable_pages"]])
def test_page_has_search_and_preview_tags(site_controller, production_url, address):
    """The page has a title, a description, its canonical address, link preview tags and its Polish version."""
    site_controller.check_page_has_search_and_preview_tags(address, production_url)


def test_robots_txt_allows_crawling(site_controller, production_url):
    """robots.txt lets search engines in and points them to the sitemap."""
    site_controller.check_robots_txt_allows_crawling("robots.txt", production_url)


def test_sitemap_lists_every_page(site_controller, production_url):
    """The sitemap lists every page, and every address in it works."""
    addresses = site_controller.get_sitemap_addresses()
    site_controller.check_sitemap_lists_pages(addresses, production_url, SEARCHABLE_PAGES)


def test_home_page_describes_its_owner(site_controller, production_url):
    """The home page tells search engines who the site is about (schema.org Person)."""
    site_controller.check_person_structured_data(PAGES["home"], SITE["owner_name"], production_url)
