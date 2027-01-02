import contextlib
import logging
import re

from playwright.sync_api import Page, expect
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

from helpers.helpers import same_site, wait_for_core_to_warm_up

# a placeholder to fill in: [text in brackets] ("[OK]" and "[*]" are the terminal's own markers)
_PLACEHOLDER_RE = re.compile(r"\[(?!\*\]|OK\])[^\]\n<\"]{2,80}\]")
# a link or file that is still an example: an example address, a placeholder profile or the blank certificate page
_EXAMPLE_LINK_RE = re.compile(r"example\.com|your-profile|your-login|certificate-placeholder", re.IGNORECASE)
# switches what the page believes about its tab (hidden: the visitor is on another tab) and tells it so
_SET_TAB_HIDDEN_JS = """hidden => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
}"""
# counts the sonar pings added to the page from now on (a ping lives under a second: it can come and go
# between two checks of a slow, busy browser)
_RECORD_PINGS_JS = """() => {
    window.__pings = 0;
    new MutationObserver(changes => {
        for (const change of changes) for (const node of change.addedNodes) if (node.dataset?.ping !== undefined) window.__pings += 1;
    }).observe(document.body, { childList: true });
}"""
# records every title the tab shows from now on (the greeting after coming back lasts 2 s: a slow, busy browser
# can miss it between two checks)
_RECORD_TAB_TITLES_JS = """() => {
    window.__titles = [];
    new MutationObserver(() => window.__titles.push(document.title))
        .observe(document.querySelector('title'), { childList: true, characterData: true, subtree: true });
}"""
# after scrolling through a page, how long to give what came into view to load. Only a short wait: on GitHub's runner
# Firefox never reported the report page's network idle, though all its requests had finished (the checks after it
# wait on their own)
_NETWORK_IDLE_TIMEOUT_MS = 5000
# scrolls down the page half a screen at a time, waiting two frames at each step, so the browser checks what came into
# view (IntersectionObserver) before the next step: in bigger or faster jumps WebKit misses parts that pass by
_SCROLL_THROUGH_JS = """async () => {
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (let top = 0; top < document.documentElement.scrollHeight; top += Math.round(window.innerHeight * 0.5)) {
        window.scrollTo({ top, behavior: 'instant' });
        await frames();
    }
}"""
# how far the page scrolls below the bottom of its footer (px; 0 when the footer ends the page)
_SPACE_BELOW_FOOTER_JS = """footer => Math.max(0, Math.round(
    document.documentElement.scrollHeight - (footer.getBoundingClientRect().bottom + window.scrollY)
))"""
# tries to run code the way an XSS payload would (inline handler, inline script); records what the policy refused
_INJECT_INLINE_CODE_JS = """() => new Promise(resolve => {
    const refused = [];
    document.addEventListener('securitypolicyviolation', e => refused.push(e.violatedDirective));
    document.body.insertAdjacentHTML('beforeend', '<img src="data:," onerror="window.__injected = (window.__injected || 0) + 1">');
    const script = document.createElement('script');
    script.textContent = 'window.__injected = (window.__injected || 0) + 1';
    document.body.append(script);
    setTimeout(() => resolve({ ran: window.__injected || 0, refused }), 500);
})"""
# parts of the page meant to appear while scrolling that are on screen but not shown (faded out): their classes
_NOT_SHOWN_JS = (
    """parts => parts.filter(part => part.checkVisibility() && getComputedStyle(part).opacity !== '1').map(part => part.className)"""
)
# what the checks need from a set of links, read in one call (one call per link is slow while the 3D core renders)
_LINKS_JS = """links => links.map(a => ({
    // (a link drawn in SVG, as the tiles around the core, has no innerText)
    text: (a.innerText ?? a.textContent ?? '').trim(),
    href: a.getAttribute('href') || '',
    rel: a.getAttribute('rel') || '',
    visible: a.checkVisibility(),
}))"""


