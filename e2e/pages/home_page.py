import logging
import re

from playwright.sync_api import Locator, Page, Request, expect

# scrolls to each section in turn and measures how much wider than the screen the page is there (one call for all:
# while the 3D core renders on the CPU, every call to the page waits for it)
_SIDEWAYS_OVERFLOW_JS = """async ids => {
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const result = {};
    for (const id of ids) {
        const head = document.querySelector(`#${id} .section__head`);
        if (!head) continue;
        head.scrollIntoView({ block: 'center', behavior: 'instant' });
        await frame();
        result[id] = document.documentElement.scrollWidth - window.innerWidth;
    }
    return result;
}"""
# Scrolls an element to the middle of the screen by script. Playwright's scroll_into_view_if_needed first waits for the
# element to stand still, which a busy WebKit (the 3D core on the same page) may not report in time.
_SCROLL_TO_JS = "(el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })"
_TILES_JS = """tiles => tiles.map(a => ({ text: a.innerText.trim(), href: a.getAttribute('href') || '', visible: a.checkVisibility() }))"""
# where the hero text starts, against the top bar and the core (centre and radius as HoloCore.layout places the core
# on a narrow screen: centre at 33% of the canvas height, radius min(49% of the width, 30% of the height))
_HERO_TEXT_AND_CORE_JS = """() => {
    const canvas = document.querySelector('[data-core]').getBoundingClientRect();
    return {
        text: document.querySelector('.hero__kicker').getBoundingClientRect().top,
        bar: document.querySelector('.topbar').getBoundingClientRect().bottom,
        centre: canvas.top + canvas.height * 0.33,
        radius: Math.min(canvas.width * 0.49, canvas.height * 0.3),
    };
}"""
# the fields of the contact form (ids f-<name>, with their error line f-<name>-error)
_CONTACT_FIELDS = ("name", "email", "message")


