import logging
from urllib.parse import urljoin

import requests


class SiteClient:
    """
    HTTP client of the site under test: a requests.Session with the site's address, a default timeout and logs.

    The tests in tests/api_tests check the site without a browser: what a server answers, what a bot that
    reads the page sources sees.
    """

    def __init__(self, site_url: str, timeout: int = 15):
        self._logger = logging.getLogger("SiteClient")
        self.site_url = site_url
        # a timeout, so that a request that hangs fails the test instead of blocking the run
        self._timeout = timeout
        self._session = requests.Session()
        self._session.headers["User-Agent"] = "site-tests (pytest + requests)"

    def url(self, path: str) -> str:
        """Address on the site under test; path is relative to the site ('report/', 'og-image.jpg')."""
        return urljoin(self.site_url, path.lstrip("/"))

    def get(self, path_or_url: str) -> requests.Response:
        url = path_or_url if path_or_url.startswith(("http://", "https://")) else self.url(path_or_url)
        response = self._session.get(url, timeout=self._timeout)
        self._logger.info(f"GET {url} -> {response.status_code} ({len(response.content)} bytes)")
        return response

    def close(self) -> None:
        self._session.close()
