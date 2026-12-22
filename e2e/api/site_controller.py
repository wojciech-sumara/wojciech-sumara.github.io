import datetime
import json
import logging
import re
import xml.etree.ElementTree as ElementTree
from urllib.parse import urljoin, urlparse

from api.site_client import SiteClient
from helpers.helpers import ico_sizes, jpeg_size, parse_head, png_size, same_site

# files a page loads: <script src>, <link href> (styles, modulepreload) and the imports inside the scripts
_HTML_SOURCE_RE = re.compile(r"""<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+\.(?:js|css))["']""", re.IGNORECASE)
_JS_IMPORT_RE = re.compile(r"""["']((?:\.{1,2}/|assets/)[^"'\s]+?\.(?:js|css))["']""")
_TITLE_RE = re.compile(r"<title>([^<]+)</title>", re.IGNORECASE)
# a crawl of the page's sources stops here: the site has far fewer files, more means a loop
MAX_SOURCES = 80
_SITEMAP_NS = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
# what a Content Security Policy must not allow for scripts: inline code, eval, any server, data: addresses
_UNSAFE_SCRIPT_SOURCES = ("'unsafe-inline'", "'unsafe-eval'", "*", "data:", "http:", "https:")
# what another site learns of the page a link came from: only the address of the site (scheme, host)
REFERRER_POLICY = "strict-origin-when-cross-origin"
# the guard against being shown in a frame of another site (public/frame-guard.js)
FRAME_GUARD = "frame-guard.js"
# <link rel> of the icons and the web manifest every page has
ICON_RELS = ("icon", "apple-touch-icon", "manifest")


