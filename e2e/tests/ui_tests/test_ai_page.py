"""The AI page (ai/): how AI began, how it works, where it is going and what agents are. A big bang whose particles
settle into a neural network, a timeline that lights up while scrolling, a network to try, a tokenizer, a mini language
model that learns in the browser (no server, no cost) and an agent at work."""

import pytest

from pages.ai_page import AiPage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_page_addresses, load_site_data

pytestmark = pytest.mark.ui

SITE = load_site_data()
AI = SITE["ai"]
PAGES = load_page_addresses()
MODEL = AI["mini_model"]


@pytest.mark.cross_browser
@pytest.mark.parametrize("lang", ["en", "pl"])
def test_ai_page_opens_from_more_menu(site_test_page, lang):
    """ "More" in the menu opens the AI page, with all its parts, in the language chosen on the site."""
    layout = SiteLayoutPage(site_test_page)
    ai = AiPage(site_test_page)
    layout.open_page(PAGES["home"])
    layout.switch_language(lang)
    layout.follow_more_link(PAGES["ai"])
    ai.check_page_is_shown(AI["title"][lang], AI["parts"])


@pytest.mark.cross_browser
def test_big_bang_becomes_a_neural_network(site_test_page):
    """At the top of the AI page a point of light bursts and its particles settle into a living neural network, which can be played again."""
    ai = AiPage(site_test_page)
    ai.open()
    ai.check_big_bang_becomes_network()
    ai.replay_big_bang()
    ai.check_big_bang_starts_again()


@pytest.mark.reduced_motion
def test_big_bang_is_drawn_at_once_with_reduced_motion(site_test_page):
    """With reduced motion the neural network at the top of the AI page is drawn at once, finished and still."""
    ai = AiPage(site_test_page)
    ai.open()
    ai.check_big_bang_drawn_at_once()


@pytest.mark.cross_browser
def test_timeline_lights_up_while_scrolling(site_test_page):
    """The history of AI lights up event by event while scrolling, the year beside it counting on; the AI winters are marked."""
    ai = AiPage(site_test_page)
    years = AI["timeline_years"]
    ai.open()
    ai.check_no_event_lit()
    ai.scroll_to_timeline_event(1986)
    ai.check_timeline_lit_up_to(1986, years)
    ai.scroll_to_timeline_event(years[-1])
    ai.check_timeline_lit_up_to(years[-1], years)
    ai.check_winters(AI["winters"])


@pytest.mark.cross_browser
def test_network_to_try_answers_its_inputs(site_test_page):
    """The small network of the AI page tells a real bug from a flaky test by its inputs, and a screen reader hears the answer."""
    ai = AiPage(site_test_page)
    ai.open()
    ai.scroll_to_playground()
    ai.set_playground_inputs(AI["playground"]["real_bug"])
    ai.check_playground_answers(0)
    ai.set_playground_inputs(AI["playground"]["flaky_test"])
    ai.check_playground_answers(1)


@pytest.mark.cross_browser
def test_sentence_is_cut_into_tokens(site_test_page):
    """The tokenizer of the AI page cuts a sentence into numbered tokens as it is typed, and the map of meanings lights up the words it knows."""
    tokens = AI["tokens"]
    ai = AiPage(site_test_page)
    ai.open()
    ai.scroll_to_tokens()
    ai.check_sentence_in_tokens(tokens["sample"])
    ai.check_map_lights(tokens["sample_lights"])
    ai.type_sentence(tokens["typed"])
    ai.check_sentence_in_tokens(tokens["typed"])
    ai.check_map_lights(tokens["typed_lights"])


@pytest.mark.parametrize("lang", ["en", "pl"])
def test_mini_model_learns_and_answers(site_test_page, lang):
    """The mini model of the AI page learns in the browser (its loss falls), then answers a question word by word and shows the words it weighed."""
    layout = SiteLayoutPage(site_test_page)
    ai = AiPage(site_test_page)
    ai.open()
    layout.switch_language(lang)
    ai.scroll_to_mini_model()
    ai.ask(MODEL["question"][lang])
    ai.check_model_asks_to_be_trained(MODEL["needs_training"][lang])
    ai.train_model()
    ai.check_model_learns(MODEL["planned_steps"], MODEL["samples"])
    ai.ask(MODEL["question"][lang])
    ai.check_answer(MODEL["answer_starts"][lang])
    word = ai.pick_answer_word(1)
    ai.check_candidates_for(word)
    layout.switch_language("pl" if lang == "en" else "en")
    ai.check_model_started_over()


@pytest.mark.cross_browser
def test_agent_works_through_its_task(site_test_page):
    """The agent of the AI page runs round its loop (plan, act, observe, decide) through its task line by line, says it is done and can run again."""
    ai = AiPage(site_test_page)
    ai.take_over_page_clock()
    ai.open()
    ai.scroll_to_agent()
    ai.check_agent_works_through_its_task(AI["agent_lines"])
    ai.run_page_clock(30000)
    ai.check_agent_task_done(AI["agent_lines"])
    ai.replay_agent()
    ai.check_agent_works_through_its_task(AI["agent_lines"])


@pytest.mark.reduced_motion
def test_agent_task_is_shown_at_once_with_reduced_motion(site_test_page):
    """With reduced motion the agent's whole task on the AI page is shown at once, done."""
    ai = AiPage(site_test_page)
    ai.open()
    ai.scroll_to_agent()
    ai.check_agent_task_shown_at_once(AI["agent_lines"])
