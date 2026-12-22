"""
Collects what goes wrong in the browser while a test runs.

For every registered page: HTTP responses with an error status, requests that failed, JavaScript errors,
console errors and dialogs (alert / confirm / prompt). This site never opens a dialog, so a dialog means
that something on the page ran code it should not: an XSS payload that worked. Dialogs are dismissed at once.

Issues that a test expects (e.g. the 404 status of a page that does not exist) are tolerated: they are
logged as warnings and do not fail the test. Everything else fails it in assert_no_bad_responses().
"""

import logging
import re
from collections.abc import Callable
from typing import Any
from urllib.parse import urlparse

from playwright.sync_api import ConsoleMessage, Dialog, Page, Request, Response

logger = logging.getLogger(__name__)

# an issue (dict) -> why it is fine, or None when it is not
Tolerance = Callable[[dict[str, Any]], str | None]


class BadResponses:
    def __init__(self, tolerances: list[Tolerance] | None = None):
        self._logger = logging.getLogger("BadResponses")
        self.bad_responses: list[dict[str, Any]] = []
        self.tolerated: list[dict[str, Any]] = []
        self._tolerances = list(tolerances or [])
        self._handlers: dict[Page, dict[str, Callable]] = {}

    # ------------------------------------ internal helper utilities ------------------------------------
    def _record(self, issue: dict[str, Any]) -> None:
        for tolerance in self._tolerances:
            reason = tolerance(issue)
            if reason:
                self._logger.warning(f"Tolerated ({reason}): {issue}")
                self.tolerated.append(issue)
                return
        self.bad_responses.append(issue)

    @staticmethod
    def _page_url(page: Page) -> str:
        try:
            return page.url
        except Exception:
            return "<unknown>"

    # ------------------------------------ actions ------------------------------------
    def add_page(self, page: Page) -> None:
        """Starts collecting the issues of the page (also of pages it opens: register them with add_page too)."""

        def _on_response(response: Response) -> None:
            if response.status >= 400:
                self._record(
                    {
                        "type": "response",
                        "url": response.url,
                        "status": response.status,
                        "resource": response.request.resource_type,
                        "page_url": self._page_url(page),
                    }
                )

        def _on_requestfailed(request: Request) -> None:
            self._record(
                {
                    "type": "requestfailed",
                    "url": request.url,
                    "resource": request.resource_type,
                    "error": request.failure,
                    "page_url": self._page_url(page),
                }
            )

        def _on_pageerror(error: Exception) -> None:
            self._record({"type": "pageerror", "error": str(error), "page_url": self._page_url(page)})

        def _on_console(message: ConsoleMessage) -> None:
            if message.type == "error":
                self._record(
                    {
                        "type": "console",
                        "text": message.text,
                        "source": message.location.get("url", ""),
                        "page_url": self._page_url(page),
                    }
                )

        def _on_dialog(dialog: Dialog) -> None:
            self._record({"type": "dialog", "kind": dialog.type, "message": dialog.message, "page_url": self._page_url(page)})
            try:
                dialog.dismiss()
            except Exception:
                self._logger.exception("Failed to dismiss a dialog")

        handlers: dict[str, Callable] = {
            "response": _on_response,
            "requestfailed": _on_requestfailed,
            "pageerror": _on_pageerror,
            "console": _on_console,
            "dialog": _on_dialog,
        }
        for event_name, handler in handlers.items():
            page.on(event_name, handler)  # type: ignore[call-overload]  # one handler type per event name
        self._handlers[page] = handlers

    def detach(self) -> None:
        """Stops collecting on all pages. Safe to call more than once (pages may be closed already)."""
        for page, handlers in list(self._handlers.items()):
            for event_name, handler in handlers.items():
                try:
                    page.remove_listener(event_name, handler)  # type: ignore[call-overload]
                except Exception:
                    self._logger.debug(f"Could not detach the {event_name} handler (page closed?)")
            self._handlers.pop(page, None)

    # ------------------------------------ assertions ------------------------------------
    def assert_no_bad_responses(self) -> None:
        if not self.bad_responses:
            self._logger.info(f"No bad responses or browser errors ({len(self.tolerated)} tolerated).")
            return
        for issue in self.bad_responses:
            kind = issue.get("type")
            if kind == "response":
                self._logger.error(f"Bad response: {issue['status']} [{issue['resource']}] {issue['url']} (page: {issue['page_url']})")
            elif kind == "requestfailed":
                self._logger.error(f"Request failed: {issue['url']} error={issue.get('error')} (page: {issue['page_url']})")
            elif kind == "pageerror":
                self._logger.error(f"Page error: {issue['error']} (page: {issue['page_url']})")
            elif kind == "console":
                self._logger.error(f"Console error: {issue['text']} (page: {issue['page_url']})")
            elif kind == "dialog":
                self._logger.error(
                    f"Dialog opened - did an XSS payload run? {issue['kind']}('{issue['message']}') (page: {issue['page_url']})"
                )
            else:
                self._logger.error(f"Captured issue: {issue}")
        raise AssertionError(f"Invalid responses or browser errors found: {self.bad_responses}")


