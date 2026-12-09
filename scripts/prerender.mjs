/**
 * Runs after `vite build` (npm `postbuild`). No SSR: every known route gets a copy of
 * dist/index.html with its own <title>, description, canonical, robots and Open Graph tags,
 * so link previews and crawlers see the right page before any JavaScript runs.
 *
 * Writes, from dist/.routes.json (emitted by the route-manifest plugin in vite.config.ts):
 *   dist/<route>.html   served at /<route> by Vercel `cleanUrls` (vercel.json)
 *   dist/404.html       served with HTTP 404 for every unknown URL; the SPA renders NotFound
 *   dist/sitemap.xml    indexable routes only (no noindex pages, nothing under /certificates/)
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const MANIFEST = join(DIST, '.routes.json')

if (!existsSync(MANIFEST)) {
  console.error('prerender: dist/.routes.json missing. Run `npm run build` (vite build) first.')
  process.exit(1)
}

const { siteUrl, defaultImage, routes, notFound } = JSON.parse(readFileSync(MANIFEST, 'utf8'))
const template = readFileSync(join(DIST, 'index.html'), 'utf8')

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const urlFor = (path) => siteUrl + (path === '/' ? '/' : path)

/** Replace an existing tag, or fail loudly so a changed index.html cannot silently ship homepage tags. */
function replaceTag(html, re, tag) {
  if (!re.test(html)) throw new Error(`prerender: index.html has no tag matching ${re}`)
  return html.replace(re, tag)
}

function render(meta) {
  let html = template
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(meta.title)}</title>`)
  html = replaceTag(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(meta.description)}" />`)
  html = replaceTag(html, /<meta name="robots"[^>]*>/, `<meta name="robots" content="${meta.noindex ? 'noindex, follow' : 'index, follow'}" />`)
  html = replaceTag(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(meta.title)}" />`)
  html = replaceTag(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(meta.description)}" />`)
  html = replaceTag(html, /<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${esc(siteUrl + (meta.image || defaultImage))}" />`)
  if (meta.path) {
    html = replaceTag(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(urlFor(meta.path))}" />`)
    html = replaceTag(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(urlFor(meta.path))}" />`)
  } else {
    // Not-found page: no canonical, no og:url.
    html = replaceTag(html, /\s*<meta property="og:url"[^>]*>/, '')
    html = replaceTag(html, /\s*<link rel="canonical"[^>]*>/, '')
  }
  return html
}

function write(file, html) {
  const out = join(DIST, file)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, html)
}

for (const r of routes) write(r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`, render(r))
write('404.html', render(notFound))

const indexable = routes.filter((r) => !r.noindex && !r.path.startsWith('/certificates/'))
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...indexable.map((r) => `  <url><loc>${esc(urlFor(r.path))}</loc></url>`),
  '</urlset>',
  '',
].join('\n')
writeFileSync(join(DIST, 'sitemap.xml'), sitemap)
rmSync(MANIFEST)

console.log(`prerender: ${routes.length} route shells, 404.html, sitemap.xml (${indexable.length} URLs)`)
