import pytest

from pages.home_page import HomePage
from pages.not_found_page import NotFoundPage
from pages.terminal_page import TerminalPage
from test_data.data_loader import load_site_data

pytestmark = pytest.mark.ui

TRACEROUTE = load_site_data()["terminal"]["traceroute"]


def test_terminal_intro_finishes(site_test_page):
    """The terminal types its security check and then waits for commands."""
    home = HomePage(site_test_page)
    terminal = TerminalPage(site_test_page)
    home.open()
    terminal.scroll_to_terminal()
    terminal.check_intro_finished()


@pytest.mark.cross_browser
@pytest.mark.reduced_motion
def test_every_listed_command_answers(site_test_page):
    """Every command from the terminal's "i" list prints an answer."""
    home = HomePage(site_test_page)
    terminal = TerminalPage(site_test_page)
    home.open()
    terminal.scroll_to_terminal()
    terminal.wait_for_prompt()
    commands = terminal.get_listed_commands()
    terminal.check_each_command_answers(commands)


@pytest.mark.cross_browser
@pytest.mark.reduced_motion
@pytest.mark.expects_not_found
def test_traceroute_leads_to_the_signal_lost_page(site_test_page):
    """The "traceroute" command loses its signal in deep space, and its link opens the "Signal lost" page."""
    home = HomePage(site_test_page)
    terminal = TerminalPage(site_test_page)
    lost = NotFoundPage(site_test_page)
    home.open()
    terminal.scroll_to_terminal()
    terminal.wait_for_prompt()
    terminal.run_command(TRACEROUTE["command"])
    terminal.check_answer_contains(TRACEROUTE["answer"])
    terminal.follow_last_link_in_answer()
    lost.check_signal_lost_is_shown(TRACEROUTE["lost_address"])
