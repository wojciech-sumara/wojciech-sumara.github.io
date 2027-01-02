import logging
import re

from playwright.sync_api import Page, expect

from helpers.helpers import scroll_to_middle

_AI_URL_RE = re.compile(r"/ai/(\?.*)?$")
# The timeline lights up on the first frame after a scroll. On GitHub's runner WebKit, busy with the big bang on the
# processor, drew that frame only after more than the usual 10 s.
_LIGHT_UP_TIMEOUT_MS = 30000

# How much of the big bang's canvas is lit: the share of its pixels brighter than a faint glow (alpha 0-255).
_CANVAS_LIT_JS = """(canvas) => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let lit = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 80) lit++;
    return lit / (data.length / 4);
}"""

# The loss curve of the mini model: the height (0 at the top of the chart, 110 at the bottom) of its first and last
# point. A lower loss is drawn lower.
_LOSS_ENDS_JS = """(line) => {
    const points = (line.getAttribute('points') || '').trim().split(/\\s+/).filter(Boolean).map((p) => Number(p.split(',')[1]));
    return points.length ? { first: points[0], last: points[points.length - 1], count: points.length } : null;
}"""

# The text of an element in the page's language only (the page holds both; CSS hides the other).
_VISIBLE_TEXT_JS = "(el) => el.innerText.trim()"


