"""Small shared utilities: reading the size of a JPEG, PNG or ICO file, comparing addresses, reading the <head> of a page,
scrolling an element into view, waiting for the 3D core to warm up."""

from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlparse

from playwright.sync_api import Locator, Page
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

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


# by the page's own script, at once (the site otherwise scrolls smoothly); then, if the element is in a part that
# appears while scrolling (".rv", src/fx/reveal.ts), until it has appeared (an IntersectionObserver, on one of the next
# frames) and stopped sliding in (CSS transitions of 0.9 s, some after a short delay); 3 s at most
_SCROLL_TO_MIDDLE_JS = """async (el) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const reveals = [];
    for (let rv = el.closest('.rv'); rv; rv = rv.parentElement?.closest('.rv') ?? null) reveals.push(rv);
    if (!reveals.length) return;
    const until = performance.now() + 3000;
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
    do await frame(); while (reveals.some((rv) => !rv.classList.contains('is-in')) && performance.now() < until);
    const sliding = reveals.flatMap((rv) => rv.getAnimations().filter((a) => a instanceof CSSTransition));
    const late = new Promise((resolve) => setTimeout(resolve, Math.max(0, until - performance.now())));
    await Promise.race([Promise.all(sliding.map((a) => a.finished.catch(() => undefined))), late]);
}"""


def scroll_to_middle(locator: Locator) -> None:
    """Scrolls an element to the middle of the screen, and waits until it has appeared and stopped sliding in.

    Not Playwright's scroll_into_view_if_needed: it first waits for the element to stand still, which an element
    sliding in as it is revealed, or a WebKit kept busy by the 3D core (on a CI machine without a graphics card), may
    not report in time. And not a click right after the scroll: Playwright can find the element still before its slide
    in has started, press the mouse on it and release it 20 px off once it has moved (on GitHub's runner the two are
    ~0.2 s apart in Firefox), which is no click at all."""
    locator.evaluate(_SCROLL_TO_MIDDLE_JS)


# The live 3D core of the home page (its canvas, [data-core]) compiles its shaders soon after the page starts and then
# sets data-state="warm" (src/main.ts). Nothing to wait for without it: no such canvas (another page), no data-state
# (JavaScript off) or no WebGL 2 (html.no-webgl: the still picture).
_CORE_SETTLED_JS = """() => {
    const state = document.querySelector('[data-core]')?.dataset.state;
    return !state || state === 'warm' || document.documentElement.classList.contains('no-webgl');
}"""
# with a graphics card a fraction of a second; on a CI machine without one WebKit compiles on the processor (shared
# with the other browsers of the run) and drew no frame for ~14 s, on a slow runner once for over 30 s
CORE_WARM_UP_TIMEOUT_MS = 45000
# how long an action on the live core (its button, switches and menu) may take: the active core is the heaviest thing
# the site draws, and on GitHub's runner such clicks went past the usual action timeout
CORE_ACTION_TIMEOUT_MS = 45000


def wait_for_core_to_warm_up(page: Page) -> None:
    """Waits until the 3D core of the home page has compiled its shaders and the page draws frames again (the check
    runs once a frame). Until then a click, which waits for its element to stand still from one frame to the next,
    may time out."""
    if page.evaluate(_CORE_SETTLED_JS):
        return
    try:
        page.wait_for_function(_CORE_SETTLED_JS, timeout=CORE_WARM_UP_TIMEOUT_MS)
    except PlaywrightTimeoutError as e:
        raise AssertionError(f"The 3D core did not finish compiling its shaders within {CORE_WARM_UP_TIMEOUT_MS // 1000} s.") from e