class SiteLayoutPage:
    """What every page shares: the header (menu, "More", language switch, mobile menu) and opening a page."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("SiteLayoutPage")
        self._html = page.locator("html")
        self._footer = page.locator("[data-footer]")
        self._menu_button = page.locator("[data-menu-btn]")
        self._nav = page.locator("[data-nav]")
        self._section_links = page.locator("[data-nav] > a")
        self._more_button = page.locator("[data-more-btn]")
        self._more_menu = page.locator("[data-more-menu]")
        self._more_items = page.locator("[data-more-menu] a")
        self._new_tab_links = page.locator('a[target="_blank"]')
        self._target_lock = page.locator("[data-lock]")
        self._sonar_pings = page.locator("[data-ping]")
        # parts of the page that appear while scrolling, not shown yet (display: none ones do not count)
        self._hidden_reveals = page.locator(".rv:not(.is-in):visible")
        self._reveals = page.locator(".rv")
        self._footer_links = page.locator(".footer__legal a")
        self._noscript_note = page.locator(".noscript-note")
        self._noscript_home_link = page.locator(".noscript-note a")

    # ------------------------------------ internal helper utilities ------------------------------------
    def _language_button(self, lang: str):
        return self.page.locator(f'[data-lang="{lang}"]')

    def _has_mobile_menu(self) -> bool:
        return self._menu_button.is_visible()

    # ------------------------------------ actions ------------------------------------
    def open_page(self, address: str) -> None:
        """Opens a page of the site by its address relative to the site ('./', 'log/', 'report/')."""
        self._logger.info(f"Opening the page '{address}'.")
        self.page.goto(address)
        self.page.wait_for_load_state("load")
        wait_for_core_to_warm_up(self.page)

    def open_menu(self) -> None:
        """On a phone the menu opens from the menu button; on a desktop it is always in the header."""
        if self._has_mobile_menu():
            self._logger.info("Opening the mobile menu.")
            self._menu_button.click()
            expect(self._nav).to_be_visible()
        else:
            self._logger.info("The menu is in the header (desktop layout).")

    def open_more_menu(self) -> None:
        """Opens "More": on a desktop with its button, on a phone it is listed open in the mobile menu."""
        self.open_menu()
        if self._more_button.is_visible():
            self._logger.info('Opening "More" in the menu.')
            self._more_button.click()
            expect(self._more_button).to_have_attribute("aria-expanded", "true")
        else:
            self._logger.info('"More" is listed open in the mobile menu.')

    def switch_language(self, lang: str) -> None:
        self._logger.info(f"Switching the language to '{lang}'.")
        self._language_button(lang).click()

    def scroll_through_the_page(self) -> None:
        """Scrolls down the page screen by screen, so every part appears (the "rv" reveal) and loads what it needs."""
        self._logger.info("Scrolling through the whole page.")
        self.page.evaluate(_SCROLL_THROUGH_JS)
        try:
            self.page.wait_for_load_state("networkidle", timeout=_NETWORK_IDLE_TIMEOUT_MS)
        except PlaywrightTimeoutError:
            self._logger.warning(f"The network did not report idle within {_NETWORK_IDLE_TIMEOUT_MS // 1000} s; going on.")
        try:
            expect(self._hidden_reveals).to_have_count(0)
        except AssertionError as e:
            self._logger.error(f"Parts of the page did not appear while scrolling: {e}")
            raise

    def follow_footer_link(self, href: str) -> None:
        """Follows a link of the footer by its address (e.g. 'privacy/')."""
        self._logger.info(f"Following the footer link to '{href}'.")
        self.page.locator(f'.footer__legal a[href$="{href}"]').click()
        self.page.wait_for_load_state("load")

    def follow_more_link(self, href: str) -> None:
        """Opens "More" and follows one of its subpages by its address (e.g. 'tech/')."""
        self.open_more_menu()
        self._logger.info(f'Following "{href}" in "More".')
        self.page.locator(f'[data-more-menu] a[href$="{href}"]').click()
        self.page.wait_for_load_state("load")

    def open_inside_frame_of_another_site(self, url: str) -> None:
        """Opens another site (a blank page, another origin) that shows the page at the full address in an iframe, as a
        clickjacking page would (usually invisible, under a decoy button)."""
        self._logger.info(f"Opening another site that shows '{url}' in a frame.")
        self.page.goto("about:blank")
        self.page.set_content(f'<h1>Another site</h1><iframe src="{url}" title="Framed site" width="900" height="600"></iframe>')

    def start_recording_requests(self) -> list[str]:
        """Every request the page sends from now on lands in the returned list (open the page after this call)."""
        self._logger.info("Recording the requests of the page.")
        requests: list[str] = []
        self.page.on("request", lambda request: requests.append(request.url))
        return requests

    def hover_menu_link(self, section_id: str) -> None:
        self._logger.info(f"Moving the mouse over the menu link to #{section_id}.")
        self.page.locator(f'[data-nav] > a[href$="#{section_id}"]').hover()

    def start_recording_sonar_pings(self) -> None:
        self._logger.info("Recording the sonar pings of the page.")
        self.page.evaluate(_RECORD_PINGS_JS)

    def click_empty_space(self) -> None:
        """Clicks the page where there is nothing to click (left margin, mid-height)."""
        height = self.page.viewport_size["height"] if self.page.viewport_size else 600
        self._logger.info(f"Clicking an empty spot of the page (6, {height // 2}).")
        self.page.mouse.click(6, height // 2)

    def switch_to_another_tab(self) -> None:
        self._logger.info("The visitor switches to another tab (the page becomes hidden).")
        self.page.evaluate(_SET_TAB_HIDDEN_JS, True)

    def come_back_to_tab(self) -> None:
        self._logger.info("The visitor comes back to the tab.")
        self.page.evaluate(_SET_TAB_HIDDEN_JS, False)

    def record_tab_titles(self) -> None:
        self.page.evaluate(_RECORD_TAB_TITLES_JS)

    def get_tab_title(self) -> str:
        title = self.page.title()
        self._logger.info(f"Tab title: '{title}'.")
        return title

    def inject_inline_code(self) -> dict:
        """Puts an inline event handler and an inline script into the page, as an XSS payload would."""
        result = self.page.evaluate(_INJECT_INLINE_CODE_JS)
        self._logger.info(f"Injected inline code: ran {result['ran']} time(s), refused by the policy: {result['refused']}.")
        return result

    def get_menu_section_links(self) -> list[str]:
        hrefs = [link["href"] for link in self._section_links.evaluate_all(_LINKS_JS)]
        self._logger.info(f"Menu links to sections: {hrefs}")
        return hrefs

    # ------------------------------------ assertions ------------------------------------
    def check_language(self, lang: str) -> None:
        self._logger.info(f"Checking that the page is in '{lang}'.")
        try:
            expect(self._html).to_have_attribute("lang", lang)
        except AssertionError as e:
            self._logger.error(f"The page is not in '{lang}': {e}")
            raise

    def check_texts(self, texts: dict[str, str]) -> None:
        """Texts of the interface by key (data-i18n), e.g. {'nav.about': 'O mnie'}."""
        for key, text in texts.items():
            self._logger.info(f"Checking the text '{key}': '{text}'.")
            try:
                expect(self.page.locator(f'[data-i18n="{key}"]').first).to_have_text(text)
            except AssertionError as e:
                self._logger.error(f"The text '{key}' is not '{text}': {e}")
                raise

    def check_menu_links_lead_to_sections(self, expected_sections: list[str]) -> None:
        targets = [href.split("#", 1)[1] for href in self.get_menu_section_links() if "#" in href]
        self._logger.info(f"Checking that the menu links lead to the sections {expected_sections}.")
        try:
            assert targets == expected_sections, f"The menu leads to {targets}, expected {expected_sections}"
            sections = self.page.locator(", ".join(f"section#{section_id}" for section_id in targets))
            expect(sections, f"Not every section of {targets} is on the page").to_have_count(len(targets))
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_nothing_waits_to_be_revealed(self) -> None:
        """Without JavaScript nothing would reveal the parts that appear while scrolling: they are all shown at once."""
        not_shown = self._reveals.evaluate_all(_NOT_SHOWN_JS)
        self._logger.info(f"Parts of the page that are not shown: {not_shown or 'none'}.")
        try:
            assert self._reveals.count() > 0, "The page has no content that appears while scrolling: was it written into the page?"
            assert not not_shown, f"{len(not_shown)} part(s) of the page are faded out: {not_shown[:5]}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_language_switch_is_hidden(self) -> None:
        """The language switch needs JavaScript: without it the page does not offer it."""
        self._logger.info("Checking that the language switch is hidden.")
        try:
            expect(self._language_button("en")).to_be_hidden()
            expect(self._language_button("pl")).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The language switch is shown without JavaScript: {e}")
            raise

    def check_page_says_it_needs_javascript(self, text: str) -> None:
        """A page that cannot work without JavaScript says so and links to the home page."""
        self._logger.info(f"Checking that the page says '{text}…' and links to the home page.")
        try:
            expect(self._noscript_note).to_be_visible()
            expect(self._noscript_note).to_contain_text(text)
            expect(self._noscript_home_link).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"The page does not say that it needs JavaScript: {e}")
            raise

    def check_footer_links(self, links: list[dict], lang: str = "en") -> None:
        """The links of the footer (the privacy notice, the accessibility statement): titles and addresses, in this order."""
        self._logger.info(f"Checking the footer links: {[link['title'][lang] for link in links]}.")
        try:
            expect(self._footer_links).to_have_count(len(links))
            for item, expected in zip(self._footer_links.evaluate_all(_LINKS_JS), links, strict=True):
                assert item["text"] == expected["title"][lang], f"The footer link '{item['text']}' should be '{expected['title'][lang]}'"
                assert item["href"].endswith(expected["href"]), (
                    f"The footer link '{item['text']}' leads to '{item['href']}', expected '{expected['href']}'"
                )
                assert item["visible"], f"The footer link '{item['text']}' is not visible"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_framed_page_shows_only_its_guard(self, url: str, title: str, link_text: str) -> None:
        """Inside the frame the page hides everything (nothing of it can be clicked) and shows only a note with a link
        that opens the page in its own tab (target _top: the visitor's click, not the page, leaves the other site)."""
        frame = self.page.frame_locator("iframe")
        guard = frame.locator(".frame-guard")
        link = guard.get_by_role("link", name=link_text)
        self._logger.info(f"Checking that the framed page '{url}' shows only its guard.")
        try:
            expect(frame.locator("html")).to_have_class(re.compile(r"\bis-framed\b"))
            expect(guard).to_be_visible()
            expect(guard).to_contain_text(title)
            expect(link).to_have_attribute("href", url)
            expect(link).to_have_attribute("target", "_top")
            for part in ("header", "main", "footer"):
                expect(frame.locator(part).first, f"The framed page shows its {part}").to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The framed page is not guarded: {e}")
            raise

    def check_more_menu_lists(self, subpages: list[dict], lang: str = "en") -> None:
        """The items of "More": a title and an address for each subpage (an address ending with '/', or the start of a link out)."""
        self._logger.info(f'Checking "More": {[item["title"][lang] for item in subpages]}.')
        try:
            expect(self._more_menu).to_be_visible()
            expect(self._more_items).to_have_count(len(subpages))
            for item, expected in zip(self._more_items.evaluate_all(_LINKS_JS), subpages, strict=True):
                title, href = expected["title"][lang], item["href"]
                link_out = expected["href"].startswith("http")
                matches = href.startswith(expected["href"]) if link_out else href.endswith(expected["href"])
                assert item["visible"], f"'{title}' is not visible in the menu"
                assert title.casefold() in item["text"].casefold(), f"The menu shows '{item['text']}', expected '{title}'"
                assert matches, f"'{title}' leads to '{href}', expected '{expected['href']}'"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_new_tab_links_are_protected(self) -> None:
        """Every link that opens a new tab carries rel="noopener noreferrer": the opened page cannot reach this one."""
        links = [(link["href"], link["rel"]) for link in self._new_tab_links.evaluate_all(_LINKS_JS)]
        self._logger.info(f"Checking rel on {len(links)} link(s) that open a new tab.")
        unprotected = [(href, rel) for href, rel in links if not {"noopener", "noreferrer"} <= set(rel.split())]
        try:
            assert not unprotected, f"Links opening a new tab without rel='noopener noreferrer': {unprotected}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_no_placeholders_left(self) -> None:
        """No [placeholder] in the text of the page (both languages: the hidden one is in the page too) and no example links."""
        text = self.page.evaluate("document.body.textContent")
        links = self.page.evaluate(
            "[...document.querySelectorAll('[href], [src], [data-cert-image]')]"
            ".map(el => el.getAttribute('href') ?? el.getAttribute('src') ?? el.dataset.certImage)"
        )
        placeholders = sorted(set(_PLACEHOLDER_RE.findall(text)))
        example_links = sorted({link for link in links if _EXAMPLE_LINK_RE.search(link or "")})
        self._logger.info(f"Placeholders on '{self.page.url}': {len(placeholders)}, example links: {len(example_links)}.")
        try:
            assert not placeholders and not example_links, (
                f"Content to fill in: {len(placeholders)} placeholder(s) {placeholders}, {len(example_links)} example link(s) {example_links}"
            )
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_requests_stay_on_site(self, requests: list[str], site_url: str) -> None:
        """No request leaves the site: no trackers, CDNs or fonts from other servers."""
        self._logger.info(f"Checking that {len(requests)} request(s) stay on {site_url}.")
        foreign = sorted({url for url in requests if not same_site(url, site_url)})
        try:
            assert requests, "The page sent no requests: nothing was recorded"
            assert not foreign, f"Requests to other servers: {foreign}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_target_lock_surrounds_menu_link(self, section_id: str) -> None:
        """The HUD brackets lock onto the link under the mouse: shown, around exactly that link."""
        link = self.page.locator(f'[data-nav] > a[href$="#{section_id}"]')
        self._logger.info(f"Checking that the target lock surrounds the menu link to #{section_id}.")
        try:
            expect(self._target_lock).to_have_class(re.compile(r"\bis-on\b"))
            lock, target = self._target_lock.bounding_box(), link.bounding_box()
            assert lock and target, "The target lock or the link has no box on the page"
            off = max(abs(lock[key] - target[key]) for key in ("x", "y", "width", "height"))
            assert off <= 1, f"The target lock {lock} is not around the link {target} ({off:.1f}px off)"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_sonar_ping_spreads_and_fades(self) -> None:
        """A click sends out a sonar ping, which fades away and leaves nothing behind."""
        self._logger.info("Checking the sonar ping of the click.")
        try:
            self.page.wait_for_function("() => window.__pings > 0")
            expect(self._sonar_pings).to_have_count(0, timeout=3000)
        except AssertionError as e:
            self._logger.error(f"The sonar ping did not appear and fade: {e}")
            raise

    def check_page_ends_with_footer(self) -> None:
        """Nothing scrolls below the footer (e.g. hidden text of folded content stretching the page)."""
        space = self._footer.evaluate(_SPACE_BELOW_FOOTER_JS)
        self._logger.info(f"Space below the footer: {space} px.")
        try:
            assert space <= 1, f"The page scrolls {space} px below its footer"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_tab_titles_were(self, expected: list[str]) -> None:
        """The tab showed these titles, in this order, since record_tab_titles()."""
        self._logger.info(f"Checking that the tab showed the titles {expected}.")
        # fewer titles than expected after the wait: the comparison below says which ones the tab showed
        with contextlib.suppress(PlaywrightTimeoutError):
            self.page.wait_for_function("count => window.__titles.length >= count", arg=len(expected))
        titles = self.page.evaluate("() => window.__titles")
        try:
            assert titles == expected, f"The tab showed the titles {titles}, expected {expected}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_injected_code_was_blocked(self, result: dict) -> None:
        """The Content Security Policy refused the injected code: nothing ran, and the browser reported why."""
        self._logger.info("Checking that the Content Security Policy blocked the injected code.")
        try:
            assert result["ran"] == 0, f"Injected inline code ran {result['ran']} time(s): the Content Security Policy did not stop it"
            assert any(directive.startswith("script-src") for directive in result["refused"]), (
                f"The browser reported no refused script (violations: {result['refused']})"
            )
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