class HomePage:
    """The home page: hero with the 3D core, the sections, the contact form and the "More" section."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("HomePage")
        self._html = page.locator("html")
        self._hero_title = page.locator("h1[data-scramble]")
        self._hero_kicker = page.locator(".hero__kicker")
        self._contact_form = page.locator("[data-form]")
        self._contact_submit = page.locator('[data-form] button[type="submit"]')
        self._contact_name = page.locator("#f-name")
        self._contact_email_field = page.locator("#f-email")
        self._contact_message = page.locator("#f-message")
        self._contact_status = page.locator("[data-form-status]")
        self._contact_e_mail = page.locator('#contact a[href^="mailto:"]')
        self._contact_privacy_link = page.locator(".form__privacy a")
        self._terminal_noscript = page.locator(".terminal__noscript")
        self._more_tiles = page.locator("#more a.more-tile")
        self._report_tile_meta = page.locator('[data-more-meta="report"]')
        # "Now learning": in the HUD on a desktop, under the buttons on a phone (one of the two is shown)
        self._learning = page.locator("[data-learning]:visible")
        self._learning_course = page.locator("[data-learning]:visible .learn__course")
        self._learning_bar = page.locator('[data-learning]:visible [role="progressbar"]')
        self._learning_done = page.locator("[data-learning]:visible .learn__bar i.is-on")

    # ------------------------------------ internal helper utilities ------------------------------------
    def _scroll_to(self, locator: Locator) -> None:
        locator.evaluate(_SCROLL_TO_JS)

    def _section_head(self, section_id: str):
        return self.page.locator(f"#{section_id} .section__head")

    def _contact_field(self, name: str):
        return self.page.locator(f"#f-{name}")

    def _contact_field_error(self, name: str):
        return self.page.locator(f"#f-{name}-error")

    def _click_send_and_record_requests(self) -> list[str]:
        """Clicks "Send" and returns the POST requests the form made within a second. Formspree gets a made-up answer,
        so even a message the form should not have sent never leaves the test."""
        sent: list[str] = []

        def _on_request(request: Request) -> None:
            if request.method == "POST":
                sent.append(request.url)

        self.answer_contact_form_with_success()
        self.page.on("request", _on_request)
        self._scroll_to(self._contact_submit)
        self._contact_submit.click()
        # nothing should be sent, so there is no answer to wait for: a request would leave within this time
        self.page.wait_for_timeout(1000)
        self.page.remove_listener("request", _on_request)
        self._logger.info(f"Requests sent after the click: {sent}")
        return sent

    # ------------------------------------ actions ------------------------------------
    def open(self, lang: str | None = None) -> None:
        """Opens the home page; with lang, through the ?lang= address (e.g. a link to the Polish version)."""
        address = f"./?lang={lang}" if lang else "./"
        self._logger.info(f"Opening the home page: '{address}'.")
        self.page.goto(address)
        self.page.wait_for_load_state("load")

    def open_section(self, section_id: str) -> None:
        """Opens the home page through a link to one of its sections, e.g. ./#projects."""
        address = f"./#{section_id}"
        self._logger.info(f"Opening the home page at a section: '{address}'.")
        self.page.goto(address)
        self.page.wait_for_load_state("load")

    def use_screen(self, width: int, height: int) -> None:
        self._logger.info(f"Using a screen of {width}x{height} px.")
        self.page.set_viewport_size({"width": width, "height": height})

    def reload(self) -> None:
        self._logger.info("Reloading the page.")
        self.page.reload()
        self.page.wait_for_load_state("load")

    def submit_empty_contact_form(self) -> list[str]:
        """Clicks "Send" on the empty form; returns the addresses of the requests sent after the click (none expected)."""
        self._logger.info("Submitting the empty contact form.")
        return self._click_send_and_record_requests()

    def submit_contact_form(self, message: dict) -> list[str]:
        """Fills in the contact form as given (name, email, message) and clicks "Send"; returns the addresses of the
        requests sent after the click."""
        self._logger.info(f"Submitting the contact form with {message!r}.")
        self._scroll_to(self._contact_form)
        for name in _CONTACT_FIELDS:
            self._contact_field(name).fill(message[name])
        return self._click_send_and_record_requests()

    def answer_contact_form_with_success(self) -> None:
        """Formspree is replaced by a made-up answer "accepted": a message sent by the test never leaves it."""
        self._logger.info("Answering the contact form's requests to Formspree with a made-up success.")
        self.page.route("https://formspree.io/**", lambda route: route.fulfill(status=200, json={"ok": True}))

    def send_contact_message(self, message: dict) -> None:
        """Fills in the contact form (name, email, message) and sends it."""
        self._logger.info(f"Sending a contact message from '{message['name']}'.")
        self._scroll_to(self._contact_form)
        self._contact_name.fill(message["name"])
        self._contact_email_field.fill(message["email"])
        self._contact_message.fill(message["message"])
        self._contact_submit.click()

    def follow_privacy_link_under_contact_form(self) -> None:
        self._logger.info("Following the link to the privacy notice under the contact form.")
        self._contact_privacy_link.click()
        self.page.wait_for_load_state("load")

    def scroll_to_section(self, section_id: str) -> None:
        self._logger.info(f"Scrolling to #{section_id}.")
        self._scroll_to(self._section_head(section_id))

    def get_contact_e_mail(self) -> str:
        self._scroll_to(self._contact_e_mail)
        e_mail = self._contact_e_mail.inner_text().strip()
        self._logger.info(f"The contact e-mail shown on the page: '{e_mail[:3]}…'.")
        return e_mail

    # ------------------------------------ assertions ------------------------------------
    def check_hero_shows_name(self, name: str) -> None:
        self._logger.info(f"Checking that the hero shows '{name}'.")
        try:
            # the name "decodes" from random characters first
            expect(self._hero_title).to_have_text(name, timeout=15000)
        except AssertionError as e:
            self._logger.error(f"The hero does not show '{name}': {e}")
            raise

    def check_3d_core_started(self) -> None:
        """The core is running (core-ready), or its still image is shown where the browser has no WebGL (no-webgl)."""
        self._logger.info("Checking that the 3D core started.")
        try:
            # CI machines draw WebGL on the CPU and the 3D code is a separate file: allow extra time
            expect(self._html).to_have_class(re.compile(r"\b(core-ready|no-webgl)\b"), timeout=30000)
        except AssertionError as e:
            self._logger.error(f"The 3D core did not start: {e}")
            raise

    def check_hero_text_starts_below_the_core(self) -> None:
        """On a narrow screen the core is on top and the text below: the text starts under the core's centre and
        under the top bar (on a short screen the hero grows instead of the text covering the core)."""
        self._logger.info("Checking that the hero text starts below the core and the top bar.")
        try:
            # run with reduced motion: the text is in its place at once (it slides in otherwise)
            expect(self._hero_kicker).to_be_visible()
            spots = self.page.evaluate(_HERO_TEXT_AND_CORE_JS)
            self._logger.info(
                f"Hero text at {spots['text']:.0f} px, top bar to {spots['bar']:.0f} px, core centre at {spots['centre']:.0f} px."
            )
            assert spots["text"] >= spots["bar"], f"The hero text starts under the top bar: {spots}"
            assert spots["text"] >= spots["centre"] + 0.1 * spots["radius"], f"The hero text covers the core: {spots}"
        except AssertionError as e:
            self._logger.error(f"The hero text does not clear the core: {e}")
            raise

    def check_now_learning_is_shown(self) -> None:
        """The hero names the course being taken now, and its bar lights one segment per 10% of the progress."""
        self._logger.info('Checking "Now learning" in the hero.')
        try:
            expect(self._learning).to_have_count(1)
            expect(self._learning_course).not_to_be_empty()
            progress = int(self._learning_bar.get_attribute("aria-valuenow") or "-1")
            assert 0 <= progress <= 100, f"The progress of the course is {progress}%, not 0-100%"
            expect(self._learning_done).to_have_count(progress // 10)
        except AssertionError as e:
            self._logger.error(f'"Now learning" is not shown properly: {e}')
            raise

    def check_sections_reveal_while_scrolling(self, section_ids: list[str]) -> None:
        for section_id in section_ids:
            self._logger.info(f"Scrolling to #{section_id} and checking that it appears.")
            head = self._section_head(section_id)
            try:
                # scrolled by the page itself: Playwright's own scrolling would first wait for the heading to stand
                # still, and it starts moving the moment it is scrolled to (it slides in)
                head.evaluate("(el) => el.scrollIntoView({ block: 'center' })")
                expect(head).to_have_class(re.compile(r"\bis-in\b"))
            except AssertionError as e:
                self._logger.error(f"The section #{section_id} did not appear while scrolling: {e}")
                raise

    def check_page_does_not_scroll_sideways(self, section_ids: list[str]) -> None:
        """At every section the page is no wider than the screen (checked after each scroll: content loads on the way)."""
        overflow: dict[str, int] = self.page.evaluate(_SIDEWAYS_OVERFLOW_JS, section_ids)
        self._logger.info(f"Sideways overflow by section (px, 0 or less is fine): {overflow}")
        too_wide = {section_id: px for section_id, px in overflow.items() if px > 0}
        try:
            assert list(overflow) == section_ids, f"Sections missing on the page: {sorted(set(section_ids) - set(overflow))}"
            assert not too_wide, f"The page is wider than the screen at: {too_wide} (px)"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_contact_form_was_not_sent(self, sent_requests: list[str], errors: dict[str, str]) -> None:
        """Nothing was sent; each field in errors is marked and says what is missing (in the page's language), the
        other fields are not marked."""
        self._logger.info(f"Checking that the form was stopped, with these fields marked: {errors}.")
        try:
            assert not sent_requests, f"The form sent requests: {sent_requests}"
            for name in _CONTACT_FIELDS:
                field, error = self._contact_field(name), self._contact_field_error(name)
                if name in errors:
                    expect(field).to_have_attribute("aria-invalid", "true")
                    expect(error).to_have_text(errors[name], use_inner_text=True)
                else:
                    expect(field).not_to_have_attribute("aria-invalid", "true")
                    expect(error).to_be_hidden()
            expect(self._contact_status).not_to_be_empty()
            expect(self._contact_form).not_to_have_class(re.compile(r"\bis-(sent|locked)\b"))
        except AssertionError as e:
            self._logger.error(f"The form did not stop the message as expected: {e}")
            raise

    def check_contact_form_is_locked_after_sending(self) -> None:
        """The message went through, and the form cannot send another one: its fields and button are disabled."""
        self._logger.info("Checking that the contact form is locked after sending.")
        try:
            expect(self._contact_form).to_have_class(re.compile(r"\bis-sent\b"))
            expect(self._contact_form).to_have_class(re.compile(r"\bis-locked\b"))
            expect(self._contact_submit).to_be_disabled()
            expect(self._contact_name).to_be_disabled()
            expect(self._contact_message).to_be_disabled()
            expect(self._contact_status).not_to_be_empty()
        except AssertionError as e:
            self._logger.error(f"The contact form is not locked after sending: {e}")
            raise

    def check_contact_form_is_open(self) -> None:
        self._logger.info("Checking that the contact form takes a message.")
        try:
            expect(self._contact_form).not_to_have_class(re.compile(r"\bis-locked\b"))
            expect(self._contact_submit).to_be_enabled()
            expect(self._contact_name).to_be_enabled()
            expect(self._contact_message).to_be_enabled()
        except AssertionError as e:
            self._logger.error(f"The contact form does not take a message: {e}")
            raise

    def check_sections_are_in_page(self, section_ids: list[str]) -> None:
        """Every section is written into the page (with its heading), in this order."""
        ids = self.page.locator("[data-sections] > section").evaluate_all("sections => sections.map(s => s.id)")
        self._logger.info(f"Sections in the page: {ids}")
        try:
            assert ids == section_ids, f"The page has the sections {ids}, expected {section_ids}"
            for section_id in section_ids:
                expect(self._section_head(section_id)).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_terminal_says_it_needs_javascript(self, text: str) -> None:
        self._logger.info(f"Checking that the terminal says '{text}…'.")
        try:
            expect(self._terminal_noscript).to_be_visible()
            expect(self._terminal_noscript).to_contain_text(text)
        except AssertionError as e:
            self._logger.error(f"The terminal does not say that it needs JavaScript: {e}")
            raise

    def check_contact_form_sends_without_javascript(self, action: str) -> None:
        """Without the page's script the browser sends the form itself: a POST to Formspree, every field required (the
        browser checks them). The e-mail address is not in the page: only the script puts it together."""
        self._logger.info(f"Checking that the contact form posts to '{action}…' by itself.")
        try:
            expect(self._contact_form).to_have_attribute("action", re.compile(rf"^{re.escape(action)}\w+$"))
            expect(self._contact_form).to_have_attribute("method", "post")
            for name in _CONTACT_FIELDS:
                expect(self._contact_field(name)).to_have_attribute("required", "")
            expect(self._contact_submit).to_be_enabled()
            expect(self._contact_e_mail).to_have_count(0)
        except AssertionError as e:
            self._logger.error(f"The contact form cannot be sent without JavaScript: {e}")
            raise

    def check_more_section_links(self, subpages: list[dict], lang: str = "en") -> None:
        """The tiles of the "More" section: one per subpage, with its title and address."""
        self._logger.info(f'Checking the tiles of the "More" section: {[item["title"][lang] for item in subpages]}.')
        try:
            expect(self._more_tiles).to_have_count(len(subpages))
            self._more_tiles.first.scroll_into_view_if_needed()
            for tile, expected in zip(self._more_tiles.evaluate_all(_TILES_JS), subpages, strict=True):
                title, href = expected["title"][lang], tile["href"]
                link_out = expected["href"].startswith("http")
                matches = href.startswith(expected["href"]) if link_out else href.endswith(expected["href"])
                assert tile["visible"], f"The tile '{title}' is not visible"
                assert title.casefold() in tile["text"].casefold(), f"The tile shows '{tile['text']}', expected '{title}'"
                assert matches, f"The tile '{title}' leads to '{href}', expected '{expected['href']}'"
            # the report tile shows the last result or says that there is none yet
            expect(self._report_tile_meta).not_to_be_empty()
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
