import logging
import re
from urllib.parse import quote

from playwright.sync_api import Page, expect

# characters the 404 page can show back as they were typed: the browser keeps them in the path as they are,
# and decodeURI() on the page would not decode them (so they are not percent-encoded here either)
_KEPT_IN_PATH = "/=:();,!'*@$+&"


class NotFoundPage:
    """The 404 page ("Signal lost"): what a visitor sees at an address that does not exist."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("NotFoundPage")
        self._title = page.locator(".lost__title")
        self._requested_path = page.locator("[data-lost-path]")
        self._home_link = page.locator(".lost__cta a").first
        self._hero_title = page.locator("h1[data-scramble]")

    # ------------------------------------ actions ------------------------------------
    def open_missing_address(self, address: str) -> None:
        """Opens an address that does not exist; the text is put in the path as a visitor could type it."""
        path = quote(address, safe=_KEPT_IN_PATH)
        self._logger.info(f"Opening the missing address '{path}'.")
        response = self.page.goto(path)
        self._logger.info(f"The missing address answered {response.status if response else 'nothing'}.")

    def go_home(self) -> None:
        self._logger.info('Following "Return to base".')
        self._home_link.click()
        self.page.wait_for_load_state("load")

    # ------------------------------------ assertions ------------------------------------
    def check_signal_lost_is_shown(self, address: str) -> None:
        """The title, and the requested path written back to the visitor."""
        self._logger.info(f"Checking the 404 page for '{address}'.")
        try:
            expect(self._title).to_contain_text("Signal lost")
            expect(self._requested_path).to_contain_text(address.rstrip("/"))
        except AssertionError as e:
            self._logger.error(f"The 404 page is not shown for '{address}': {e}")
            raise

    def check_home_link_leads_to_home_page(self, site_url: str) -> None:
        self._logger.info("Checking that the way back leads to the home page.")
        try:
            expect(self.page).to_have_url(re.compile(rf"^{re.escape(site_url)}(index\.html)?(#.*)?$"))
            expect(self._hero_title).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"The way back did not lead to the home page: {e}")
            raise

    def check_requested_address_is_printed_as_text(self, address: str) -> None:
        """The path written back to the visitor is plain text: the same characters, no elements made from it."""
        self._logger.info(f"Checking that the requested address is printed as text: {address!r}.")
        try:
            expect(self._requested_path).to_contain_text(address)
            children = self._requested_path.evaluate("el => el.children.length")
            assert children == 0, f"The requested address became HTML on the 404 page ({children} element(s))"
            handlers = self.page.evaluate(
                "[...document.querySelectorAll('*')].filter(el => [...el.attributes].some(a => a.name.startsWith('on'))).length"
            )
            assert handlers == 0, f"{handlers} element(s) on the 404 page carry event handler attributes"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
