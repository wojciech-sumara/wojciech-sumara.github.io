import pytest

from test_data.data_loader import load_page_addresses, load_site_data

pytestmark = pytest.mark.api

PAGES = load_page_addresses()
REPORT_DATA = "report/results.json"
VOICE_LINES = load_site_data()["core"]["voice_lines"]


@pytest.mark.smoke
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
    ],
)
def test_page_is_served_as_html(site_controller, address):
    """The page answers 200 with an HTML document that has a title."""
    site_controller.check_page_is_served_as_html(address)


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
        pytest.param("404.html", id="404"),
    ],
)
def test_page_links_site_icons(site_controller, address):
    """The page links the site's icons (browser tab, bookmarks, phone home screen) and its web manifest, and each is published."""
    site_controller.check_page_links_icons(address)


def test_icons_are_valid(site_controller):
    """The icons are what they claim: an ICO of 16, 32 and 48 px, an SVG, an opaque 180×180 Apple touch icon, and a web manifest with 192 and 512 px icons."""
    site_controller.check_icons_and_manifest(PAGES["home"])


def test_missing_address_answers_404(site_controller):
    """An address that does not exist answers with the 404 status."""
    site_controller.check_missing_address_answers_404(PAGES["404"])


def test_link_preview_image_matches_declared_size(site_controller):
    """The link preview image (og:image) is a JPEG of the size the page declares."""
    preview = site_controller.get_link_preview(PAGES["home"])
    site_controller.check_link_preview_image_matches_declared_size(preview)


@pytest.mark.parametrize("lang", ["en", "pl"])
def test_core_voice_line_is_published(site_controller, lang):
    """The voice line the core speaks after activation is published as an MP3 file, in English and in Polish."""
    site_controller.check_voice_line_is_mp3(VOICE_LINES[lang])


def test_report_data_is_valid_json(site_controller):
    """The data of the test report page (report/results.json) is valid JSON."""
    site_controller.check_report_data_is_valid_json(REPORT_DATA)
