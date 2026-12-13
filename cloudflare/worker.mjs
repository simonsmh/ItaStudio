import library from './media.json' with { type: 'json' }

// Static Assets handles the app, starter cars and thumbnails first. This
// Worker has one narrow job: resolve a path on the published media allowlist.
// No bucket listing, proxying, user uploads or arbitrary keys are supported.
const fail = (status, headers) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

function parseRange(value, length) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim())
  if (!match || !(match[1] || match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]))
  const end = !match[1] || !match[2] ? length - 1 : Math.min(length - 1, Number(match[2]))
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= length)
    return null
  return { offset: start, length: end - start + 1 }
}
export async function serve(request, env, ctx, entries = library) {
  const url = new URL(request.url)
  const path = url.pathname
  if (!Object.hasOwn(entries, path)) return fail(404)
  const method = request.method
  if (method !== 'GET' && method !== 'HEAD') return fail(405, { Allow: 'GET, HEAD' })
  const [sha, length, md5] = entries[path]
  const suffix = path.endsWith('.glb') ? 'glb' : 'webp'
  const key = 'library/v1/' + sha + '.' + suffix
  const tag = '"' + sha + '"'
  const policy = {
    ETag: tag,
    'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    'Content-Type': suffix === 'glb' ? 'model/gltf-binary' : 'image/webp',
  }
  const matches = request.headers
    .get('If-None-Match')
    ?.split(',')
    .some((v) => v.trim().replace(/^W\//, '') === tag || v.trim() === '*')
  if (matches) return new Response(null, { status: 304, headers: policy })
  const ifRange = request.headers.get('If-Range')
  const raw = method === 'GET' && (!ifRange || ifRange === tag) ? request.headers.get('Range') : null
  const range = raw ? parseRange(raw, length) : undefined
  if (raw && !range) return fail(416, { 'Content-Range': 'bytes */' + length })
  const headers = new Headers(policy)
  headers.set('Content-Length', String(range?.length ?? length))
  if (method === 'HEAD') return new Response(null, { headers })
  const cache = globalThis.caches?.default
  const cacheKey = new Request(new URL('/_media/' + sha + '.' + suffix, url.origin))
  if (!range && cache) {
    const found = await cache.match(cacheKey)
    if (found) return found
  }
  if (range)
    headers.set(
      'Content-Range',
      'bytes ' + range.offset + '-' + (range.offset + range.length - 1) + '/' + length,
    )
  const object = await env.MEDIA.get(key, range ? { range } : undefined)
  if (!object || object.size !== length || object.etag !== md5) return fail(502)
  const response = new Response(object.body, { status: range ? 206 : 200, headers })
  if (!range && cache) ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}))
  return response
}
export default { fetch: (request, env, ctx) => serve(request, env, ctx) }
