import pytest

from pages.home_page import HomePage
from test_data.data_loader import load_site_data

pytestmark = pytest.mark.ui

SITE = load_site_data()
FORM = SITE["contact_form"]


@pytest.mark.cross_browser
@pytest.mark.smoke
def test_hero_shows_name_and_starts_3d_core(site_test_page):
    """The home page shows the name and starts the 3D core."""
    home = HomePage(site_test_page)
    home.open()
    home.check_hero_shows_name(SITE["owner_name"])
    home.check_3d_core_started()


def test_hero_shows_what_i_am_learning_now(site_test_page):
    """The hero shows the course I am taking now and how far along I am."""
    home = HomePage(site_test_page)
    home.open()
    home.check_now_learning_is_shown()


@pytest.mark.reduced_motion
@pytest.mark.parametrize(
    "width, height",
    [
        pytest.param(360, 800, id="phone"),
        pytest.param(375, 667, id="short-phone"),
        pytest.param(360, 640, id="small-phone"),
        pytest.param(740, 360, id="phone-landscape"),
    ],
)
def test_hero_text_does_not_cover_the_core_on_a_phone(site_test_page, width, height):
    """On a phone the hero text starts below the 3D core and below the top bar."""
    home = HomePage(site_test_page)
    home.use_screen(width, height)
    home.open()
    home.check_hero_text_starts_below_the_core()


@pytest.mark.cross_browser
def test_sections_appear_while_scrolling(site_test_page):
    """Every section of the home page appears while scrolling down."""
    home = HomePage(site_test_page)
    home.open()
    home.check_sections_reveal_while_scrolling(SITE["home_sections"])


@pytest.mark.cross_browser
def test_page_does_not_scroll_sideways(site_test_page):
    """No part of the home page is wider than the screen."""
    home = HomePage(site_test_page)
    home.open()
    home.check_page_does_not_scroll_sideways(SITE["home_sections"])


@pytest.mark.cross_browser
def test_agent_in_ai_section_types_its_task(site_test_page):
    """The agent in the home page's AI section types its task line by line once it is scrolled to."""
    home = HomePage(site_test_page)
    home.open()
    home.check_agent_log_waits_out_of_view()
    home.scroll_to_agent_log()
    home.check_agent_works_through_its_task(SITE["ai_qa"]["agent_lines"])


@pytest.mark.reduced_motion
def test_agent_task_in_ai_section_is_shown_at_once_with_reduced_motion(site_test_page):
    """With reduced motion the agent's task in the home page's AI section is shown at once."""
    home = HomePage(site_test_page)
    home.open()
    home.scroll_to_agent_log()
    home.check_agent_task_shown_at_once(SITE["ai_qa"]["agent_lines"])


@pytest.mark.cross_browser
@pytest.mark.reduced_motion
@pytest.mark.parametrize("lang", ["en", "pl"])
def test_empty_contact_form_is_not_sent(site_test_page, lang):
    """The contact form does not send an empty message: it names every empty field, in the page's language."""
    home = HomePage(site_test_page)
    home.open(lang)
    sent_requests = home.submit_empty_contact_form()
    home.check_contact_form_was_not_sent(sent_requests, FORM["errors"][lang])


@pytest.mark.cross_browser
@pytest.mark.reduced_motion
def test_contact_form_takes_spaces_as_empty(site_test_page):
    """A name made of spaces only counts as empty: the form does not send the message."""
    home = HomePage(site_test_page)
    home.open()
    sent_requests = home.submit_contact_form(FORM["spaces_in_name"]["fields"])
    home.check_contact_form_was_not_sent(sent_requests, FORM["spaces_in_name"]["errors"])


@pytest.mark.cross_browser
@pytest.mark.reduced_motion
def test_contact_form_sends_one_message_per_page_load(site_test_page):
    """After a message is sent, the contact form stays locked until the page is reloaded."""
    home = HomePage(site_test_page)
    home.open()
    home.answer_contact_form_with_success()
    home.send_contact_message(SITE["contact_message"])
    home.check_contact_form_is_locked_after_sending()
    home.reload()
    home.check_contact_form_is_open()
