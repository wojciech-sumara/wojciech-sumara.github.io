"""
Defence in depth: even if text from a visitor ever became HTML, the Content Security Policy keeps the browser
from running it. The referrer policy keeps the pages' addresses from other sites, and a guard script stands in for
the frame-ancestors header GitHub Pages cannot send. security.txt tells security researchers how to report a
vulnerability (RFC 9116).
"""

import pytest

from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses

pytestmark = pytest.mark.security

PAGES = load_page_addresses()
SECURITY_TXT = ".well-known/security.txt"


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
def test_page_declares_content_security_policy(site_controller, address):
    """The page declares a Content Security Policy: its own scripts only, no inline code or eval, no plugins."""
    site_controller.check_content_security_policy(address)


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
def test_page_guards_referrer_and_framing(site_controller, address):
    """The page sends other sites only its own address (referrer policy), and its first script guards it against being framed."""
    site_controller.check_page_guards_referrer_and_framing(address)


@pytest.mark.desktop_only
@pytest.mark.expects_csp_violation
def test_injected_script_is_blocked(site_test_page):
    """Code injected into the page (an inline handler and an inline script) is refused by the policy."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page("./")
    result = layout.inject_inline_code()
    layout.check_injected_code_was_blocked(result)


def test_security_txt_says_how_to_report_vulnerabilities(site_controller, production_url):
    """security.txt says how to report a vulnerability, and is valid for less than a year."""
    site_controller.check_security_txt(SECURITY_TXT, production_url)
