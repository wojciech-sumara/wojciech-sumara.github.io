import logging

from playwright.sync_api import Page, expect

from helpers.helpers import scroll_to_middle

# elements that can run code or load something: none of them may come out of text typed by a visitor
_ACTIVE_HTML_JS = """root => {
    const tags = [...root.querySelectorAll('script, img, svg, iframe, frame, object, embed, video, audio, link, style')];
    const handlers = [...root.querySelectorAll('*')].filter(el => [...el.attributes].some(a => a.name.startsWith('on')));
    return [...tags, ...handlers].map(el => el.outerHTML.slice(0, 120));
}"""


class TerminalPage:
    """The terminal of the Cybersecurity section: the typed intro, then a prompt for commands."""

    def __init__(self, page: Page):
        self.page = page
        self._logger = logging.getLogger("TerminalPage")
        self._terminal = page.locator("[data-terminal]")
        self._intro = page.locator("[data-terminal-out]")
        self._prompt = page.locator("[data-terminal-form]")
        self._input = page.locator("[data-terminal-input]")
        self._log = page.locator("[data-terminal-log]")
        self._log_lines = page.locator("[data-terminal-log] > *")
        self._log_links = page.locator("[data-terminal-log] a")
        self._help_button = page.locator("[data-term-help-btn]")
        self._help_commands = page.locator("[data-term-run]")

    # ------------------------------------ internal helper utilities ------------------------------------
    def _lines_after(self, start: int) -> list[str]:
        return self._log_lines.all_inner_texts()[start:]

    # ------------------------------------ actions ------------------------------------
    def scroll_to_terminal(self) -> None:
        self._logger.info("Scrolling to the terminal.")
        scroll_to_middle(self._terminal)

    def wait_for_prompt(self) -> None:
        """The intro is typed when the terminal comes into view; the prompt appears after it."""
        self._logger.info("Waiting for the prompt of the terminal.")
        try:
            expect(self._prompt).to_be_visible(timeout=30000)
        except AssertionError as e:
            self._logger.error(f"The terminal did not show its prompt: {e}")
            raise

    def run_command(self, command: str) -> None:
        """Types the command, presses Enter and waits until it has answered (the log is busy while it runs)."""
        self._logger.info(f"Running the command '{command}'.")
        before = self._log_lines.count()
        self._input.fill(command)
        self._input.press("Enter")
        if command.strip() == "clear":
            expect(self._log_lines).to_have_count(0)
        else:
            expect(self._log_lines).not_to_have_count(before)
        expect(self._log).not_to_have_attribute("aria-busy", "true")

    def follow_last_link_in_answer(self) -> None:
        """Clicks the last link a command printed (e.g. the one at the end of "traceroute")."""
        self._logger.info("Following the last link in the answer of the terminal.")
        self._log_links.last.click()
        self.page.wait_for_load_state("load")

    def get_listed_commands(self) -> list[str]:
        """The commands from the "i" list of the terminal."""
        self._help_button.click()
        commands = self._help_commands.evaluate_all("buttons => buttons.map(b => b.dataset.termRun || '')")
        self._help_button.click()
        self._logger.info(f'Commands in the "i" list: {commands}')
        return commands

    # ------------------------------------ assertions ------------------------------------
    def check_intro_finished(self) -> None:
        self._logger.info("Checking that the intro reached [OK] and the prompt is shown.")
        try:
            expect(self._intro).to_contain_text("[OK]", timeout=30000)
            expect(self._prompt).to_be_visible()
        except AssertionError as e:
            self._logger.error(f"The intro of the terminal did not finish: {e}")
            raise

    def check_answer_contains(self, text: str) -> None:
        self._logger.info(f"Checking that the terminal answered '{text}'.")
        try:
            expect(self._log).to_contain_text(text)
        except AssertionError as e:
            self._logger.error(f"The terminal did not answer '{text}': {e}")
            raise

    def check_each_command_answers(self, commands: list[str]) -> None:
        """Every command prints an answer under its echo ("clear" empties the log), none is unknown."""
        try:
            assert commands, 'The "i" list of the terminal is empty'
            for command in commands:
                start = 0 if command == "clear" else self._log_lines.count()
                self.run_command(command)
                answer = self._lines_after(start)[1:]
                self._logger.info(f"'{command}' answered {len(answer)} line(s): {answer[:2]}")
                assert command == "clear" or answer, f"The command '{command}' printed nothing"
                assert not any("command not found" in line for line in answer), f"The listed command '{command}' is unknown"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_typed_text_is_printed_as_text(self, text: str) -> None:
        """The visitor's input comes back as plain text: the same characters, no elements made from it."""
        self._logger.info(f"Checking that the typed text is printed as text: {text!r}.")
        try:
            expect(self._log).to_contain_text(text)
            active = self._log.evaluate(_ACTIVE_HTML_JS)
            assert not active, f"The typed text became HTML in the terminal: {active}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
