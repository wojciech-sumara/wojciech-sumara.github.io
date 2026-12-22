"""Test data from the JSON files in test_data/: what the site should contain and the inputs of the tests."""

import json
from functools import cache
from pathlib import Path

TEST_DATA_DIR = Path(__file__).parent


def _load(name: str) -> dict:
    path = TEST_DATA_DIR / name
    if not path.exists():
        raise FileNotFoundError(f"The file does not exist: {path}")
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


@cache
def load_site_data() -> dict:
    """Expected content of the site from test_data/site.json: name, sections, subpages, Polish texts, page addresses."""
    return _load("site.json")


def load_page_addresses() -> dict[str, str]:
    """Pages for parametrized tests: {id: address relative to the site}, e.g. {'home': './', 'report': 'report/'}."""
    return dict(load_site_data()["pages"])


def load_xss_payloads() -> dict[str, str]:
    """XSS payloads from test_data/xss_payloads.json: {id: payload}."""
    return dict(_load("xss_payloads.json")["payloads"])


def load_report_sample() -> dict:
    """A made-up test run for the report page (test_data/report_results.json, without the comment)."""
    data = _load("report_results.json")
    data.pop("_comment", None)
    return data


def load_long_report_sample(extra_tests: int = 150) -> dict:
    """The sample run with many more tests (each on both devices): its table on the report page is many screens
    tall, as it is for the real run of the site."""
    data = load_report_sample()
    long_run = [
        {"title": f"Report sample: a test of a long run, number {i + 1}.", "area": "ui", "variant": "", "project": device}
        | {"status": "passed", "duration": 1000, "retries": 0}
        for i in range(extra_tests)
        for device in ("desktop", "mobile")
    ]
    data["tests"] = long_run + data["tests"]
    data["totals"] = data["totals"] | {"total": data["totals"]["total"] + len(long_run), "passed": data["totals"]["passed"] + len(long_run)}
    return data
