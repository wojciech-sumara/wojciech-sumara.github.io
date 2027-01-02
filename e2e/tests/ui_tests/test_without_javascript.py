"""
The site without JavaScript (turned off, blocked, or a script that failed to load): the pages are written while
building, so the home page, the accessibility statement, the privacy notice, "Under the hood" and the AI page can be
read, and the contact form is sent by the browser itself. The learning log and the test report need JavaScript and say so.
"""

import pytest

from pages.accessibility_statement_page import AccessibilityStatementPage
from pages.ai_page import AiPage
from pages.home_page import HomePage
from pages.privacy_page import PrivacyPage
from pages.site_layout_page import SiteLayoutPage
from pages.tech_page import TechPage
from test_data.data_loader import load_page_addresses, load_site_data

pytestmark = [pytest.mark.ui, pytest.mark.javascript_disabled]

SITE = load_site_data()
PAGES = load_page_addresses()
WITHOUT_JAVASCRIPT = SITE["without_javascript"]


@pytest.mark.cross_browser
def test_home_page_can_be_read_without_javascript(site_test_page):
    """Without JavaScript the home page shows the name and every section at once, its terminal says it needs JavaScript, and the language switch is hidden."""
    home = HomePage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    home.open()
    home.check_hero_shows_name(SITE["owner_name"])
    home.check_sections_are_in_page(SITE["home_sections"])
    layout.check_nothing_waits_to_be_revealed()
    home.check_terminal_says_it_needs_javascript(WITHOUT_JAVASCRIPT["terminal"])
    layout.check_language_switch_is_hidden()
    layout.check_footer_links(SITE["footer_links"])


@pytest.mark.cross_browser
def test_contact_form_is_sent_without_javascript(site_test_page):
    """Without JavaScript the browser sends the contact form to Formspree by itself, every field required; the e-mail address, put together by the script, is not in the page."""
    home = HomePage(site_test_page)
    home.open()
    home.check_contact_form_sends_without_javascript(WITHOUT_JAVASCRIPT["contact_form_action"])


def test_privacy_notice_can_be_read_without_javascript(site_test_page):
    """The privacy notice is written into its page: without JavaScript it shows all its parts."""
    privacy = PrivacyPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    privacy.open()
    privacy.check_notice_is_shown(SITE["privacy"]["title"]["en"], SITE["privacy"]["parts"])
    layout.check_nothing_waits_to_be_revealed()


def test_accessibility_statement_can_be_read_without_javascript(site_test_page):
    """The accessibility statement is written into its page: without JavaScript it shows all its parts."""
    statement = AccessibilityStatementPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    statement.open()
    statement.check_statement_is_shown()
    layout.check_nothing_waits_to_be_revealed()


def test_tech_page_can_be_read_without_javascript(site_test_page):
    """Without JavaScript "Under the hood" shows all its parts at once, and CSS draws its pipeline diagram and its core."""
    tech = TechPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    tech.open()
    tech.check_page_is_shown(SITE["tech"]["title"]["en"], SITE["tech"]["parts"])
    tech.check_pipeline_needs_no_javascript(SITE["tech"]["pipeline_stages"]["en"])
    tech.check_core_needs_no_javascript()
    layout.check_nothing_waits_to_be_revealed()


def test_ai_page_can_be_read_without_javascript(site_test_page):
    """Without JavaScript the AI page shows all its parts at once: a still picture of the network, the whole timeline and the agent's task; what needs scripts is hidden."""
    ai = AiPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    ai.open()
    ai.check_page_is_shown(SITE["ai"]["title"]["en"], SITE["ai"]["parts"])
    ai.check_readable_without_javascript(SITE["ai"]["agent_lines"])
    layout.check_nothing_waits_to_be_revealed()


@pytest.mark.parametrize(
    "address",
    [
        pytest.param(PAGES["learning-log"], id="learning-log"),
        pytest.param(PAGES["report"], id="report"),
    ],
)
def test_page_that_needs_javascript_says_so(site_test_page, address):
    """The learning log and the test report need JavaScript: without it they say so and link to the home page."""
    layout = SiteLayoutPage(site_test_page)
    layout.open_page(address)
    layout.check_page_says_it_needs_javascript(WITHOUT_JAVASCRIPT["page_note"])
