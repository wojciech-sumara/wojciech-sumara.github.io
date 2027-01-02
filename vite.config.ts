import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { profile } from './src/content/profile';
import { texts } from './src/content/texts';
import { renderHomeSections } from './src/render/home';
import { ui } from './src/render/html';
import { renderLearning } from './src/render/learning';
import { renderPrivacy } from './src/render/privacy';
import { renderStatement } from './src/render/statement';
import { renderAi } from './src/render/ai';
import { renderTech, type UnitRun } from './src/render/tech';
import { renderFooter } from './src/shell/footer';
import { header } from './src/shell/header';
import { pageOf, ROOT } from './src/shell/pages';

const SITE = profile.site;

/** Pages search engines may list: their address relative to the site. The 404 page is not one of them. */
const PAGES: Record<string, string> = {
  '/index.html': '',
  '/log/index.html': 'log/',
  '/report/index.html': 'report/',
  '/accessibility/index.html': 'accessibility/',
  '/privacy/index.html': 'privacy/',
  '/tech/index.html': 'tech/',
  '/ai/index.html': 'ai/',
};

/**
 * Content Security Policy of the built site. Everything comes from the site itself: no inline or foreign scripts,
 * no plugins or frames. Inline style attributes stay allowed (the pages set animation delays with them); the
 * contact form may send to Formspree. GitHub Pages cannot send headers, so it is a <meta> tag: frame-ancestors
 * (protection against being framed) cannot be set that way; public/frame-guard.js stands in for it.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' https://formspree.io",
  "form-action 'self' https://formspree.io",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
].join('; ');

/**
 * Writes what the pages show into their HTML while building, so it can be read without JavaScript (the scripts then
 * only bring it to life): the shared header (src/shell/header.ts) in place of <!--header-->, "Now learning"
 * (src/render/learning.ts) in place of <!--learning:hud--> and <!--learning:hero-->, the sections of the home page
 * (<!--sections-->), the accessibility statement (<!--statement-->), the privacy notice (<!--privacy-->), "Under the
 * hood" (<!--tech-->, with the number of unit tests of the latest npm test run), the AI page (<!--ai-->), the footer,
 * and on the pages that cannot work without JavaScript (the learning log, the test report) a note saying so
 * (<!--noscript-->). Nothing written here may contain the whole contact e-mail address (src/contact.ts adds it).
 */
function sharedHeader(): Plugin {
  return {
    name: 'shared-header',
    transformIndexHtml: {
      order: 'pre',
      // functions as replacements: "$&" and the like in the rendered HTML stay as they are
      handler: (html, ctx) => {
        const page = pageOf(ctx.path);
        const noscript = `<noscript><div class="page noscript-note"><p>${ui('noscript.page')}</p><p><a class="btn" href="${ROOT[page]}">${ui('nav.home')}</a></p></div></noscript>`;
        return html
          .replace('<!--header-->', () => header(ctx.path))
          .replace('<!--learning:hud-->', () => renderLearning('hud'))
          .replace('<!--learning:hero-->', () => renderLearning('hero'))
          .replace('<!--sections-->', () => renderHomeSections())
          .replace('<!--statement-->', () => renderStatement())
          .replace('<!--privacy-->', () => renderPrivacy())
          .replace('<!--tech-->', () => renderTech(unitRun()))
          .replace('<!--ai-->', () => renderAi())
          .replace('<!--noscript-->', () => noscript)
          .replace('<footer class="footer" data-footer></footer>', () => `<footer class="footer" data-footer>${renderFooter(page)}</footer>`);
      },
    },
  };
}

/**
 * The same in the <head> of every page, written after Vite has processed the page (the files are in public/ and keep
 * their names): the referrer policy (another site learns only the address of this site, never the page or its
 * ?parameters), the guard against being shown in a frame of another site (public/frame-guard.js), the icons (browser
 * tab, bookmarks, phone home screen), the web manifest, and the styles for a browser without JavaScript
 * (public/noscript.css). The paths start from the page (ROOT), so they work at any address.
 */
