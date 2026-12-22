"""
The results of a run for the site's own test report page (/report/): dist/report/results.json, next to the
built site, so the GitHub Actions run publishes them together with the version it has just tested.

Registered by the main pytest process only (with pytest-xdist the workers send their reports there). Every
test carries its title, area, device and variant in user_properties (set in conftest when it is collected),
because the main process of a parallel run does not collect the tests itself.

A whole run has two stages: the main one writes the file, the performance one (run after it, alone) adds its
tests to it.
"""

import datetime
import json
import logging
import os
import platform
from importlib.metadata import version
from pathlib import Path
from typing import Any

import pytest

logger = logging.getLogger("SiteReport")

# the areas in the order the report page shows them
AREAS = ("ui", "security", "accessibility", "performance", "api")
# what a test can record with the record_measurement fixture (conftest), shown in the performance panel of the page
MEASUREMENTS = ("web_vitals", "page_weight", "core_draws")


class SiteReport:
    def __init__(self, output: Path, devices: dict[str, str], budgets: dict[str, Any], add_to_main_run: bool = False):
        self._output = output
        self._devices = devices
        self._budgets = budgets
        self._add_to_main_run = add_to_main_run
        self._tests: dict[str, dict[str, Any]] = {}
        self._started = datetime.datetime.now(datetime.UTC)

    # ------------------------------------ internal helper utilities ------------------------------------
    @staticmethod
    def _github() -> dict[str, Any]:
        """Commit and run of GitHub Actions (empty for a local run)."""
        if os.environ.get("GITHUB_ACTIONS") != "true":
            return {"ci": False}
        server = os.environ.get("GITHUB_SERVER_URL", "https://github.com")
        repository = os.environ.get("GITHUB_REPOSITORY", "")
        sha = os.environ.get("GITHUB_SHA", "")
        run_id = os.environ.get("GITHUB_RUN_ID", "")
        return {
            "ci": True,
            "commit": sha[:7],
            "commitUrl": f"{server}/{repository}/commit/{sha}" if repository and sha else "",
            "runUrl": f"{server}/{repository}/actions/runs/{run_id}" if repository and run_id else "",
            "runNumber": os.environ.get("GITHUB_RUN_NUMBER", ""),
        }

    @staticmethod
    def _status(phases: dict[str, str]) -> str:
        if "failed" in phases.values():
            return "failed"
        if "skipped" in (phases.get("setup"), phases.get("call")):
            return "skipped"
        return "passed"

    def _rows(self) -> list[dict[str, Any]]:
        rows = []
        for nodeid, test in self._tests.items():
            properties = test["properties"]
            row = {
                "title": properties.get("title", nodeid),
                "area": properties.get("area", "ui"),
                "variant": properties.get("variant", ""),
                "project": properties.get("device", ""),
                "status": self._status(test["phases"]),
                "duration": round(test["duration"] * 1000),
                "retries": 0,
            }
            measured = {name: properties[name] for name in MEASUREMENTS if name in properties}
            if measured:
                row["measured"] = measured
            area = properties.get("area")
            rows.append((AREAS.index(area) if area in AREAS else len(AREAS), nodeid, row))
        return [row for *_, row in sorted(rows, key=lambda item: item[:2])]

    def _main_run(self) -> dict[str, Any] | None:
        """The results of the main stage, which the performance stage joins (None if it has not been run)."""
        if not self._output.exists():
            return None
        return json.loads(self._output.read_text(encoding="utf-8"))

    # ------------------------------------ pytest hooks ------------------------------------
    def pytest_runtest_logreport(self, report: pytest.TestReport) -> None:
        test = self._tests.setdefault(report.nodeid, {"phases": {}, "duration": 0.0, "properties": {}})
        test["phases"][report.when] = report.outcome
        test["duration"] += report.duration
        test["properties"].update(dict(report.user_properties))

    def pytest_sessionfinish(self, session: pytest.Session, exitstatus: int) -> None:
        rows = self._rows()
        if not rows:
            return
        if not self._output.parent.parent.exists():
            logger.warning(f"No built site in {self._output.parent.parent} - the results for /report/ are not written.")
            return
        duration = round((datetime.datetime.now(datetime.UTC) - self._started).total_seconds() * 1000)
        if self._add_to_main_run:
            main_run = self._main_run()
            if main_run is None:
                logger.warning(f"No results of the main run in {self._output} - run it first; the performance results are not written.")
                return
            stages_rows = [row for row in main_run["tests"] if row["area"] != "performance"] + rows
            # the report page lists the tests by area: keep that order (a stable sort keeps the order inside an area)
            rows = sorted(stages_rows, key=lambda row: AREAS.index(row["area"]) if row["area"] in AREAS else len(AREAS))
            duration += main_run["duration"]
        totals = {status: sum(1 for row in rows if row["status"] == status) for status in ("passed", "failed", "skipped")}
        results = {
            "generated": datetime.datetime.now(datetime.UTC).isoformat(timespec="seconds"),
            "duration": duration,
            "totals": {"total": len(rows), **totals, "flaky": 0},
            "runner": {"pytest": pytest.__version__, "playwright": version("playwright"), "python": platform.python_version()},
            **self._github(),
            "projects": [{"name": name, "device": device} for name, device in self._devices.items()],
            # the budgets of config/performance.yaml, with the same names
            "budgets": self._budgets,
            "tests": rows,
        }
        self._output.parent.mkdir(parents=True, exist_ok=True)
        self._output.write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
        logger.info(f"Results for the test report page written to {self._output} ({len(rows)} tests).")
