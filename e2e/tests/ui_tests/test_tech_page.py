"""'Under the hood' (tech/): how the site is built, tested and published. Its pipeline diagram builds itself from
particles and data packets run along it; the numbers of tests come from the latest run."""

import pytest

from config.config_loader import load_all_devices
from pages.not_found_page import NotFoundPage
from pages.report_page import ReportPage
from pages.site_layout_page import SiteLayoutPage
from pages.tech_page import TechPage
from test_data.data_loader import load_page_addresses, load_report_sample, load_site_data

pytestmark = pytest.mark.ui

SITE = load_site_data()
TECH = SITE["tech"]
PAGES = load_page_addresses()
REPORT_SAMPLE = load_report_sample()


@pytest.mark.cross_browser
@pytest.mark.parametrize("lang", ["en", "pl"])
def test_tech_page_opens_from_more_menu(site_test_page, lang):
    """ "More" in the menu opens "Under the hood", with all its parts, in the language chosen on the site."""
    layout = SiteLayoutPage(site_test_page)
    tech = TechPage(site_test_page)
    layout.open_page(PAGES["home"])
    layout.switch_language(lang)
    layout.follow_more_link(PAGES["tech"])
    tech.check_page_is_shown(TECH["title"][lang], TECH["parts"])


@pytest.mark.cross_browser
def test_pipeline_builds_itself_from_particles(site_test_page):
    """The pipeline diagram of "Under the hood" gathers from particles stage by stage, then data packets run through every stage."""
    tech = TechPage(site_test_page)
    tech.open()
    tech.scroll_to_pipeline()
    tech.check_pipeline_builds_from_particles(TECH["pipeline_stages"]["en"])
    tech.check_packets_run_through_every_stage()


@pytest.mark.desktop_only
def test_pipeline_follows_the_layout(site_test_page):
    """When the window narrows, the pipeline diagram of "Under the hood" turns from a row into a column, its particles moving with the nodes."""
    tech = TechPage(site_test_page)
    tech.open()
    tech.scroll_to_pipeline()
    tech.check_pipeline_builds_from_particles(TECH["pipeline_stages"]["en"])
    tech.resize_window(600, 900)
    tech.scroll_to_pipeline()
    tech.check_particles_sit_on_every_node()


@pytest.mark.reduced_motion
def test_pipeline_is_drawn_at_once_with_reduced_motion(site_test_page):
    """With reduced motion the pipeline diagram of "Under the hood" is drawn at once, without particles: every stage, its ring and the links."""
    tech = TechPage(site_test_page)
    tech.open()
    tech.scroll_to_pipeline()
    tech.check_pipeline_is_drawn_at_once(TECH["pipeline_stages"]["en"])


@pytest.mark.cross_browser
def test_core_builds_itself_from_falling_particles(site_test_page):
    """When the core of "Under the hood" comes into view, particles fall from above and land on its glass sphere and rings, which then keep turning."""
    tech = TechPage(site_test_page)
    tech.open()
    tech.scroll_to_core()
    tech.check_core_builds_from_falling_particles()


@pytest.mark.reduced_motion
def test_core_is_drawn_at_once_with_reduced_motion(site_test_page):
    """With reduced motion the core of "Under the hood" is drawn at once, assembled and still, with no particles falling."""
    tech = TechPage(site_test_page)
    tech.open()
    tech.scroll_to_core()
    tech.check_core_is_drawn_at_once()


def test_tech_page_shows_numbers_of_latest_run(site_test_page):
    """\"Under the hood\" shows the tests of the latest run (in all and by area) and the number of unit tests."""
    report = ReportPage(site_test_page)
    tech = TechPage(site_test_page)
    report.serve_results(REPORT_SAMPLE)
    tech.open()
    tech.scroll_to_tests()
    tech.check_numbers_of_latest_run(REPORT_SAMPLE, TECH["test_areas"])
    tech.check_unit_tests_are_counted()


def test_tech_page_says_when_there_is_no_test_run_yet(site_test_page):
    """Before the first deployment "Under the hood" shows no numbers of system tests and says they come later."""
    report = ReportPage(site_test_page)
    tech = TechPage(site_test_page)
    report.serve_results({"pending": True})
    tech.open()
    tech.scroll_to_tests()
    tech.check_no_run_yet(TECH["no_run_yet"])


@pytest.mark.desktop_only
def test_tech_page_lists_devices_the_tests_run_on(site_test_page, playwright):
    """\"Under the hood\" lists the devices the tests run on (e2e/config/site.yaml), with their browser engines and screen sizes."""
    tech = TechPage(site_test_page)
    devices = []
    for descriptor in load_all_devices().values():
        settings = playwright.devices[descriptor]
        devices.append({"name": descriptor, "engine": settings["default_browser_type"], "viewport": settings["viewport"]})
    tech.open()
    tech.check_devices(devices)


@pytest.mark.expects_not_found
def test_missing_address_example_opens_404_page(site_test_page):
    """The example of a missing address on "Under the hood" leads to the "Signal lost" page, which writes the address back."""
    tech = TechPage(site_test_page)
    not_found = NotFoundPage(site_test_page)
    tech.open()
    tech.follow_missing_address_link()
    not_found.check_signal_lost_is_shown(TECH["missing_address"])