function pageHead(): Plugin {
  return {
    name: 'page-head',
    transformIndexHtml: {
      order: 'post',
      handler: (html, ctx) => {
        const root = ROOT[pageOf(ctx.path)];
        const head = [
          `<link rel="icon" href="${root}favicon.ico" sizes="32x32" />`,
          `<link rel="icon" href="${root}favicon.svg" type="image/svg+xml" />`,
          `<link rel="apple-touch-icon" href="${root}apple-touch-icon.png" />`,
          `<link rel="manifest" href="${root}site.webmanifest" />`,
          `<noscript><link rel="stylesheet" href="${root}noscript.css" /></noscript>`,
        ];
        return html
          .replace(
            /(<meta name="viewport"[^>]*>)/,
            (viewport) =>
              `${viewport}\n    <meta name="referrer" content="strict-origin-when-cross-origin" />\n    <script src="${root}frame-guard.js"></script>`,
          )
          .replace(/\n(\s*)<\/head>/, (_, indent: string) => `\n${head.map((tag) => `${indent}  ${tag}`).join('\n')}\n${indent}</head>`);
      },
    },
  };
}

/**
 * The latest unit test run (npm test writes .vitest/results.json; in GitHub Actions it runs just before the build),
 * for "Under the hood". Null without one: the page then says the number comes with the next build.
 */
function unitRun(): UnitRun | null {
  const file = '.vitest/results.json';
  if (!existsSync(file)) return null;
  try {
    const run = JSON.parse(readFileSync(file, 'utf8')) as { numTotalTests?: number; numPassedTests?: number; testResults?: unknown[] };
    if (!run.numTotalTests || !Array.isArray(run.testResults)) return null;
    return { total: run.numTotalTests, passed: run.numPassedTests ?? 0, files: run.testResults.length };
  } catch {
    return null;
  }
}

/** Notes of the learning log that are published (no "draft: true"), with their date, for the sitemap. */
function publishedNotes(): Array<{ slug: string; date: string }> {
  const dir = 'src/content/notes';
  const notes = new Map<string, string>();
  for (const file of readdirSync(dir)) {
    const match = /^(.+)\.(en|pl)\.md$/.exec(file);
    if (!match) continue;
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(`${dir}/${file}`, 'utf8'))?.[1] ?? '';
    if (/^draft:\s*true\s*$/m.test(head)) continue;
    const date = /^date:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(head)?.[1] ?? '';
    const known = notes.get(match[1]) ?? '';
    notes.set(match[1], date > known ? date : known); // the later date of the two language versions
  }
  return [...notes].map(([slug, date]) => ({ slug, date }));
}

/** Who the site is about, for search engines (schema.org JSON-LD on the home page). */
function personJsonLd(): string {
  const sameAs = [profile.github, profile.linkedin].filter((url) => url && !/your-profile|your-login|example\.com/.test(url));
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.name,
    url: SITE,
    jobTitle: texts.en['hero.role'].split('·')[0].trim(),
    description: texts.en['hero.lead'],
    sameAs,
  };
  // "<" escaped: the JSON can never close the <script> element it sits in
  return JSON.stringify(person).replace(/</g, '\\u003c');
}

/**
 * The site's address and what search engines and security researchers read: canonical addresses and link previews
 * (%SITE_URL% in the pages), language versions (hreflang), JSON-LD, the Content Security Policy, and the files
 * robots.txt, sitemap.xml and .well-known/security.txt.
 */
