import logging
import re

from playwright.sync_api import Page, expect

# the addresses of the tiles around the core, in their order (one call: every call waits while the core renders)
_TILE_ADDRESSES_JS = """links => links.map(a => a.getAttribute('href') || '')"""
# the page's clock stops this far ahead of its own time: further than two Playwright calls take on a loaded CI machine
# (it cannot stop in the past; jumping ahead only fires once the page's timers that fall due on the way)
_STOP_CLOCK_AHEAD_S = 10
# records the boot sequence from the very start of every page load (it lasts ~1.5 s: under load it can be over
# before the page reports "load"): whether it covered the page, and how many lines of its log were typed
_RECORD_BOOT_JS = """
window.__boot = { played: false, lines: 0 };
new MutationObserver(() => {
    if (document.documentElement && document.documentElement.classList.contains('is-booting')) window.__boot.played = true;
    window.__boot.lines = Math.max(window.__boot.lines, document.querySelectorAll('[data-boot] .boot__line').length);
}).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
"""


class CorePage:
    """The 3D core of the home page: the boot sequence, standby with "Activate core", the HUD label of the
    activation, the POWER and AUDIO switches and the menu around the active core."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("CorePage")
        self._html = page.locator("html")
        self._boot = page.locator("[data-boot]")
        self._activate = page.locator(".core-activate")
        self._progress = page.locator(".core-progress")
        self._power = page.locator(".core-switch--power")
        self._audio = page.locator(".core-switch--audio")
        self._audio_state = page.locator(".core-switch--audio [data-audio-state]")
        self._menu = page.locator(".core-menu")
        self._menu_tiles = page.locator(".core-menu__link")
        self._panel = page.locator(".core-wedge__item:not([hidden])")
        self._panel_title = page.locator(".core-wedge__item:not([hidden]) .core-wedge__title")
        self._panel_text = page.locator(".core-wedge__item:not([hidden]) .core-wedge__text")
        self._panel_go = page.locator(".core-wedge__item:not([hidden]) .core-wedge__go")

    # ------------------------------------ internal helper utilities ------------------------------------
    def _menu_tile(self, href: str):
        return self.page.locator(f'.core-menu__link[href="{href}"]')

    def _recorded_boot(self) -> dict:
        boot = self.page.evaluate("window.__boot")
        self._logger.info(f"Recorded boot sequence: {boot}")
        return boot

    # ------------------------------------ actions ------------------------------------
    def start_recording_boot_sequence(self) -> None:
        """From now on every page load records its boot sequence (call before opening the page)."""
        self._logger.info("Recording the boot sequence of every page load.")
        self.page.add_init_script(_RECORD_BOOT_JS)

    def take_over_page_clock(self) -> None:
        """The page's timers run on Playwright's clock, as usual until it is stopped (call before opening the page)."""
        self._logger.info("Taking over the page's clock.")
        self.page.clock.install()

    def stop_page_clock(self) -> None:
        """Stops the page's time: no timer fires (and the core stands still) until the clock is moved on. Something
        that lasts a few seconds can then be checked however long the checks take on a loaded machine."""
        self._logger.info("Stopping the page's clock.")
        now_ms = self.page.evaluate("() => Date.now()")
        self.page.clock.pause_at(now_ms / 1000 + _STOP_CLOCK_AHEAD_S)

    def move_page_clock_on(self, ms: int) -> None:
        """Moves the stopped clock on: the timers that fall due meanwhile fire, and the clock stays stopped."""
        self._logger.info(f"Moving the page's clock on by {ms} ms.")
        self.page.clock.fast_forward(ms)

    def wait_for_standby(self) -> None:
        """The core has started (a separate file, drawn on the CPU on CI machines) and offers "Activate core"."""
        self._logger.info('Waiting for the core in standby and its "Activate core" button.')
        try:
            expect(self._html).to_have_class(re.compile(r"\bcore-ready\b"), timeout=30000)
            expect(self._activate).to_be_visible(timeout=15000)
        except AssertionError as e:
            self._logger.error(f"The core did not come up in standby: {e}")
            raise

    def focus_activate_button(self) -> None:
        self._logger.info('Focusing "Activate core" (as with the Tab key).')
        self._activate.focus()

    def press_enter(self) -> None:
        self._logger.info("Pressing Enter.")
        self.page.keyboard.press("Enter")

    def activate_core(self) -> None:
        self._logger.info('Clicking "Activate core".')
        self._activate.click()

    def activate_core_and_catch_voice_line(self) -> tuple[str, int]:
        """Clicks "Activate core" and returns the address and status of the voice line the core then loads."""
        self._logger.info('Clicking "Activate core" and waiting for the voice line to load.')
        with self.page.expect_response(re.compile(r"/voice/core-\w+\.mp3$")) as answer:
            self._activate.click()
        response = answer.value
        self._logger.info(f"The core loaded its voice line: {response.url} ({response.status}).")
        return response.url, response.status

    def wait_until_online(self) -> None:
        """The activation has run (about 4.5 s; at once with reduced motion) and the HUD label is gone."""
        self._logger.info("Waiting for the core to come online.")
        try:
            expect(self._html).to_have_class(re.compile(r"\bcore-online\b"))
            expect(self._html).not_to_have_class(re.compile(r"\bcore-activating\b"), timeout=15000)
        except AssertionError as e:
            self._logger.error(f"The core did not come online: {e}")
            raise

    def put_core_to_sleep(self) -> None:
        self._logger.info("Clicking POWER (sleep).")
        self._power.click()

    def switch_audio(self) -> None:
        self._logger.info("Clicking the AUDIO switch.")
        self._audio.click()

    def point_at_menu_tile(self, href: str) -> None:
        self._logger.info(f"Pointing at the tile '{href}' around the core.")
        self._menu_tile(href).hover()

    def tap_menu_tile(self, href: str) -> None:
        """A tap with a finger (a touch screen): the first one opens the tile's panel, the second one goes there.
        Sent as the browser reports a tap to the page, a touch pointerdown and then a click: Playwright's tap() goes
        through Chromium's gesture detection, which under load takes it for a long press, and that sends no click."""
        self._logger.info(f"Tapping the tile '{href}' around the core.")
        tile = self._menu_tile(href)
        expect(tile).to_be_visible()
        tile.dispatch_event("pointerdown", {"pointerType": "touch", "isPrimary": True, "bubbles": True})
        tile.dispatch_event("click")

    def focus_menu_tile(self, href: str) -> None:
        self._logger.info(f"Focusing the tile '{href}' around the core (as with the Tab key).")
        self._menu_tile(href).focus()

    def press_escape(self) -> None:
        self._logger.info("Pressing Escape.")
        self.page.keyboard.press("Escape")

    def go_from_menu_panel(self) -> None:
        self._logger.info('Clicking "Go" in the panel of the menu around the core.')
        self._panel_go.click()

    def get_menu_tile_addresses(self) -> list[str]:
        addresses = self._menu_tiles.evaluate_all(_TILE_ADDRESSES_JS)
        self._logger.info(f"The tiles around the core lead to: {addresses}")
        return addresses

    # ------------------------------------ assertions ------------------------------------
    def check_boot_sequence_played(self, min_lines: int) -> None:
        """The boot sequence covered the first screen and typed its system log (recorded from the page's start)."""
        self._logger.info("Checking that the boot sequence played.")
        try:
            boot = self._recorded_boot()
            assert boot["played"], "The boot sequence did not cover the page"
            assert boot["lines"] >= min_lines, f"The boot log typed {boot['lines']} line(s), expected at least {min_lines}"
        except AssertionError as e:
            self._logger.error(f"The boot sequence did not play: {e}")
            raise

    def check_boot_sequence_has_uncovered_the_page(self) -> None:
        """The boot sequence is over (~1.5 s): its overlay is gone and the page is uncovered."""
        self._logger.info("Checking that the boot sequence has uncovered the page.")
        try:
            expect(self._html).not_to_have_class(re.compile(r"\bis-booting\b"), timeout=10000)
            expect(self._boot).to_have_count(0)
        except AssertionError as e:
            self._logger.error(f"The boot sequence did not uncover the page: {e}")
            raise

    def check_boot_sequence_did_not_play(self) -> None:
        """Recorded from the page's start: the page was never covered, and the overlay is gone."""
        self._logger.info("Checking that the boot sequence did not play.")
        try:
            assert not self._recorded_boot()["played"], "The boot sequence covered the page"
            expect(self._boot).to_have_count(0)
        except AssertionError as e:
            self._logger.error(f"The boot sequence played: {e}")
            raise

    def check_core_waits_in_standby(self) -> None:
        """Standby: "Activate core" on the core, no POWER and AUDIO switches yet."""
        self._logger.info("Checking that the core waits in standby.")
        try:
            expect(self._activate).to_be_visible()
            expect(self._html).not_to_have_class(re.compile(r"\bcore-online\b"))
            expect(self._power).to_be_hidden()
            expect(self._audio).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The core is not in standby: {e}")
            raise

    def check_activation_label_counts_up(self) -> None:
        """While the core activates, a HUD label under it counts the progress."""
        self._logger.info("Checking the HUD label of the activation.")
        try:
            expect(self._progress).to_have_class(re.compile(r"\bis-on\b"))
            expect(self._progress.locator("[data-progress]")).to_have_text(re.compile(r"^(100|[1-9]\d?)%$"))
        except AssertionError as e:
            self._logger.error(f"The activation's HUD label does not count: {e}")
            raise

    def check_core_is_online_with_its_switches(self) -> None:
        """Online: the button is gone; POWER and AUDIO (on) are in the HUD, or in the hero's corner on a phone. A browser
        without the Web Audio API (e.g. Playwright's WebKit on Windows) has no sound, so no AUDIO switch either."""
        has_sound = self.page.evaluate("() => 'AudioContext' in window || 'webkitAudioContext' in window")
        self._logger.info(f"Checking that the core is online with its POWER and AUDIO switches (sound: {has_sound}).")
        try:
            expect(self._activate).to_be_hidden()
            expect(self._power).to_be_visible()
            if has_sound:
                expect(self._audio).to_be_visible()
                expect(self._audio).to_have_attribute("aria-pressed", "true")
            else:
                expect(self._audio).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The core is not online with its switches: {e}")
            raise

    def check_audio_switch_is(self, on: bool) -> None:
        state = "ON" if on else "OFF"
        self._logger.info(f"Checking that the AUDIO switch shows {state}.")
        try:
            expect(self._audio).to_have_attribute("aria-pressed", "true" if on else "false")
            expect(self._audio_state).to_have_text(state)
        except AssertionError as e:
            self._logger.error(f"The AUDIO switch does not show {state}: {e}")
            raise

    def check_power_switch_has_focus(self) -> None:
        """After the activation by keyboard the focus is not lost: the button is gone, POWER takes it."""
        self._logger.info("Checking that POWER has the focus.")
        try:
            expect(self._power).to_be_focused()
        except AssertionError as e:
            self._logger.error(f"POWER does not have the focus: {e}")
            raise

    def check_activate_button_has_focus(self) -> None:
        """After sleep by keyboard the focus is not lost: it goes to the button that wakes the core."""
        self._logger.info('Checking that "Activate core" has the focus.')
        try:
            expect(self._activate).to_be_focused()
        except AssertionError as e:
            self._logger.error(f'"Activate core" does not have the focus: {e}')
            raise

    def check_voice_line_loaded(self, url: str, status: int, expected_path: str) -> None:
        self._logger.info(f"Checking that the core loaded '{expected_path}'.")
        try:
            assert url.endswith(f"/{expected_path}"), f"The core loaded '{url}', expected '{expected_path}'"
            assert status == 200, f"The voice line '{url}' answered {status}, expected 200"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_menu_tiles_follow_the_header_menu(self, sections: list[str], subpages: list[dict]) -> None:
        """The tiles: the sections, then the subpages and the source code, in the header menu's order."""
        expected = [f"#{section}" for section in sections] + [subpage["href"] for subpage in subpages]
        actual = self.get_menu_tile_addresses()
        self._logger.info(f"Checking the {len(expected)} tiles around the core against the header menu.")
        try:
            assert len(actual) == len(expected), f"{len(actual)} tiles around the core, expected {len(expected)}: {actual}"
            # (the source code's address: its start, the repository's own name may change)
            wrong = [(a, e) for a, e in zip(actual, expected, strict=True) if not a.startswith(e)]
            assert not wrong, f"Tiles out of the header menu's order (tile, expected): {wrong}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_menu_panel_shows(self, title: str) -> None:
        """The panel beside the core: the tile's title, its two or three sentences and "Go"."""
        self._logger.info(f"Checking that the panel of the menu around the core shows '{title}'.")
        try:
            expect(self._menu).to_have_class(re.compile(r"\bis-open\b"))
            expect(self._panel).to_have_count(1)
            expect(self._panel_title).to_have_text(title)
            expect(self._panel_text).not_to_be_empty()
            expect(self._panel_go).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"The panel does not show '{title}': {e}")
            raise

    def check_menu_panel_is_closed(self) -> None:
        self._logger.info("Checking that the panel of the menu around the core is closed.")
        try:
            expect(self._menu).not_to_have_class(re.compile(r"\bis-open\b"))
        except AssertionError as e:
            self._logger.error(f"The panel is still open: {e}")
            raise

    def check_menu_panel_counts_down(self) -> None:
        """On a phone a panel opened by a tap closes by itself, and a bar on it counts down the time it has left."""
        self._logger.info("Checking that the panel of the menu around the core counts down its time.")
        try:
            expect(self._menu).to_have_class(re.compile(r"\bis-timed\b"))
        except AssertionError as e:
            self._logger.error(f"The panel has no countdown: {e}")
            raise

    def check_menu_is_not_shown(self) -> None:
        """Where the core is too small for readable tiles (a phone in landscape), it has no menu around it (the header
        menu is enough)."""
        self._logger.info("Checking that the core has no menu around it.")
        try:
            expect(self._menu).to_be_hidden()
            expect(self._menu_tiles.first).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The menu around the core is shown: {e}")
            raise

    def check_section_in_view(self, section: str) -> None:
        self._logger.info(f"Checking that the page went to #{section}.")
        try:
            expect(self.page).to_have_url(re.compile(rf"#{section}$"))
            expect(self.page.locator(f"#{section}")).to_be_in_viewport()
        except AssertionError as e:
            self._logger.error(f"The page did not go to #{section}: {e}")
            raise