class AiPage:
    """The AI page (ai/): how AI began, how it works, where it is going and what agents are. A big bang whose particles
    settle into a neural network, a timeline that lights up while scrolling, a small network to try, a tokenizer, a mini
    language model that learns in the browser and an agent at work."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("AiPage")
        self._title = page.locator("h1.page__title")
        self._parts = page.locator(".ai-part")
        # the big bang
        self._bang = page.locator("[data-bang]")
        self._bang_canvas = page.locator("[data-bang-canvas]")
        self._bang_still = page.locator(".ai-hero__still")
        self._bang_replay = page.locator("[data-bang-replay]")
        # the timeline
        self._events = page.locator(".ai-event")
        self._year = page.locator("[data-ai-year]")
        # the network to try
        self._playground = page.locator("[data-playground]")
        self._play_inputs = page.locator("[data-play-input]")
        self._play_outs = page.locator("[data-play-out]")
        self._play_live = page.locator("[data-play-live]")
        # the tokenizer
        self._tokens = page.locator("[data-tokens]")
        self._tokens_input = page.locator("[data-tokens-input]")
        self._tokens_count = page.locator("[data-tokens-count]")
        self._token_chips = page.locator("[data-tokens-list] .ai-token")
        self._map_lit = page.locator("[data-map-point].is-lit")
        # the mini model
        self._lab = page.locator("[data-lab]")
        self._train = page.locator("[data-train]")
        self._train_status = page.locator("[data-train-status]")
        self._step = page.locator("[data-lab-step]")
        self._loss_line = page.locator("[data-loss-line]")
        self._samples = page.locator("[data-samples] li")
        self._chat_input = page.locator("[data-chat-input]")
        self._messages = page.locator("[data-chat-log] .ai-msg")
        self._bot_messages = page.locator("[data-chat-log] .ai-msg--bot")
        self._typing = page.locator("[data-chat-log] .ai-msg.is-typing")
        self._candidates = page.locator("[data-cands]")
        self._candidate_items = page.locator("[data-cands-list] .ai-cand")
        self._picked_candidate = page.locator("[data-cands-list] .ai-cand.is-picked .ai-cand__word")
        self._candidates_word = page.locator("[data-cands-word]")
        # the agent
        self._agent = page.locator("[data-agent]")
        self._agent_lines = page.locator("[data-agent] .ai-line")
        self._agent_done = page.locator("[data-agent-done]")
        self._agent_replay = page.locator("[data-agent-replay]")
        # what needs JavaScript
        self._needs_js = page.locator("[data-needs-js]")
        self._event_cards = page.locator(".ai-event__card")

    def _event(self, year: int):
        return self.page.locator(f'.ai-event[data-year="{year}"]')

    def _answer_words(self):
        return self._bot_messages.last.locator(".ai-word")

    # ------------------------------------ actions ------------------------------------
    def open(self) -> None:
        self._logger.info("Opening the AI page.")
        self.page.goto("ai/")
        self.page.wait_for_load_state("load")

    def take_over_page_clock(self) -> None:
        """The page's timers run on Playwright's clock, as usual until it is moved on (call before opening the page)."""
        self._logger.info("Taking over the page's clock.")
        self.page.clock.install()

    def run_page_clock(self, ms: int) -> None:
        """Runs the page's clock on at once: every timer that falls due meanwhile fires."""
        self._logger.info(f"Running the page's clock on by {ms} ms.")
        self.page.clock.run_for(ms)

    def replay_big_bang(self) -> None:
        self._logger.info("Playing the big bang again.")
        self._bang_replay.click()

    def scroll_to_timeline_event(self, year: int) -> None:
        self._logger.info(f"Scrolling the timeline to {year}.")
        scroll_to_middle(self._event(year).locator(".ai-event__node"))

    def scroll_to_playground(self) -> None:
        self._logger.info("Scrolling to the network to try.")
        scroll_to_middle(self._playground)

    def set_playground_inputs(self, values: list[int]) -> None:
        """Sets the network's three inputs (0-100 %) with their sliders."""
        self._logger.info(f"Setting the network's inputs to {values} %.")
        for i, value in enumerate(values):
            self._play_inputs.nth(i).fill(str(value))

    def scroll_to_tokens(self) -> None:
        self._logger.info("Scrolling to the tokenizer.")
        scroll_to_middle(self._tokens)

    def type_sentence(self, text: str) -> None:
        self._logger.info(f"Typing the sentence '{text}' into the tokenizer.")
        self._tokens_input.fill(text)

    def scroll_to_mini_model(self) -> None:
        self._logger.info("Scrolling to the mini model.")
        scroll_to_middle(self._train)

    def train_model(self) -> None:
        self._logger.info("Starting to train the mini model.")
        self._train.click()

    def ask(self, question: str) -> None:
        """Asks the mini model a question and waits until it has written its whole answer."""
        self._logger.info(f"Asking the mini model: '{question}'.")
        self._chat_input.fill(question)
        self._chat_input.press("Enter")
        expect(self._typing).to_have_count(0, timeout=15000)

    def pick_answer_word(self, index: int) -> str:
        """Picks a word the model wrote in its last answer (to see the words it weighed); returns the word."""
        word = self._answer_words().nth(index)
        text = word.inner_text().strip()
        self._logger.info(f"Picking the word '{text}' of the answer.")
        word.click()
        return text

    def scroll_to_agent(self) -> None:
        self._logger.info("Scrolling to the agent at work.")
        scroll_to_middle(self._agent)

    def replay_agent(self) -> None:
        self._logger.info("Running the agent's task again.")
        self._agent_replay.click()

    # ------------------------------------ assertions ------------------------------------
    def check_page_is_shown(self, title: str, parts: list[str]) -> None:
        """The page has its title (in the page's language) and all its parts, in this order, each with a heading."""
        self._logger.info(f"Checking the page '{title}': {len(parts)} parts.")
        try:
            expect(self.page).to_have_url(_AI_URL_RE)
            expect(self._title).to_have_text(title, use_inner_text=True, ignore_case=True)
            expect(self._parts).to_have_count(len(parts))
            for i, part in enumerate(parts):
                expect(self._parts.nth(i)).to_have_id(part)
                expect(self._parts.nth(i).locator("h2")).not_to_be_empty()
        except AssertionError as e:
            self._logger.error(f"The page is not shown properly: {e}")
            raise

    def check_big_bang_becomes_network(self) -> None:
        """The big bang runs from the explosion to a living network: the canvas is lit and "Play again" appears."""
        self._logger.info("Waiting for the big bang to become a neural network.")
        try:
            expect(self._bang).to_have_attribute("data-state", re.compile(r"^(exploding|forming|alive)$"))
            # a few seconds of animation, but a slow, busy machine draws only a few frames a second
            expect(self._bang).to_have_attribute("data-state", "alive", timeout=60000)
            expect(self._bang_replay).to_be_visible()
            expect(self._bang_still).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The big bang did not become a network: {e}")
            raise
        lit = self._bang_canvas.evaluate(_CANVAS_LIT_JS)
        self._logger.info(f"Share of the canvas lit by the network: {lit:.4f}.")
        assert lit > 0.001, f"The network is not drawn on the canvas (share of lit pixels: {lit:.5f})"

    def check_big_bang_starts_again(self) -> None:
        """After "Play again" the show starts over from the explosion, and the button waits for its end."""
        self._logger.info("Checking that the big bang starts again.")
        try:
            expect(self._bang).to_have_attribute("data-state", re.compile(r"^(exploding|forming)$"))
            expect(self._bang_replay).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The big bang did not start again: {e}")
            raise

    def check_big_bang_drawn_at_once(self) -> None:
        """With reduced motion the network is drawn at once, finished and still, with nothing to play again."""
        self._logger.info("Checking the network drawn at once.")
        try:
            expect(self._bang).to_have_attribute("data-state", "static")
            expect(self._bang_replay).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The network is not drawn at once: {e}")
            raise
        lit = self._bang_canvas.evaluate(_CANVAS_LIT_JS)
        assert lit > 0.001, f"The network is not drawn on the canvas (share of lit pixels: {lit:.5f})"

    def check_no_event_lit(self) -> None:
        self._logger.info("Checking that no event of the timeline is lit yet.")
        expect(self.page.locator(".ai-event.is-lit")).to_have_count(0)

    def check_timeline_lit_up_to(self, year: int, years: list[int]) -> None:
        """The events up to `year` are lit, the last one not yet, and the year beside the rail has reached it."""
        self._logger.info(f"Checking the timeline lit up to {year}.")
        try:
            expect(self._events).to_have_count(len(years))
            for y in years:
                if y <= year:
                    expect(self._event(y)).to_have_class(re.compile(r"\bis-lit\b"), timeout=_LIGHT_UP_TIMEOUT_MS)
            if years[-1] > year:
                expect(self._event(years[-1])).not_to_have_class(re.compile(r"\bis-lit\b"))
            later = [y for y in years if y > year]
            expect(self._year).to_have_text(re.compile(r"^\d{4}$"))
        except AssertionError as e:
            self._logger.error(f"The timeline is not lit up to {year}: {e}")
            raise
        shown = int(self._year.inner_text())
        assert year <= shown <= (later[0] if later else year), f"The year beside the rail shows {shown}, expected {year} or a little later"

    def check_winters(self, winters: list[int]) -> None:
        """The AI winters are marked on the timeline."""
        self._logger.info(f"Checking the winters: {winters}.")
        years = [int(y) for y in self.page.locator(".ai-event--winter").evaluate_all("(els) => els.map((e) => e.dataset.year)")]
        assert years == winters, f"The winters marked on the timeline are {years}, expected {winters}"
        for y in winters:
            expect(self._event(y).locator(".ai-event__chip")).to_be_visible()

    def check_playground_answers(self, answer: int) -> None:
        """The network's likelier answer is highlighted with more than 75 %, and a screen reader hears it."""
        self._logger.info(f"Checking the network's answer: answer {answer}.")
        try:
            expect(self._play_outs.nth(answer)).to_have_class(re.compile(r"\bis-top\b"))
            expect(self._play_outs.nth(1 - answer)).not_to_have_class(re.compile(r"\bis-top\b"))
            name = self._play_outs.nth(answer).locator(".ai-out__name").evaluate(_VISIBLE_TEXT_JS)
            expect(self._play_live).to_have_text(re.compile(rf"^{re.escape(name)}: \d+%$"))
        except AssertionError as e:
            self._logger.error(f"The network did not answer as expected: {e}")
            raise
        percent = int(self._play_outs.nth(answer).locator("[data-play-p]").inner_text().rstrip("%"))
        assert percent > 75, f"The network is only {percent} % sure"

    def check_sentence_in_tokens(self, sentence: str) -> None:
        """The sentence is cut into tokens: as many chips as counted, each with its number, together the sentence."""
        self._logger.info(f"Checking the tokens of '{sentence}'.")
        try:
            expect(self._tokens_count).to_have_text(re.compile(r"^\d+$"), timeout=15000)
            count = int(self._tokens_count.inner_text())
            expect(self._token_chips).to_have_count(count)
        except AssertionError as e:
            self._logger.error(f"The sentence is not cut into tokens: {e}")
            raise
        texts = self._token_chips.locator(".ai-token__text").all_inner_texts()
        ids = self._token_chips.locator(".ai-token__id").all_inner_texts()
        assert "".join(texts) == sentence.replace(" ", ""), f"The tokens {texts} do not make up the sentence '{sentence}'"
        assert all(i.isdigit() for i in ids), f"Some tokens have no number: {ids}"
        assert 1 < count < len(sentence), f"{count} tokens for a sentence of {len(sentence)} characters"

    def check_map_lights(self, points: list[str]) -> None:
        """The map of meanings lights up the words it knows from the sentence."""
        self._logger.info(f"Checking the lit points of the map: {points}.")
        try:
            expect(self._map_lit).to_have_count(len(points))
        except AssertionError as e:
            self._logger.error(f"The map lights up other points: {e}")
            raise
        lit = self._map_lit.evaluate_all("(els) => els.map((e) => e.dataset.mapPoint)")
        assert sorted(lit) == sorted(points), f"The map lights up {lit}, expected {points}"

    def check_model_asks_to_be_trained(self, text: str) -> None:
        """Before it has learned anything the mini model answers that it has to be trained first."""
        self._logger.info("Checking that the untrained model asks to be trained.")
        try:
            expect(self._bot_messages.last).to_contain_text(text, use_inner_text=True)
        except AssertionError as e:
            self._logger.error(f"The untrained model did not ask to be trained: {e}")
            raise

    def check_model_learns(self, planned_steps: int, samples: int) -> None:
        """The mini model learns every planned step, its loss falls and it writes sample sentences along the way."""
        self._logger.info(f"Waiting for the mini model to learn {planned_steps} steps.")
        try:
            expect(self._lab).to_have_attribute("data-state", "training")
            expect(self._train).to_be_disabled()
            # every planned step, however long they take (a minute on a slow, busy machine)
            expect(self._lab).to_have_attribute("data-state", "trained", timeout=180000)
            expect(self._step).to_have_text(str(planned_steps))
            expect(self._samples).to_have_count(samples)
            expect(self._train).to_be_enabled()
        except AssertionError as e:
            self._logger.error(f"The mini model did not learn: {e}")
            raise
        ends = self._loss_line.evaluate(_LOSS_ENDS_JS)
        self._logger.info(f"The loss curve: {ends}.")
        assert ends and ends["count"] > 50, f"The loss curve is not drawn: {ends}"
        # drawn from the top (the highest loss) down: at least half of the way down by the end
        assert ends["last"] - ends["first"] > 45, f"The loss did not fall enough: {ends}"

    def check_answer(self, starts: str) -> None:
        """The model goes on with the question turned into the start of a sentence, word by word."""
        self._logger.info(f"Checking the answer that starts with '{starts}'.")
        try:
            expect(self._bot_messages.last).to_have_text(re.compile(rf"^{re.escape(starts)}\b"), use_inner_text=True)
        except AssertionError as e:
            self._logger.error(f"The model did not answer as expected: {e}")
            raise
        words = self._answer_words().count()
        assert words >= 3, f"The model wrote only {words} word(s)"

    def check_candidates_for(self, word: str) -> None:
        """The words the model weighed for a word it wrote: up to five, the word it picked among them."""
        self._logger.info(f"Checking the words weighed for '{word}'.")
        try:
            expect(self._candidates).to_be_visible()
            expect(self._candidates_word).to_have_text(word)
            expect(self._picked_candidate).to_have_text(word)
        except AssertionError as e:
            self._logger.error(f"The words weighed for '{word}' are not shown: {e}")
            raise
        count = self._candidate_items.count()
        assert 1 <= count <= 5, f"{count} words weighed, expected 1 to 5"

    def check_model_started_over(self) -> None:
        """In the other language the model knows none of the words: it is untrained again and the chat starts over."""
        self._logger.info("Checking that the mini model started over.")
        try:
            expect(self._lab).to_have_attribute("data-state", "idle")
            expect(self._messages).to_have_count(1)
            expect(self._candidates).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The mini model did not start over: {e}")
            raise

    def check_agent_works_through_its_task(self, lines: int) -> None:
        """The agent has started: its spark runs round the loop and the first lines of its task appear."""
        self._logger.info("Checking that the agent has started its task.")
        try:
            expect(self._agent).to_have_attribute("data-state", "running")
            expect(self._agent_lines).to_have_count(lines)
            expect(self._agent_done).to_have_css("opacity", "0")
        except AssertionError as e:
            self._logger.error(f"The agent did not start: {e}")
            raise

    def check_agent_task_done(self, lines: int) -> None:
        """Every line of the agent's task has been shown, it says the task is done and offers to run it again."""
        self._logger.info("Checking that the agent has done its task.")
        try:
            expect(self._agent).to_have_attribute("data-state", "done")
            expect(self._agent_lines).to_have_count(lines)
            for i in range(lines):
                expect(self._agent_lines.nth(i)).to_have_class(re.compile(r"\bis-shown\b"))
            expect(self._agent_done).to_be_visible()
            expect(self._agent_replay).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"The agent did not finish its task: {e}")
            raise

    def check_agent_task_shown_at_once(self, lines: int) -> None:
        """With reduced motion the whole task is shown at once, done, with nothing to run again."""
        self._logger.info("Checking the agent's task shown at once.")
        try:
            expect(self._agent).to_have_attribute("data-state", "done")
            expect(self._agent_lines).to_have_count(lines)
            for i in range(lines):
                expect(self._agent_lines.nth(i)).to_have_css("opacity", "1")
            expect(self._agent_done).to_be_visible()
            expect(self._agent_replay).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The agent's task is not shown at once: {e}")
            raise

    def check_readable_without_javascript(self, agent_lines: int) -> None:
        """Without JavaScript the still picture of the network, every event and the whole agent's task are shown,
        and what cannot work without scripts (the network to try, the tokenizer, the mini model) is hidden."""
        self._logger.info("Checking the AI page without JavaScript.")
        try:
            expect(self._bang_still).to_be_visible()
            for i in range(self._event_cards.count()):
                expect(self._event_cards.nth(i)).to_have_css("opacity", "1")
            for i in range(agent_lines):
                expect(self._agent_lines.nth(i)).to_be_visible()
            expect(self._agent_done).to_be_visible()
            for i in range(self._needs_js.count()):
                expect(self._needs_js.nth(i)).to_be_hidden()
        except AssertionError as e:
            self._logger.error(f"The AI page cannot be read without JavaScript: {e}")
            raise
