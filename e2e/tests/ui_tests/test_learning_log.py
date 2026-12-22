import pytest

from pages.learning_log_page import LearningLogPage

pytestmark = pytest.mark.ui


@pytest.mark.cross_browser
def test_each_note_opens_and_leads_back(site_test_page):
    """Every note of the learning log opens from its card and leads back to the list."""
    log = LearningLogPage(site_test_page)
    log.open()
    log.check_each_note_opens_and_leads_back()


def test_topic_filters_show_only_their_notes(site_test_page):
    """Each topic filter of the learning log shows only the notes with that topic."""
    log = LearningLogPage(site_test_page)
    log.open()
    log.check_each_topic_filter_shows_only_its_notes()
