import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { allPaths, metaFor, NOT_FOUND } from './src/data/routes'
import { SITE_URL } from './src/data/site'

/**
 * Hands the route table to scripts/prerender.mjs (run as `postbuild`), which writes one HTML
 * shell per route with its own title, description, canonical and Open Graph tags, plus
 * 404.html and sitemap.xml. Routes come from src/data/routes.ts, the same table the app uses.
 */
function routeManifest(): Plugin {
  return {
    name: 'genesis-route-manifest',
    apply: 'build',
    generateBundle() {
      const pick = (path: string | null, m: ReturnType<typeof metaFor>) => ({
        path,
        title: m.title,
        description: m.description,
        noindex: !!m.noindex,
        image: m.image ?? null,
      })
      const manifest = {
        siteUrl: SITE_URL,
        defaultImage: '/images/og-genesis.jpg',
        routes: allPaths().map((p) => pick(p, metaFor(p))),
        notFound: pick(null, NOT_FOUND),
      }
      this.emitFile({ type: 'asset', fileName: '.routes.json', source: JSON.stringify(manifest, null, 1) })
    },
  }
}

export default defineConfig({
  plugins: [react(), routeManifest()],
  build: { target: 'es2022', cssCodeSplit: true },
})
