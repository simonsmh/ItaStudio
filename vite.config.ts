import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import media from './cloudflare/media.json'

// A clean checkout contains thumbnails and the starter library. Mirror only
// the exact immutable entries needed during local Vite development/preview.
const managed: Record<string, (string | number)[]> = media
function mountAssets(server: { middlewares: Connect.Server }) {
  server.middlewares.use(async (req, res, next) => {
    const path = req.url?.split('?')[0] || ''
    if (
      !Object.hasOwn(managed, path) ||
      !['GET', 'HEAD'].includes(req.method || '') ||
      existsSync('public' + path)
    )
      return next()
    try {
      const [sha, bytes] = managed[path]
      const src = await fetch('https://itastudio.simonsmh.workers.dev' + path, { redirect: 'error' })
      if (!src.ok) throw Error('Media request failed')
      const body = Buffer.from(await src.arrayBuffer())
      if (bytes !== body.length || sha !== createHash('sha256').update(body).digest('hex'))
        throw Error('Media digest mismatch')
      res.setHeader('Content-Type', path.endsWith('.glb') ? 'model/gltf-binary' : 'image/webp')
      res.setHeader('Cache-Control', 'public, max-age=3600')
      res.setHeader('Content-Length', bytes)
      res.end(req.method === 'HEAD' ? null : body)
    } catch {
      res.statusCode = 502
      res.end('Could not fetch published asset. Run npm run media:pull for offline use.')
    }
  })
}

// Optional, exact hostname for an authenticated development proxy.
const allowedHosts = process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : []
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Permissions-Policy':
    'microphone=(), camera=(), geolocation=(), local-network-access=(), local-network=(), loopback-network=()',
}
export default defineConfig({
  // Keep the BVH helpers, GLTF loader and WASM geometry adapter on a single
  // Three.js instance, including during Vite's first dependency pre-bundle.
  resolve: { dedupe: ['three'] },
  optimizeDeps: { include: ['three', 'three-mesh-bvh'] },
  plugins: [
    react(),
    {
      name: 'studio-open-session',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          // A session can outlive multiple deployments. Keep the versioned
          // feature modules in this document's module map even if the user
          // first opens the wheel picker or the export dialog after a deploy.
          // Preloading never executes a module; language packs stay on demand.
          const modules = Object.values(ctx.bundle ?? {}).filter(
            (file) =>
              file.type === 'chunk' &&
              !file.isEntry &&
              file.fileName.endsWith('.js') &&
              !html.includes('/' + file.fileName + '"') &&
              !/\/(?:en|ko|ja|zh-Hant)-/.test(file.fileName),
          )
          return modules.map(({ fileName }) => ({
            tag: 'link',
            injectTo: 'body' as const,
            attrs: { rel: 'modulepreload', href: './' + fileName, fetchpriority: 'low', crossorigin: true },
          }))
        },
      },
    },
    { name: 'studio-media', configureServer: mountAssets, configurePreviewServer: mountAssets },
  ],
  base: './',
  server: { allowedHosts, headers, strictPort: true },
  preview: { allowedHosts, headers, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/src\/data\/(ark-|series-|legacy-motifs|motifs\/tones).*\.json$/.test(id)) return 'catalog'
          if (id.includes('node_modules/three/')) return 'three'
          // Keep validation and the icon set cacheable as the studio evolves.
          if (id.includes('node_modules/zod/')) return 'validation'
          if (id.includes('node_modules/lucide-react/')) return 'icons'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
        },
      },
    },
  },
})
