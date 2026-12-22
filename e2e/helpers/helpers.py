"""Small shared utilities: reading the size of a JPEG, PNG or ICO file, comparing addresses, reading the <head> of a page,
scrolling an element into view."""

from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlparse

from playwright.sync_api import Locator

# JPEG "start of frame" markers: they carry the size of the image (SOF0-SOF15 without DHT, JPG and DAC)
_SOF_MARKERS = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}


def jpeg_size(data: bytes) -> tuple[int, int]:
    """(width, height) of a JPEG image, read from its frame header - no image library needed."""
    if data[:2] != b"\xff\xd8":
        raise ValueError("Not a JPEG file (no SOI marker).")
    position = 2
    while position + 9 < len(data):
        if data[position] != 0xFF:
            position += 1
            continue
        marker = data[position + 1]
        segment_length = int.from_bytes(data[position + 2 : position + 4], "big")
        if marker in _SOF_MARKERS:
            height = int.from_bytes(data[position + 5 : position + 7], "big")
            width = int.from_bytes(data[position + 7 : position + 9], "big")
            return width, height
        position += 2 + segment_length
    raise ValueError("No frame header (SOF) found in the JPEG file.")


def png_size(data: bytes) -> tuple[int, int, bool]:
    """(width, height, has transparency) of a PNG image, read from its IHDR header (colour types 4 and 6 have alpha)."""
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("Not a PNG file (no PNG signature and IHDR header).")
    width = int.from_bytes(data[16:20], "big")
    height = int.from_bytes(data[20:24], "big")
    return width, height, data[25] in (4, 6)


def ico_sizes(data: bytes) -> list[int]:
    """The sizes of the images inside an ICO file (16, 32 …), read from its directory (0 stands for 256)."""
    if data[:4] != b"\x00\x00\x01\x00":
        raise ValueError("Not an ICO file (no icon header).")
    count = int.from_bytes(data[4:6], "little")
    return sorted(data[6 + 16 * i] or 256 for i in range(count))


def same_site(url: str, site_url: str) -> bool:
    """The address is on the site under test (same scheme, host and port), or is inline data (data:, blob:)."""
    parsed, site = urlparse(url), urlparse(site_url)
    return parsed.scheme in ("data", "blob") or (parsed.scheme, parsed.netloc) == (site.scheme, site.netloc)


class _HeadParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title = ""
        self.meta: dict[str, str] = {}
        self.links: list[dict[str, str]] = []
        self.json_ld: list[str] = []
        self.scripts: list[dict[str, str]] = []
        self.base = ""
        self._open: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = {name: value or "" for name, value in attrs}
        if tag == "meta":
            key = attributes.get("name") or attributes.get("property") or attributes.get("http-equiv")
            if key:
                self.meta[key.lower()] = attributes.get("content", "")
        elif tag == "link":
            self.links.append(attributes)
        elif tag == "base" and not self.base:
            self.base = attributes.get("href", "")
        if tag == "script" and attributes.get("type") != "application/ld+json":
            self.scripts.append(attributes)
        elif tag == "title" or (tag == "script" and attributes.get("type") == "application/ld+json"):
            self._open, self._text = tag, []

    def handle_data(self, data: str) -> None:
        if self._open:
            self._text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag != self._open:
            return
        if tag == "title":
            self.title = "".join(self._text).strip()
        else:
            self.json_ld.append("".join(self._text))
        self._open = None


def parse_head(html: str) -> dict[str, Any]:
    """What search engines, link previews and browsers read from a page: title, <meta> by name / property / http-equiv
    (lower case), <link> elements, the JSON-LD blocks, the scripts (attributes, in page order) and <base href>."""
    parser = _HeadParser()
    parser.feed(html)
    return {
        "title": parser.title,
        "meta": parser.meta,
        "links": parser.links,
        "json_ld": parser.json_ld,
        "scripts": parser.scripts,
        "base": parser.base,
    }


# by the page's own script, at once (the site otherwise scrolls smoothly)
_SCROLL_TO_MIDDLE_JS = "(el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })"


def scroll_to_middle(locator: Locator) -> None:
    """Scrolls an element to the middle of the screen. Not Playwright's scroll_into_view_if_needed: it first waits for
    the element to stand still, which an element sliding in as it is revealed, or a WebKit kept busy by the 3D core (on
    a CI machine without a graphics card), may not report in time."""
    locator.evaluate(_SCROLL_TO_MIDDLE_JS)
