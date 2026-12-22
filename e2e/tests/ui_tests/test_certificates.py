import pytest

from pages.certificates_page import CertificatesPage
from pages.home_page import HomePage

pytestmark = pytest.mark.ui


@pytest.mark.cross_browser
def test_certificate_preview_opens_and_pages_through(site_test_page):
    """The certificate preview opens from its card, shows the next certificate and closes with its button."""
    home = HomePage(site_test_page)
    certificates = CertificatesPage(site_test_page)
    home.open()
    first = certificates.open_preview(0)
    certificates.check_preview_shows(first, 1)
    second = certificates.get_card_title(1)
    certificates.show_next()
    certificates.check_preview_shows(second, 2)
    certificates.close_with_button()
    certificates.check_preview_closed_and_focus_returned(0)


@pytest.mark.cross_browser
def test_certificate_preview_closes_with_escape(site_test_page):
    """Escape closes the certificate preview and puts the focus back on the button that opened it."""
    home = HomePage(site_test_page)
    certificates = CertificatesPage(site_test_page)
    home.open()
    title = certificates.open_preview(1)
    certificates.check_preview_shows(title, 2)
    certificates.close_with_escape()
    certificates.check_preview_closed_and_focus_returned(1)
