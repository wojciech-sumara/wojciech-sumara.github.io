import logging
import re

from playwright.sync_api import Page, expect

from helpers.helpers import scroll_to_middle


class CertificatesPage:
    """The "Courses & certificates" section of the home page and the preview window of a certificate."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("CertificatesPage")
        self._show_buttons = page.locator("[data-cert-open]")
        self._card_titles = page.locator("#certificates .entry:has([data-cert-open]) .entry__title")
        self._viewer = page.locator("[data-cert-viewer]")
        self._viewer_title = page.locator("[data-cert-title]")
        self._viewer_count = page.locator("[data-cert-count]")
        self._viewer_image = page.locator("[data-cert-img]")
        self._next_button = page.locator("[data-cert-next]")
        self._close_button = page.locator("[data-cert-close]")

    # ------------------------------------ actions ------------------------------------
    def get_card_title(self, index: int) -> str:
        """The title of the n-th certificate that has a preview (0 = the first), as the card shows it."""
        title = self._card_titles.nth(index).inner_text().strip()
        self._logger.info(f"Certificate {index + 1}: '{title}'.")
        return title

    def open_preview(self, index: int) -> str:
        """Clicks "Show certificate" on the n-th certificate (0 = the first); returns the title on its card."""
        title = self.get_card_title(index)
        self._logger.info(f"Opening the preview of certificate {index + 1}: '{title}'.")
        button = self._show_buttons.nth(index)
        scroll_to_middle(button)
        button.click()
        expect(self._viewer).to_be_visible()
        return title

    def show_next(self) -> None:
        self._logger.info("Showing the next certificate (→).")
        self._next_button.click()

    def close_with_button(self) -> None:
        self._logger.info("Closing the preview with its × button.")
        self._close_button.click()

    def close_with_escape(self) -> None:
        self._logger.info("Closing the preview with Escape.")
        self.page.keyboard.press("Escape")

    # ------------------------------------ assertions ------------------------------------
    def check_preview_shows(self, title: str, position: int) -> None:
        """The window shows the certificate: its title, its position ("2 / 4") and the loaded scan."""
        total = self._show_buttons.count()
        self._logger.info(f"Checking the preview: '{title}', {position} / {total}.")
        try:
            expect(self._viewer).to_be_visible()
            expect(self._viewer_title).to_have_text(re.compile(rf"^\s*{re.escape(title)}\s*$", re.IGNORECASE), use_inner_text=True)
            if total > 1:
                expect(self._viewer_count).to_have_text(f"{position} / {total}")
            self.page.wait_for_function("img => img.complete && img.naturalWidth > 0", arg=self._viewer_image.element_handle())
        except AssertionError as e:
            self._logger.error(f"The preview does not show certificate {position} ('{title}'): {e}")
            raise

    def check_preview_closed_and_focus_returned(self, index: int) -> None:
        """The window is closed and the focus is back on the button that opened it (keyboard users keep their place)."""
        self._logger.info(f"Checking that the preview is closed and the focus is back on button {index + 1}.")
        try:
            expect(self._viewer).to_be_hidden()
            expect(self._show_buttons.nth(index)).to_be_focused()
        except AssertionError as e:
            self._logger.error(f"The preview did not close properly: {e}")
            raise
