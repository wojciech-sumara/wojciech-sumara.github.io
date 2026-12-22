import logging
import re

from playwright.sync_api import Page, expect

_PRIVACY_URL_RE = re.compile(r"/privacy/(\?.*)?$")


class PrivacyPage:
    """The privacy notice (privacy/): what happens to what a visitor sends through the contact form, and their rights."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("PrivacyPage")
        self._title = page.locator("h1.page__title")
        self._parts = page.locator(".statement__part")
        self._part_titles = page.locator(".statement__part h2")

    # ------------------------------------ actions ------------------------------------
    def open(self) -> None:
        self._logger.info("Opening the privacy notice.")
        self.page.goto("privacy/")
        self.page.wait_for_load_state("load")

    # ------------------------------------ assertions ------------------------------------
    def check_notice_is_shown(self, title: str, parts: int) -> None:
        """The notice has its title (in the page's language) and all its parts, each with a heading."""
        self._logger.info(f"Checking the privacy notice: '{title}', {parts} parts.")
        try:
            expect(self.page).to_have_url(_PRIVACY_URL_RE)
            # the visible language only (the title holds both); written in capitals by CSS
            expect(self._title).to_have_text(title, use_inner_text=True, ignore_case=True)
            expect(self._parts).to_have_count(parts)
            for i in range(parts):
                expect(self._part_titles.nth(i)).not_to_be_empty()
        except AssertionError as e:
            self._logger.error(f"The privacy notice is not shown properly: {e}")
            raise