class SiteController:
    """Checks of the site over plain HTTP: status codes, content types, the link preview, the page sources."""

    def __init__(self, client: SiteClient):
        self._logger = logging.getLogger("SiteController")
        self._client = client

    # ------------------------------------ internal helper utilities ------------------------------------
    @staticmethod
    def _meta(html: str, name: str) -> str | None:
        """Content of <meta property="og:..."> (attributes in any order)."""
        for tag in re.findall(r"<meta\b[^>]*>", html, re.IGNORECASE):
            if re.search(rf"""(?:property|name)=["']{re.escape(name)}["']""", tag):
                content = re.search(r"""content=["']([^"']*)["']""", tag)
                return content.group(1) if content else None
        return None

    def _on_tested_site(self, url: str) -> str:
        """The same file on the site under test: og:image always names the published site, the local build has it too."""
        return self._client.url(urlparse(url).path)

    @staticmethod
    def _page_url(production_url: str, path: str) -> str:
        """The published address of a page: './' -> the site, 'log/' -> <site>log/."""
        return production_url + ("" if path in ("", "./") else path)

    def _resolve(self, path: str, head: dict, href: str) -> str:
        """The address of a file the page names: against its <base href> when it has one (the 404 page), else the page."""
        page_url = self._client.url(path)
        return urljoin(urljoin(page_url, head["base"]) if head["base"] else page_url, href)

    @staticmethod
    def _directives(policy: str) -> dict[str, list[str]]:
        """ "default-src 'self'; img-src 'self' data:" -> {'default-src': ["'self'"], 'img-src': ["'self'", 'data:']}"""
        directives = {}
        for part in policy.split(";"):
            name, *sources = part.split()
            directives[name.lower()] = sources
        return directives

    # ------------------------------------ actions ------------------------------------
    def get_sitemap_addresses(self, path: str = "sitemap.xml") -> list[str]:
        """The page addresses listed in the sitemap (as published: <loc>)."""
        response = self._client.get(path)
        try:
            assert response.status_code == 200, f"'{path}' answered {response.status_code}"
            root = ElementTree.fromstring(response.content)
        except (AssertionError, ElementTree.ParseError) as e:
            self._logger.error(f"The sitemap cannot be read: {e}")
            raise AssertionError(f"The sitemap '{path}' cannot be read: {e}") from None
        addresses = [(loc.text or "").strip() for loc in root.findall("sm:url/sm:loc", _SITEMAP_NS)]
        self._logger.info(f"The sitemap lists {len(addresses)} address(es): {addresses}")
        return addresses

    def get_page_sources(self, path: str) -> dict[str, str]:
        """The HTML of the page and every script and style it loads (following the imports): {address: text}."""
        self._logger.info(f"Collecting the sources of '{path}'.")
        page_url = self._client.url(path)
        sources: dict[str, str] = {}
        queue = [page_url]
        while queue and len(sources) < MAX_SOURCES:
            url = queue.pop(0)
            if url in sources:
                continue
            response = self._client.get(url)
            if response.status_code != 200:
                self._logger.warning(f"Skipping {url}: status {response.status_code}.")
                continue
            sources[url] = response.text
            found = _HTML_SOURCE_RE.findall(response.text) if url == page_url else _JS_IMPORT_RE.findall(response.text)
            for link in found:
                # Vite writes the chunks of dynamic imports relative to the site root ("assets/...")
                base = self._client.site_url if link.startswith("assets/") else url
                absolute = urljoin(base, link)
                if same_site(absolute, self._client.site_url) and absolute not in sources:
                    queue.append(absolute)
        self._logger.info(f"Collected {len(sources)} source file(s) of '{path}'.")
        return sources

    def get_link_preview(self, path: str) -> dict:
        """The link preview of the page: the og:image address and the size the page declares for it."""
        html = self._client.get(path).text
        preview = {
            "image": self._meta(html, "og:image"),
            "width": self._meta(html, "og:image:width"),
            "height": self._meta(html, "og:image:height"),
        }
        self._logger.info(f"Link preview of '{path}': {preview}")
        return preview

    # ------------------------------------ assertions ------------------------------------
    def check_page_is_served_as_html(self, path: str) -> None:
        response = self._client.get(path)
        content_type = response.headers.get("Content-Type", "")
        title = _TITLE_RE.search(response.text)
        self._logger.info(
            f"Checking that '{path}' is an HTML page: {response.status_code}, {content_type}, title {title and title.group(1)!r}."
        )
        try:
            assert response.status_code == 200, f"'{path}' answered {response.status_code}, expected 200"
            assert content_type.startswith("text/html"), f"'{path}' is served as '{content_type}', expected text/html"
            assert title and title.group(1).strip(), f"'{path}' has no <title>"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_missing_address_answers_404(self, path: str) -> None:
        response = self._client.get(path)
        self._logger.info(f"Checking that the missing address '{path}' answers 404: {response.status_code}.")
        try:
            assert response.status_code == 404, f"The missing address '{path}' answered {response.status_code}, expected 404"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_report_data_is_valid_json(self, path: str) -> None:
        """The data of the report page: JSON with either "pending" (no run yet) or totals and a list of tests."""
        response = self._client.get(path)
        try:
            assert response.status_code == 200, f"'{path}' answered {response.status_code}, expected 200"
            data = json.loads(response.text)
            assert data.get("pending") is True or (isinstance(data.get("tests"), list) and isinstance(data.get("totals"), dict)), (
                f"'{path}' is neither a pending report nor a report with totals and tests: keys {sorted(data)}"
            )
        except (AssertionError, json.JSONDecodeError) as e:
            self._logger.error(f"The report data '{path}' is not valid: {e}")
            raise AssertionError(f"The report data '{path}' is not valid: {e}") from None
        self._logger.info(f"The report data is valid ({'pending' if data.get('pending') else f'{len(data["tests"])} tests'}).")

    def check_voice_line_is_mp3(self, path: str) -> None:
        """The core's voice line: an MP3 file (an ID3 tag or an MPEG audio frame at its start), not empty."""
        response = self._client.get(path)
        try:
            assert response.status_code == 200, f"'{path}' answered {response.status_code}, expected 200"
            content_type = response.headers.get("Content-Type", "")
            assert content_type == "audio/mpeg", f"'{path}' is '{content_type}', expected audio/mpeg"
            head = response.content[:3]
            assert head == b"ID3" or (len(head) >= 2 and head[0] == 0xFF and head[1] & 0xE0 == 0xE0), (
                f"'{path}' does not start like an MP3 file: {head!r}"
            )
            assert len(response.content) > 10_000, f"'{path}' is only {len(response.content)} bytes"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
        self._logger.info(f"'{path}' is an MP3 file of {len(response.content) // 1024} KB.")

    def check_link_preview_image_matches_declared_size(self, preview: dict) -> None:
        try:
            assert preview["image"], "The page has no og:image"
            response = self._client.get(self._on_tested_site(preview["image"]))
            assert response.status_code == 200, f"The link preview image answered {response.status_code}"
            content_type = response.headers.get("Content-Type", "")
            assert content_type == "image/jpeg", f"The link preview image is '{content_type}', expected image/jpeg"
            declared = (int(preview["width"] or 0), int(preview["height"] or 0))
            actual = jpeg_size(response.content)
            assert actual == declared, f"The image is {actual[0]}×{actual[1]}, the page declares {declared[0]}×{declared[1]}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise
        self._logger.info(f"The link preview image is a {actual[0]}×{actual[1]} JPEG, as declared.")

    def check_text_is_not_in_sources(self, text: str, sources: dict[str, str]) -> None:
        """Nothing that reads the sources (a bot harvesting e-mail addresses) finds the text in them."""
        self._logger.info(f"Checking that '{text[:3]}…' is in none of the {len(sources)} source file(s).")
        try:
            assert text, "Nothing to look for: the text is empty"
            assert sources, "No source files to check"
            found_in = [url for url, source in sources.items() if text in source]
            assert not found_in, f"The text is written whole in: {found_in}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_page_has_search_and_preview_tags(self, path: str, production_url: str) -> None:
        """Title, description, canonical address, link preview (Open Graph) and the English / Polish versions."""
        head = parse_head(self._client.get(path).text)
        meta, url = head["meta"], self._page_url(production_url, path)
        alternates = {link.get("hreflang"): link.get("href") for link in head["links"] if link.get("rel") == "alternate"}
        canonical = next((link.get("href") for link in head["links"] if link.get("rel") == "canonical"), None)
        self._logger.info(f"Checking the search and preview tags of '{path}': title {head['title']!r}, canonical {canonical}.")
        try:
            assert head["title"], "No <title>"
            assert 50 <= len(meta.get("description", "")) <= 170, (
                f"The description should have 50-170 characters: {meta.get('description')!r}"
            )
            assert canonical == url, f"The canonical address is {canonical}, expected {url}"
            assert meta.get("og:url") == url, f"og:url is {meta.get('og:url')}, expected {url}"
            for tag in ("og:title", "og:description", "og:image"):
                assert meta.get(tag), f"No {tag}"
            assert meta["og:image"].startswith(production_url), f"og:image {meta['og:image']} is not on {production_url}"
            expected = {"en": url, "pl": f"{url}?lang=pl", "x-default": url}
            assert alternates == expected, f"Language versions (hreflang) are {alternates}, expected {expected}"
        except AssertionError as e:
            self._logger.error(f"'{path}': {e}")
            raise

    def check_robots_txt_allows_crawling(self, path: str, production_url: str) -> None:
        response = self._client.get(path)
        lines = [line.strip() for line in response.text.splitlines()]
        self._logger.info(f"Checking '{path}': {response.status_code}, {lines}")
        try:
            assert response.status_code == 200, f"'{path}' answered {response.status_code}"
            assert "User-agent: *" in lines, "robots.txt has no rules for every crawler (User-agent: *)"
            assert "Disallow: /" not in lines, "robots.txt keeps crawlers away from the whole site"
            assert f"Sitemap: {production_url}sitemap.xml" in lines, "robots.txt does not point to the sitemap"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_sitemap_lists_pages(self, addresses: list[str], production_url: str, pages: list[str]) -> None:
        """Every page is listed, every listed address is on the published site and answers 200 here."""
        expected = [self._page_url(production_url, page) for page in pages]
        self._logger.info(f"Checking that the sitemap lists {expected} and that every address answers.")
        try:
            missing = [url for url in expected if url not in addresses]
            assert not missing, f"Pages missing in the sitemap: {missing}"
            foreign = [url for url in addresses if not url.startswith(production_url)]
            assert not foreign, f"Addresses in the sitemap that are not on {production_url}: {foreign}"
            for url in addresses:
                tested = self._client.url(url.removeprefix(production_url))
                status = self._client.get(tested).status_code
                assert status == 200, f"{url} (here: {tested}) answered {status}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_person_structured_data(self, path: str, name: str, production_url: str) -> None:
        """The JSON-LD of the page says who the site is about (schema.org Person), for search results."""
        head = parse_head(self._client.get(path).text)
        try:
            assert head["json_ld"], f"'{path}' has no JSON-LD"
            data = json.loads(head["json_ld"][0])
            self._logger.info(f"JSON-LD of '{path}': {data}")
            assert data.get("@context") == "https://schema.org", f"@context is {data.get('@context')!r}"
            assert data.get("@type") == "Person", f"@type is {data.get('@type')!r}, expected 'Person'"
            assert data.get("name") == name, f"name is {data.get('name')!r}, expected {name!r}"
            assert data.get("url") == production_url, f"url is {data.get('url')!r}, expected {production_url}"
            assert data.get("jobTitle"), "No jobTitle"
        except (AssertionError, json.JSONDecodeError) as e:
            self._logger.error(f"The structured data of '{path}' is not valid: {e}")
            raise AssertionError(f"The structured data of '{path}' is not valid: {e}") from None

    def check_content_security_policy(self, path: str) -> None:
        """The page declares a policy: only its own scripts (no inline code, no eval), no plugins, a fixed base."""
        policy = parse_head(self._client.get(path).text)["meta"].get("content-security-policy", "")
        self._logger.info(f"Content Security Policy of '{path}': {policy or 'none'}")
        try:
            assert policy, f"'{path}' declares no Content Security Policy"
            directives = self._directives(policy)
            assert directives.get("default-src") == ["'self'"], f"default-src is {directives.get('default-src')}, expected 'self' only"
            scripts = directives.get("script-src", directives["default-src"])
            unsafe = [source for source in scripts if source in _UNSAFE_SCRIPT_SOURCES]
            assert not unsafe, f"script-src allows {unsafe}"
            assert directives.get("object-src") == ["'none'"], f"object-src is {directives.get('object-src')}, expected 'none'"
            assert "base-uri" in directives, "No base-uri: an injected <base> could redirect the page's scripts"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_security_txt(self, path: str, production_url: str) -> None:
        """security.txt (RFC 9116): how to report a vulnerability, valid for less than a year, at its canonical address."""
        response = self._client.get(path)
        fields: dict[str, list[str]] = {}
        for line in response.text.splitlines():
            if ":" in line and not line.startswith("#"):
                name, value = line.split(":", 1)
                fields.setdefault(name.strip().lower(), []).append(value.strip())
        self._logger.info(f"Checking '{path}': {response.status_code}, {fields}")
        try:
            assert response.status_code == 200, f"'{path}' answered {response.status_code}"
            assert response.headers.get("Content-Type", "").startswith("text/plain"), f"'{path}' is not text/plain"
            assert fields.get("contact"), "No Contact: nobody to report a vulnerability to"
            assert len(fields.get("expires", [])) == 1, f"Expected one Expires field, found {fields.get('expires')}"
            expires = datetime.datetime.fromisoformat(fields["expires"][0])
            days = (expires - datetime.datetime.now(datetime.UTC)).days
            assert 0 < days < 366, f"Expires {fields['expires'][0]} should be in the future and less than a year away ({days} days)"
            canonical = f"{production_url}.well-known/security.txt"
            assert canonical in fields.get("canonical", []), f"Canonical is {fields.get('canonical')}, expected {canonical}"
        except (AssertionError, ValueError) as e:
            self._logger.error(f"'{path}': {e}")
            raise AssertionError(f"'{path}': {e}") from None

    def check_page_guards_referrer_and_framing(self, path: str) -> None:
        """The page sends other sites only its origin (referrer policy), and its first script is the guard against being
        shown in a frame of another site: a classic script (no module, async or defer), so it runs before the first paint."""
        head = parse_head(self._client.get(path).text)
        referrer = head["meta"].get("referrer", "")
        first = head["scripts"][0] if head["scripts"] else {}
        self._logger.info(f"'{path}': referrer policy {referrer or 'none'}, first script {first.get('src')!r}.")
        try:
            assert referrer == REFERRER_POLICY, f"'{path}' declares the referrer policy {referrer!r}, expected {REFERRER_POLICY!r}"
            assert first.get("src", "").endswith(FRAME_GUARD), (
                f"The first script of '{path}' is {first.get('src')!r}, expected {FRAME_GUARD}"
            )
            deferred = sorted({"type", "async", "defer"} & first.keys())
            assert not deferred, f"The frame guard of '{path}' has {deferred}: it would run after the first paint"
            guard = self._client.get(self._resolve(path, head, first["src"]))
            assert guard.status_code == 200, f"The frame guard of '{path}' answered {guard.status_code}"
            assert "is-framed" in guard.text, f"The frame guard of '{path}' does not mark a framed page (is-framed)"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_page_links_icons(self, path: str) -> None:
        """The page links the icons (favicon.ico, favicon.svg, the Apple touch icon) and the web manifest, and each of
        them is published at the address the page gives."""
        head = parse_head(self._client.get(path).text)
        links = [link for link in head["links"] if link.get("rel") in ICON_RELS]
        self._logger.info(f"Icons of '{path}': {[(link['rel'], link.get('href')) for link in links]}")
        try:
            rels = sorted(link["rel"] for link in links)
            assert rels == ["apple-touch-icon", "icon", "icon", "manifest"], (
                f"'{path}' links {rels}, expected two icons, the Apple touch icon and the manifest"
            )
            for link in links:
                response = self._client.get(self._resolve(path, head, link.get("href", "")))
                assert response.status_code == 200, f"'{link.get('href')}' of '{path}' answered {response.status_code}"
        except AssertionError as e:
            self._logger.error(f"{e}")
            raise

    def check_icons_and_manifest(self, path: str) -> None:
        """The files of the page's icons: favicon.ico holds 16, 32 and 48 px images, favicon.svg is an SVG image, the Apple
        touch icon is an opaque 180×180 PNG (iOS would fill transparency with black), and the web manifest names the site
        and lists PNG icons of the sizes it declares, 192 and 512 px among them."""
        head = parse_head(self._client.get(path).text)
        icons = {
            (link["rel"], link.get("type", "")): self._resolve(path, head, link["href"])
            for link in head["links"]
            if link.get("rel") in ICON_RELS
        }
        try:
            ico = self._client.get(icons[("icon", "")])
            assert ico_sizes(ico.content) == [16, 32, 48], f"favicon.ico holds {ico_sizes(ico.content)} px, expected 16, 32 and 48"
            svg = self._client.get(icons[("icon", "image/svg+xml")])
            assert svg.headers.get("Content-Type", "").startswith("image/svg+xml"), f"favicon.svg is '{svg.headers.get('Content-Type')}'"
            assert "<svg" in svg.text, "favicon.svg is not an SVG image"
            apple = png_size(self._client.get(icons[("apple-touch-icon", "")]).content)
            assert apple == (180, 180, False), (
                f"The Apple touch icon is {apple[0]}×{apple[1]} (transparent: {apple[2]}), expected an opaque 180×180 PNG"
            )
            manifest_url = icons[("manifest", "")]
            manifest = json.loads(self._client.get(manifest_url).text)
            assert manifest.get("name") and manifest.get("short_name"), "The web manifest does not name the site"
            declared = []
            for icon in manifest.get("icons", []):
                if icon.get("type") != "image/png":
                    continue
                width, height, transparent = png_size(self._client.get(urljoin(manifest_url, icon["src"])).content)
                assert icon.get("sizes") == f"{width}x{height}", (
                    f"The manifest icon '{icon['src']}' is {width}x{height}, declared {icon.get('sizes')}"
                )
                assert not (icon.get("purpose") == "maskable" and transparent), f"The maskable icon '{icon['src']}' is transparent"
                declared.append(width)
            assert {192, 512} <= set(declared), f"The web manifest lists PNG icons of {declared} px, expected 192 and 512 among them"
        except (AssertionError, KeyError, ValueError, json.JSONDecodeError) as e:
            self._logger.error(f"The icons of '{path}' are not right: {e!r}")
            raise AssertionError(f"The icons of '{path}' are not right: {e!r}") from None
        self._logger.info(f"The icons and the web manifest of '{path}' are valid ({len(declared)} PNG icons in the manifest).")
