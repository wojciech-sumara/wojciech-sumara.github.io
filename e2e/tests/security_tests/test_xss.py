"""
Text from a visitor never runs as code. Each payload would open a dialog, load a file or add an element if the
page treated it as HTML; a dialog or a failed request fails the test on its own (helpers/bad_responses.py).
"""

import pytest

from pages.home_page import HomePage
from pages.learning_log_page import LearningLogPage
from pages.not_found_page import NotFoundPage
from pages.terminal_page import TerminalPage
from test_data.data_loader import load_xss_payloads

pytestmark = [pytest.mark.security, pytest.mark.desktop_only, pytest.mark.reduced_motion]

PAYLOADS = load_xss_payloads()


@pytest.mark.parametrize("payload", list(PAYLOADS.values()), ids=list(PAYLOADS))
def test_terminal_prints_typed_html_as_text(site_test_page, payload):
    """The terminal prints HTML typed by a visitor as text: it does not run it."""
    home = HomePage(site_test_page)
    terminal = TerminalPage(site_test_page)
    home.open()
    terminal.scroll_to_terminal()
    terminal.wait_for_prompt()
    terminal.run_command(payload)
    terminal.check_typed_text_is_printed_as_text(payload)


@pytest.mark.expects_not_found
@pytest.mark.parametrize("payload", list(PAYLOADS.values()), ids=list(PAYLOADS))
def test_not_found_page_prints_address_as_text(site_test_page, payload):
    """The 404 page writes HTML from the address back as text: it does not run it."""
    lost = NotFoundPage(site_test_page)
    lost.open_missing_address(payload)
    lost.check_requested_address_is_printed_as_text(payload)


def test_notes_contain_no_active_html(site_test_page):
    """No note of the learning log contains scripts, frames, event handlers or javascript: links."""
    log = LearningLogPage(site_test_page)
    log.open()
    log.check_notes_contain_no_active_html()
