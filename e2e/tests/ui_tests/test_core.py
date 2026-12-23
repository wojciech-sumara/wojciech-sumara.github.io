import pytest

from pages.core_page import CorePage
from pages.home_page import HomePage
from test_data.data_loader import load_site_data

# every test here needs the live 3D core (WebGL 2 in the browser)
pytestmark = [pytest.mark.ui, pytest.mark.needs_webgl]

SITE = load_site_data()
PANEL = SITE["core"]["menu_panel"]


@pytest.mark.boot_sequence
@pytest.mark.desktop_only
def test_boot_sequence_plays_once_per_tab_session(site_test_page):
    """On the first visit in a tab the boot sequence uncovers the first screen; after a reload it does not play."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    core.start_recording_boot_sequence()
    home.open()
    core.check_boot_sequence_has_uncovered_the_page()
    core.check_boot_sequence_played(min_lines=4)
    home.reload()
    core.check_boot_sequence_did_not_play()


@pytest.mark.boot_sequence
@pytest.mark.desktop_only
def test_boot_sequence_does_not_hold_up_a_link_to_a_section(site_test_page):
    """A link to a section (/#projects) opens without the boot sequence."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    core.start_recording_boot_sequence()
    home.open_section("projects")
    core.check_boot_sequence_did_not_play()


@pytest.mark.cross_browser
@pytest.mark.smoke
def test_core_waits_in_standby_until_activated(site_test_page):
    """The 3D core waits in standby with an "Activate core" button on it."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.check_core_waits_in_standby()


@pytest.mark.cross_browser
def test_activating_core_brings_it_online_with_its_switches(site_test_page):
    """ "Activate core" runs the activation with its HUD label; then POWER and AUDIO switches control the core."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.check_activation_label_counts_up()
    core.wait_until_online()
    core.check_core_is_online_with_its_switches()


@pytest.mark.reduced_motion
@pytest.mark.parametrize("lang", ["en", "pl"])
def test_core_speaks_in_the_page_language(site_test_page, lang):
    """The activated core loads its voice line in the language of the page."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open(lang)
    core.wait_for_standby()
    url, status = core.activate_core_and_catch_voice_line()
    core.check_voice_line_loaded(url, status, SITE["core"]["voice_lines"][lang])


@pytest.mark.reduced_motion
def test_audio_switch_turns_sound_off_and_on(site_test_page):
    """The AUDIO switch turns the core's sound off and on again."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.switch_audio()
    core.check_audio_switch_is(on=False)
    core.switch_audio()
    core.check_audio_switch_is(on=True)


@pytest.mark.reduced_motion
def test_power_switch_puts_core_back_to_standby(site_test_page):
    """POWER puts the core back to sleep: "Activate core" returns and the switches go."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.put_core_to_sleep()
    core.check_core_waits_in_standby()


@pytest.mark.reduced_motion
@pytest.mark.desktop_only
def test_keyboard_user_keeps_focus_through_activation_and_sleep(site_test_page):
    """With the keyboard, the focus moves from "Activate core" to POWER, and back after sleep."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.focus_activate_button()
    core.press_enter()
    core.wait_until_online()
    core.check_power_switch_has_focus()
    core.press_enter()
    core.check_activate_button_has_focus()


@pytest.mark.reduced_motion
@pytest.mark.desktop_only
def test_menu_around_core_follows_the_header_menu(site_test_page):
    """The tiles around the active core lead to the sections and subpages, in the header menu's order."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.check_menu_tiles_follow_the_header_menu(SITE["menu_sections"], SITE["subpages"])


@pytest.mark.reduced_motion
@pytest.mark.desktop_only
@pytest.mark.parametrize("lang", ["en", "pl"])
def test_menu_around_core_describes_a_section_and_goes_there(site_test_page, lang):
    """Pointing at a tile around the core opens a panel describing the section; its "Go" takes the visitor there."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open(lang)
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.point_at_menu_tile(PANEL["href"])
    core.check_menu_panel_shows(PANEL["title"][lang])
    core.go_from_menu_panel()
    core.check_section_in_view(PANEL["section"])


@pytest.mark.reduced_motion
@pytest.mark.desktop_only
def test_menu_around_core_works_with_the_keyboard(site_test_page):
    """A focused tile opens its panel as well, and Escape closes it."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.focus_menu_tile(PANEL["href"])
    core.check_menu_panel_shows(PANEL["title"]["en"])
    core.press_escape()
    core.check_menu_panel_is_closed()


@pytest.mark.reduced_motion
@pytest.mark.phone_only
@pytest.mark.cross_browser
def test_tap_on_a_tile_around_core_shows_its_panel_for_a_moment(site_test_page):
    """On a phone a tap on a tile around the core shows its panel under the core, which closes by itself after 5 s."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    core.take_over_page_clock()
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.stop_page_clock()
    core.tap_menu_tile(PANEL["href"])
    core.check_menu_panel_shows(PANEL["title"]["en"])
    core.check_menu_panel_counts_down()
    core.move_page_clock_on(PANEL["tap_open_ms"] - 100)
    core.check_menu_panel_shows(PANEL["title"]["en"])
    core.move_page_clock_on(100)
    core.check_menu_panel_is_closed()


@pytest.mark.reduced_motion
@pytest.mark.phone_only
@pytest.mark.cross_browser
def test_second_tap_on_a_tile_around_core_goes_there(site_test_page):
    """On a phone a second tap on the same tile around the core takes the visitor to its section."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    core.take_over_page_clock()
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.stop_page_clock()
    core.tap_menu_tile(PANEL["href"])
    core.check_menu_panel_shows(PANEL["title"]["en"])
    core.tap_menu_tile(PANEL["href"])
    core.check_section_in_view(PANEL["section"])


@pytest.mark.reduced_motion
@pytest.mark.desktop_only
def test_core_has_no_menu_around_it_on_a_phone_in_landscape(site_test_page):
    """On a phone in landscape the core is too small for readable tiles: no menu around it (the header menu is enough)."""
    home = HomePage(site_test_page)
    core = CorePage(site_test_page)
    home.use_screen(740, 360)
    home.open()
    core.wait_for_standby()
    core.activate_core()
    core.wait_until_online()
    core.check_core_is_online_with_its_switches()
    core.check_menu_is_not_shown()
