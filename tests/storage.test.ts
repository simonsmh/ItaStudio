import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
// Wrangler entry is plain ESM so the same handler runs on the edge and in Node.
// @ts-expect-error ESM worker runs without generated Typescript bindings.
import { serve } from '../cloudflare/worker.mjs'

const bytes = Buffer.from('glTF01234567')
const sha = createHash('sha256').update(bytes).digest('hex')
const etag = createHash('md5').update(bytes).digest('hex')
const url = '/vehicles/selected.glb'
const entries = { [url]: [sha, bytes.length, etag] }
function setup(options = { corrupt: false }) {
  const reads: string[] = []
  const env = {
    MEDIA: {
      get: async (key: string, options2?: { range: { offset: number; length: number } }) => {
        reads.push(key)
        const r = options2?.range
        return {
          size: bytes.length,
          etag: options.corrupt ? 'invalid' : etag,
          body: r ? bytes.subarray(r.offset, r.offset + r.length) : bytes,
        }
      },
    },
  }
  const request = async (path: string, init?: RequestInit): Promise<Response> =>
    serve(new Request(new URL(path, 'https://itastudio.example/'), init), env, {}, entries)
  return { reads, request }
}
test('the media gateway exposes no directory, arbitrary R2 key or upload endpoint', async () => {
  const { reads, request } = setup()
  for (const path of [
    '/',
    '/art/unknown.webp',
    '/library/v1/' + sha + '.glb',
    '/vehicles/selected.glb.json',
    '/cloudflare/media.json',
    '/__proto__',
  ]) {
    assert.equal((await request(path)).status, 404, path)
  }
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'])
    assert.equal((await request(url, { method })).status, 405)
  assert.equal(reads.length, 0)
})
test('GET, HEAD and If-None-Match use the allowlisted blob, size and digest', async () => {
  const { reads, request } = setup()
  const meta = await request(url, { method: 'HEAD' })
  assert.equal(meta.status, 200)
  assert.equal(meta.headers.get('content-length'), String(bytes.length))
  assert.equal(meta.headers.get('content-type'), 'model/gltf-binary')
  assert.equal(meta.headers.get('etag'), '"' + sha + '"')
  assert.equal(await meta.text(), '')
  const unchanged = await request(url, { headers: { 'If-None-Match': 'W/"' + sha + '"' } })
  assert.equal(unchanged.status, 304)
  assert.equal(reads.length, 0)
  const get = await request(url + '?key=other')
  assert.equal(await get.text(), bytes.toString())
  assert.deepEqual(reads, ['library/v1/' + sha + '.glb'])
  assert.equal((await setup({ corrupt: true }).request(url)).status, 502)
})
test('range reads include endpoints and reject invalid or multiple requests', async () => {
  const { request } = setup()
  for (const [range, body] of [
    ['bytes=0-3', 'glTF'],
    ['bytes=-5', '34567'],
    ['bytes=10-', '67'],
    ['bytes=8-87', '4567'],
  ]) {
    const res = await request(url, { headers: { Range: range } })
    assert.equal(res.status, 206, range)
    assert.equal(res.headers.get('content-length'), String(body.length))
    assert.equal(await res.text(), body)
  }
  for (const invalid of ['bytes=100-', 'bytes=-0', 'bytes=3-2', 'bytes=-', 'bytes=0-1,8-', 'items=3-5']) {
    const res = await request(url, { headers: { Range: invalid } })
    assert.equal(res.status, 416, invalid)
    assert.equal(res.headers.get('content-range'), 'bytes */' + bytes.length)
  }
})
