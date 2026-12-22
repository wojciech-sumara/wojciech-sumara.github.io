// Clickjacking guard, at the top of every page (vite.config.ts, pageHead). Another site could show this one in an
// invisible frame and trick a visitor into clicking it. The usual defence is an HTTP header (X-Frame-Options or the
// Content Security Policy's frame-ancestors), which GitHub Pages cannot send, and frame-ancestors does not work in a
// <meta> tag. So the page checks it itself, before its first paint: inside a frame it marks <html class="is-framed">,
// CSS hides everything, and the page's script (src/shell/frameGuard.ts) shows only a link that opens it in its own
// tab. Limits: README, "Security". (A file of its own: the Content Security Policy allows no inline scripts.)
(function () {
  var framed;
  try {
    framed = window.top !== window.self;
  } catch (e) {
    framed = true; // a frame of another site may not even be compared
  }
  if (framed) document.documentElement.classList.add('is-framed');
})();