function siteFiles(): Plugin {
  const today = new Date().toISOString().slice(0, 10);
  return {
    name: 'site-files',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => {
        let page = html.replaceAll('%SITE_URL%', SITE);
        const path = PAGES[ctx.path];
        if (path !== undefined) {
          const url = SITE + path;
          const alternates = [
            `<link rel="alternate" hreflang="en" href="${url}" />`,
            `<link rel="alternate" hreflang="pl" href="${url}?lang=pl" />`,
            `<link rel="alternate" hreflang="x-default" href="${url}" />`,
          ];
          if (path === '') alternates.push(`<script type="application/ld+json">${personJsonLd()}</script>`);
          page = page.replace(/\n\s*<\/head>/, `\n    ${alternates.join('\n    ')}\n  </head>`);
        }
        // the policy only in the built site: the development server runs inline code of its own
        if (!ctx.server) {
          page = page.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
        }
        return page;
      },
    },
    generateBundle() {
      const urls = [
        ...Object.values(PAGES).map((path) => ({ loc: SITE + path, lastmod: today })),
        ...publishedNotes().map((note) => ({ loc: `${SITE}log/?note=${encodeURIComponent(note.slug)}`, lastmod: note.date || today })),
      ];
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map(({ loc, lastmod }) => `  <url><loc>${loc.replace(/&/g, '&amp;')}</loc><lastmod>${lastmod}</lastmod></url>`),
        '</urlset>',
        '',
      ].join('\n');
      const robots = ['User-agent: *', 'Allow: /', '', `Sitemap: ${SITE}sitemap.xml`, ''].join('\n');
      // RFC 9116; renewed with every build, so it never expires while the site is being published
      const expires = new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
      const security = [
        `Contact: ${SITE}#contact`,
        `Contact: ${profile.github}`,
        `Expires: ${expires}`,
        'Preferred-Languages: en, pl',
        `Canonical: ${SITE}.well-known/security.txt`,
        '',
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      this.emitFile({ type: 'asset', fileName: '.well-known/security.txt', source: security });
    },
  };
}

/**
 * GitHub Pages answers an address that does not exist with the site's 404.html (status 404); `vite preview` answers
 * with an empty page. In the local preview this puts GitHub's behaviour in its place, so the "signal lost" page shows
 * at any missing address there too (e.g. the link of the terminal's "traceroute"), and a folder without its "/" is
 * redirected to it. The built site is not changed.
 */
function githubPagesNotFound(): Plugin {
  return {
    name: 'github-pages-404',
    configurePreviewServer(server) {
      const dist = resolve(server.config.root, server.config.build.outDir);
      const page = join(dist, '404.html');
      // after Vite's own middlewares: files are already served, an existing page was rewritten to its .html file
      return () =>
        server.middlewares.use((req, res, next) => {
          let path: string;
          try {
            path = decodeURIComponent((req.url ?? '/').split(/[?#]/)[0]);
          } catch {
            return next();
          }
          if ((path.endsWith('.html') && existsSync(join(dist, path))) || !existsSync(page)) return next();
          // a folder without its "/" (e.g. /log): GitHub Pages redirects to it
          if (!path.endsWith('/') && existsSync(join(dist, path, 'index.html'))) {
            res.statusCode = 301;
            res.setHeader('Location', `${path}/${/\?.*$/.exec(req.url ?? '')?.[0] ?? ''}`);
            return res.end();
          }
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(readFileSync(page));
        });
    },
  };
}

export default defineConfig({
  // Relative base: works on a user site (<login>.github.io) and on a project subpath alike.
  base: './',
  // several pages (no fallback to index.html for unknown addresses: GitHub Pages shows 404.html)
  appType: 'mpa',
  plugins: [sharedHeader(), siteFiles(), pageHead(), githubPagesNotFound()],
  // the mini model of the AI page learns in a worker (src/ai/trainer.worker.ts), an ES module like the pages' scripts
  worker: { format: 'es' },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      input: {
        main: 'index.html',
        log: 'log/index.html',
        report: 'report/index.html',
        accessibility: 'accessibility/index.html',
        privacy: 'privacy/index.html',
        tech: 'tech/index.html',
        ai: 'ai/index.html',
        notFound: '404.html',
      },
    },
  },
});
