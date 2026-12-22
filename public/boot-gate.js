// Decides before the first paint whether the home page's boot sequence plays (src/hero/boot.ts): once per tab
// session (on its first page view), not for a link to a section (/#projects), not with reduced motion. If the page's
// script fails, the page uncovers itself after 6 s anyway. (A file of its own: the Content Security Policy allows no
// inline scripts.)
(function () {
  var seen = false;
  try {
    seen = sessionStorage.getItem('core-boot-seen') === '1';
    sessionStorage.setItem('core-boot-seen', '1');
  } catch (e) {
    // no session storage (blocked): play it
  }
  if (seen || location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('is-booting');
  // the boot uncovers the first screen: start at the top (after a reload the browser would restore the old
  // position, and with the page covered it restores it wrong)
  history.scrollRestoration = 'manual';
  setTimeout(function () {
    document.documentElement.classList.remove('is-booting');
  }, 6000);
})();
