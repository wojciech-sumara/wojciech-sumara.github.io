import pytest

from pages.report_page import ReportPage
from pages.site_layout_page import SiteLayoutPage
from test_data.data_loader import load_long_report_sample, load_report_sample

pytestmark = pytest.mark.ui

REPORT_SAMPLE = load_report_sample()
LONG_REPORT_SAMPLE = load_long_report_sample()
NO_REPORT_YET = {"pending": True}


@pytest.mark.cross_browser
def test_report_page_shows_results_of_a_run(site_test_page):
    """The test report page shows the status, the score and every test of a run."""
    report = ReportPage(site_test_page)
    report.serve_results(REPORT_SAMPLE)
    report.open()
    report.check_results_are_shown(REPORT_SAMPLE)


def test_report_page_shows_measured_performance(site_test_page):
    """The test report page shows the measured performance of every page against its budget."""
    report = ReportPage(site_test_page)
    report.serve_results(REPORT_SAMPLE)
    report.open()
    report.check_performance_is_shown(REPORT_SAMPLE)


def test_report_page_folds_results_by_area(site_test_page):
    """The results by device start folded by kind of test; a click opens one with its tests, another click folds it."""
    report = ReportPage(site_test_page)
    report.serve_results(REPORT_SAMPLE)
    report.open()
    report.check_result_areas_are_folded(REPORT_SAMPLE)
    report.toggle_result_area("security")
    report.check_result_area_is_open(REPORT_SAMPLE, "security")
    report.toggle_result_area("security")
    report.check_result_areas_are_folded(REPORT_SAMPLE)


@pytest.mark.reduced_motion
def test_report_page_shows_every_part_of_a_long_run(site_test_page):
    """Every part of the test report page appears while scrolling, also for a long run with all its results open."""
    report = ReportPage(site_test_page)
    layout = SiteLayoutPage(site_test_page)
    report.serve_results(LONG_REPORT_SAMPLE)
    report.open()
    report.open_all_result_areas(LONG_REPORT_SAMPLE)
    layout.scroll_through_the_page()


def test_report_page_explains_missing_report(site_test_page):
    """Before the first run the test report page explains where the results come from."""
    report = ReportPage(site_test_page)
    report.serve_results(NO_REPORT_YET)
    report.open()
    report.check_no_report_yet_is_explained()
