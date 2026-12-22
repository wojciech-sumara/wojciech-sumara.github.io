/**
 * YOUR BASIC DATA.
 * Values like "example.com", "your-login" or text in [brackets] are placeholders: replace them.
 * An empty string ('') hides the element.
 */
export const profile = {
  name: 'Wojciech Sumara',

  /**
   * Private e-mail (not the work one), written in two parts. The full address never appears
   * in the site's code, so bots that scan websites for addresses do not find it.
   */
  email: { user: 'wojtek22it', domain: 'gmail.com' },
  linkedin: 'https://www.linkedin.com/in/wojciech-sumara/',
  github: 'https://github.com/wojciech-sumara',
  /** Repository with the code of this site (footer link, links on the test report page). */
  repo: 'https://github.com/wojciech-sumara/wojciech-sumara.github.io',
  /**
   * The address of the published site, ending with "/". The only place it is written: the build puts it into
   * the pages (canonical address, link previews), sitemap.xml, robots.txt and security.txt.
   * Also change it in e2e/config/site.yaml (environment "production"): a test checks that the two match.
   */
  site: 'https://wojciech-sumara.github.io/',

  /** Put the photo into the /public folder (e.g. public/photo.jpg) and write its file name here. */
  photo: '',

  /**
   * Contact form (free, no backend): create a form on https://formspree.io and paste its ID here
   * (the part after /f/ in the endpoint, e.g. 'xyzabcde'). Empty = the form opens the e-mail app instead.
   */
  formspreeId: 'xljnpzyy',
};

/** The e-mail address, put together only while the page runs. Empty when not set. */
export function emailAddress(): string {
  const { user, domain } = profile.email;
  return user && domain ? `${user}@${domain}` : '';
}