# ------------------------------------ tolerances ------------------------------------
def _is_page_address(url: str) -> bool:
    """An address of a page, not of a file: no extension in its last part ("/", "/log/", "/missing/page")."""
    path = urlparse(url).path
    return bool(url) and not re.search(r"\.[A-Za-z0-9]{1,8}$", path)


def expected_not_found_document(issue: dict[str, Any]) -> str | None:
    """A page that does not exist answers 404 (and the browser logs that status in the console): expected
    in tests that open a missing address on purpose (marker expects_not_found). Chromium logs it on the missing page
    itself; WebKit logs it while the page is still the previous one (or about:blank), naming the missing address."""
    if issue["type"] == "response" and issue["status"] == 404 and issue["resource"] == "document":
        return "the test opens a missing page on purpose"
    if issue["type"] == "console" and "status of 404" in issue["text"]:
        source = issue.get("source", "")
        if source == issue.get("page_url") or _is_page_address(source):
            return "the browser logs the 404 of the missing page"
    return None


# how each engine reports a request it cut off itself: Chromium, Firefox, WebKit
_ABORTED_ERRORS = ("ERR_ABORTED", "NS_BINDING_ABORTED", "cancelled")
# Firefox also logs a font cut off that way in the console, with the code of NS_BINDING_ABORTED
_FONT_ABORTED_RE = re.compile(r"downloadable font: download failed .*status=2152398850")


def aborted_request(issue: dict[str, Any]) -> str | None:
    """A request cut off because the test moved on (navigation, reload, the page closing) is not an error of the site."""
    if issue["type"] == "requestfailed" and any(error in str(issue.get("error")) for error in _ABORTED_ERRORS):
        return "request aborted by a navigation"
    if issue["type"] == "console" and _FONT_ABORTED_RE.search(issue["text"]):
        return "font download aborted by a navigation"
    return None


def blocked_by_content_security_policy(issue: dict[str, Any]) -> str | None:
    """The browser refused code because of the Content Security Policy (and says so in the console): expected in
    tests that inject code on purpose to see the policy stop it (marker expects_csp_violation)."""
    if issue["type"] == "console" and "Content Security Policy" in issue["text"]:
        return "the test injects code that the policy must refuse"
    return None


def script_not_run_without_javascript(issue: dict[str, Any]) -> str | None:
    """With JavaScript turned off, Chromium cancels the scripts the page preloads (reported as failed requests): expected
    in tests that open the site without JavaScript (marker javascript_disabled)."""
    if issue["type"] == "requestfailed" and issue["resource"] == "script":
        return "JavaScript is turned off: the browser does not load scripts"
    return None
