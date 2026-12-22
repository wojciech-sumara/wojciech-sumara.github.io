"""
GitHub Pages answers an address that does not exist with the site's own 404.html (status 404). "vite preview"
answers with an empty 404 instead, so in the local environment the tests put GitHub's behaviour in its place:
a page address that answers 404 gets the built 404.html, with the same status.
"""

import logging
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import BrowserContext, Route

logger = logging.getLogger(__name__)

# a page address: no file extension in the last part of the path ("/", "/log/", "/missing/page")
_FILE_RE = re.compile(r"\.[A-Za-z0-9]{1,8}$")


def emulate_not_found_page(context: BrowserContext, site_url: str, not_found_page: Path) -> None:
    """Every page address of the site that answers 404 gets the content of not_found_page (dist/404.html)."""
    site = urlparse(site_url)

    def _is_page_address(url: str) -> bool:
        parsed = urlparse(url)
        return parsed.netloc == site.netloc and not _FILE_RE.search(parsed.path)

    def _handle(route: Route) -> None:
        response = route.fetch()
        if response.status == 404 and not_found_page.exists():
            logger.info(f"GitHub Pages emulation: 404 for {route.request.url} -> {not_found_page.name}")
            route.fulfill(status=404, path=not_found_page, content_type="text/html; charset=utf-8")
        else:
            route.fulfill(response=response)

    context.route(_is_page_address, _handle)
