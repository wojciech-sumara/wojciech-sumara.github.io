import logging
import re

from playwright.sync_api import Page, expect

# what must not come out of a note's Markdown: elements that run code or load other pages, event handlers, javascript: links
_ACTIVE_HTML_JS = """articles => articles.flatMap(article => {
    const tags = [...article.querySelectorAll('script, iframe, frame, object, embed, form, base, meta, link, style')];
    const handlers = [...article.querySelectorAll('*')].filter(el => [...el.attributes].some(a => a.name.startsWith('on')));
    const links = [...article.querySelectorAll('a[href], [src]')].filter(el =>
        /^\\s*(javascript|vbscript|data:text\\/html)/i.test(el.getAttribute('href') ?? el.getAttribute('src') ?? ''));
    return [...tags, ...handlers, ...links].map(el => el.outerHTML.slice(0, 120));
})"""


class LearningLogPage:
    """The learning log (log/): the list of notes with topic filters, and one note (log/?note=<name>)."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("LearningLogPage")
        self._cards = page.locator("a.note-card")
        self._card_titles = page.locator("a.note-card .note-card__title")
        self._items = page.locator("li.note-grid__item")
        self._topic_chips = page.locator('button[data-tag]:not([data-tag=""])')
        self._all_topics_chip = page.locator('button[data-tag=""]')
        self._empty_list = page.locator(".note-empty")
        self._note_title = page.locator("[data-page-title]:visible")
        self._back_link = page.locator("a.note-back")
        self._articles = page.locator("article.note")

    # ------------------------------------ internal helper utilities ------------------------------------
    def _note_count(self) -> int:
        count = self._cards.count()
        self._logger.info(f"Notes on the list: {count}.")
        return count

    def _open_note_from_list(self, index: int) -> str:
        """Opens the note from the list; returns the title its card shows."""
        title = self._card_titles.nth(index).inner_text().strip()
        self._logger.info(f"Opening the note '{title}'.")
        self._cards.nth(index).click()
        return title

    def _back_to_list(self) -> None:
        self._logger.info('Going back to the list ("All notes").')
        self._back_link.click()
        expect(self._back_link).to_have_count(0)

    # ------------------------------------ actions ------------------------------------
    def open(self) -> None:
        self._logger.info("Opening the learning log.")
        self.page.goto("log/")
        self.page.wait_for_load_state("load")

    # ------------------------------------ assertions ------------------------------------
    def check_each_note_opens_and_leads_back(self) -> None:
        """Every card opens its note (with the same title), and "All notes" leads back to the full list."""
        count = self._note_count()
        try:
            if count == 0:
                self._logger.warning("The learning log has no notes yet: checking the message about it.")
                expect(self._empty_list).to_be_visible()
                return
            for index in range(count):
                title = self._open_note_from_list(index)
                expect(self._note_title).to_have_text(title)
                expect(self.page).to_have_url(re.compile(r"[?&]note="))
                self._back_to_list()
                expect(self._cards).to_have_count(count)
        except AssertionError as e:
            self._logger.error(f"A note did not open or did not lead back to the list: {e}")
            raise

    def check_each_topic_filter_shows_only_its_notes(self) -> None:
        """Each topic chip shows exactly the notes with that topic (and puts it in the address); "All" shows every note."""
        topics = [chip.get_attribute("data-tag") or "" for chip in self._topic_chips.all()]
        self._logger.info(f"Topics of the learning log: {topics}.")
        try:
            for topic in topics:
                self._logger.info(f"Filtering by the topic '{topic}'.")
                chip = self.page.locator(f'button[data-tag="{topic}"]')
                chip.click()
                expect(chip).to_have_attribute("aria-pressed", "true")
                expect(self.page).to_have_url(re.compile(rf"[?&]tag={re.escape(topic)}\b"))
                for item in self._items.all():
                    has_topic = topic in (item.get_attribute("data-tags") or "").split()
                    expect(item).to_be_visible() if has_topic else expect(item).to_be_hidden()
            self._all_topics_chip.click()
            for item in self._items.all():
                expect(item).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"A topic filter shows the wrong notes: {e}")
            raise

    def check_notes_contain_no_active_html(self) -> None:
        """No note turns its Markdown into active HTML: HTML written in a note is shown as text."""
        count = self._note_count()
        try:
            for index in range(count):
                title = self._open_note_from_list(index)
                expect(self._note_title).to_be_visible()
                active = self._articles.evaluate_all(_ACTIVE_HTML_JS)
                self._logger.info(f"Active HTML in '{title}': {active or 'none'}.")
                assert not active, f"The note '{title}' contains active HTML: {active}"
                self._back_to_list()
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
