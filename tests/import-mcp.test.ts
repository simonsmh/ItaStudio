import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { assetFile } from '../src/studio/assetImport'
import { maxImageBytes, parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'
import { type Asset } from '../src/studio/types'
import { toolsFor } from '../src/studio/webmcp'

const url = 'https://cdn.example.com/decal.png'
const place = { face: 'left', x: 0.38, y: 0.43, width: 0.065 } as const
const raster = () => sharp({ create: { width: 192, height: 128, channels: 4, background: '#f68542c3' } })
const png = await raster().png({ compressionLevel: 0 }).toBuffer()
const base64 = png.toString('base64')
const dataUrl = 'data:image/png;base64,' + base64
const headers = { 'Content-Type': 'image/png' }
const response = () => new Response(new Uint8Array(png), { headers })
function session() {
  const studio = new Studio()
  const tools = toolsFor(studio, () => undefined)
  const tool = tools.find((t) => t.name === 'itasha_import_asset')!
  return { studio, tools, tool }
}

test('WebMCP advertises exactly one image source and validates transforms before importing', async (t) => {
  const { studio, tools, tool } = session()
  assert.equal(tools.length, 32)
  assert.ok(tools.some((tool) => tool.name === 'itasha_export_uv_template'))
  assert.equal(tool.annotations.readOnlyHint, false)
  assert.partialDeepStrictEqual(tool.inputSchema, {
    additionalProperties: false,
    oneOf: [{ required: ['dataUrl'] }, { required: ['base64', 'mimeType'] }, { required: ['url'] }],
    properties: { place: { required: ['face', 'x', 'y'], additionalProperties: false } },
  })
  for (const name of ['itasha_list_library', 'itasha_place_asset'])
    assert.match(tools.find((item) => item.name === name)!.description, /itasha_import_asset/)
  const requests = t.mock.method(globalThis, 'fetch', async () => response())
  const before = studio.project
  for (const args of [
    {},
    { base64 },
    { mimeType: 'image/png' },
    { dataUrl, mimeType: 'image/png' },
    { url, dataUrl },
    { dataUrl, base64, mimeType: 'image/png' },
    { base64, mimeType: 'image/svg+xml' },
    { url, base64, mimeType: 'image/png' },
    { url, name: ' ' },
    { url, name: 'x'.repeat(81) },
    { url, headers: { cookie: 'x' } },
    { url, place: { x: 0.3 } },
    ...[
      { x: 1.1 },
      { y: -1 },
      { width: 0 },
      { rotation: 361 },
      { opacity: 2 },
      { flipX: 1 },
      { face: 'window' },
      { extra: true },
    ].map((patch) => ({ url, place: { ...place, ...patch } })),
  ])
    assert.partialDeepStrictEqual(await tool.execute(args), { ok: false })
  assert.equal(requests.mock.callCount(), 0)
  assert.equal(studio.project, before)
  assert.equal(studio.state.canUndo, false)
})

test('Raster imports preserve PNG, JPEG, WebP and AVIF bytes with Base64 or a data URL', async () => {
  assert.ok(base64.length > 65536)
  for (const format of ['png', 'jpeg', 'webp', 'avif'] as const) {
    const bytes = format === 'png' ? png : await raster().toFormat(format).toBuffer()
    const mimeType = ('image/' + format) as `image/${typeof format}`
    const payload = bytes.toString('base64')
    for (const input of [
      { dataUrl: 'data:' + mimeType + ';base64,' + payload },
      { base64: payload.replace(/=+$/, ''), mimeType },
    ]) {
      const file = await assetFile({ ...input, name: '透明图案.png' })
      assert.equal(file.type, mimeType)
      assert.equal(file.name, '透明图案.' + format)
      assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes)
    }
  }
})

test('Malformed images, disguised SVG, MIME mismatches and oversized PNG dimensions fail preflight', async () => {
  for (const payload of ['A', 'AA=', '===', 'ABC=DEF=', '+++/!', 'A A=', '_AAA', '%%%+'])
    await assert.rejects(assetFile({ base64: payload, mimeType: 'image/png' }), /Base64/)
  const xml = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')
  for (const payload of [
    'data:image/svg+xml;base64,' + xml,
    'data:image/png;base64,' + xml,
    'data:text/html;base64,' + xml,
    'data:image/jpeg;base64,' + base64,
    'data:image/webp;base64,' + base64,
    'data:image/avif;base64,' + base64,
  ])
    await assert.rejects(assetFile({ dataUrl: payload }), /MIME/)
  const oversized = Buffer.from(png)
  oversized.writeUInt32BE(16385, 16)
  await assert.rejects(assetFile({ base64: oversized.toString('base64'), mimeType: 'image/png' }), /16384/)
})

test('URL imports reject non-public, non-HTTPS, credentialed and excessive addresses before any fetch', async (t) => {
  const requests = t.mock.method(globalThis, 'fetch', async () => response())
  const hosts = [
    'localhost',
    'sub.LOCALHOST',
    '127.1',
    '0x7f000001',
    '2130706433',
    '127.0.0.1.',
    '192.168.0.5',
    '172.16.1.2',
    '10.0.0.1',
    '169.254.169.254',
    '[::1]',
    '[::ffff:7f00:1]',
    '[fc00::1]',
    'router.local',
    'web.lan',
    'printer',
    'studio.internal',
    'web.home.arpa',
    '10.0.0.1.nip.io',
    '127.0.0.1.sslip.io',
    'lvh.me',
    'example.com:8080',
    'user:secret@example.com',
    'a..example.com',
    'example.com\\@localhost',
    'exa\nmple.com',
  ]
  for (const address of [
    'file:///tmp/p.png',
    'blob:' + url,
    'http://example.com',
    '//cdn.example.com',
    'data:image/png;base64,AAAA',
    url + '?q=' + 'a'.repeat(2048),
    ...hosts.map((host) => 'https://' + host + '/a.png'),
  ])
    await assert.rejects(assetFile({ url: address }), /公开 HTTPS/)
  assert.equal(requests.mock.callCount(), 0)
})

test('The public document denies network access to local and loopback resources', () => {
  const headers = readFileSync('public/_headers', 'utf8').split('\n/')[0]
  const policy = headers.match(/Permissions-Policy: (.+)/)?.[1].split(/,\s*/)
  for (const feature of ['local-network-access', 'local-network', 'loopback-network'])
    assert.ok(policy?.includes(feature + '=()'), feature)
})

test('Remote import is a direct anonymous CORS request with no redirect, referrer or cache', async (t) => {
  const requests = t.mock.method(globalThis, 'fetch', async () => response())
  const file = await assetFile({ url: url + '#do-not-send' })
  assert.equal(file.name, '导入图片.png')
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), png)
  assert.equal(requests.mock.callCount(), 1)
  const [address, init] = requests.mock.calls[0].arguments
  assert.equal(address, url)
  assert.partialDeepStrictEqual(init, {
    mode: 'cors',
    credentials: 'omit',
    referrer: '',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
  })
  assert.equal(init?.headers, undefined)
  assert.ok(!('targetAddressSpace' in init!), 'proxied public hosts may be in address space "unknown"')
})

test('Remote failures, redirects, invalid MIME types and size overruns never expose the URL', async (t) => {
  const input = { url: url + '?token=PRIVATE' }
  const redirected = response()
  Object.defineProperty(redirected, 'redirected', { value: true })
  let chunks = 0
  const mb = new Uint8Array(1024 * 1024)
  const tooLarge = new ReadableStream({
    pull(c) {
      if (++chunks <= 96) c.enqueue(mb)
      else c.close()
    },
  })
  const cases: [Response, RegExp][] = [
    [new Response(null, { status: 302, headers: { location: url } }), /直链/],
    [redirected, /直链/],
    [new Response('error', { status: 500 }), /直链/],
    [new Response('<svg/>', { headers: { 'Content-Type': 'image/svg+xml' } }), /MIME/],
    [new Response('<svg/>', { headers }), /MIME/],
    [new Response('', { headers }), /图片为空/],
    [new Response('x', { headers: { ...headers, 'Content-Length': String(maxImageBytes + 1) } }), /95 MiB/],
    [new Response(tooLarge, { headers }), /95 MiB/],
  ]
  const requests = t.mock.method(globalThis, 'fetch', async () => {
    throw Error(input.url)
  })
  for (const [res, message] of cases) {
    requests.mock.mockImplementationOnce(async () => res)
    await assert.rejects(assetFile(input), message)
  }
  await assert.rejects(assetFile(input), (e: Error) => {
    assert.match(e.message, /跨域/)
    assert.doesNotMatch(e.message, /PRIVATE|example\.com/)
    return true
  })
})

test('Agent cancellation and download timeout release the pending request without creating history', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { studio, tool } = session()
  const before = studio.project
  const signals: AbortSignal[] = []
  t.mock.method(
    globalThis,
    'fetch',
    (_url: string, opts: RequestInit) =>
      new Promise<Response>((_, reject) => {
        const signal = opts.signal!
        signals.push(signal)
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      }),
  )
  const abort = new AbortController()
  const pending = tool.execute({ url }, { signal: abort.signal })
  abort.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await assert.rejects(tool.execute({ url }, { signal: abort.signal }), { name: 'AbortError' })
  const timeout = tool.execute({ url })
  t.mock.timers.tick(30001)
  assert.match(((await timeout) as { error: string }).error, /超时/)
  assert.equal(signals.length, 2)
  assert.ok(signals.every((s) => s.aborted))
  assert.equal(studio.project, before)
  assert.equal(studio.state.canUndo, false)
})

test('An in-flight import cannot overwrite a concurrent edit or active drag', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => response())
  const { studio, tool } = session()
  const before = studio.project
  const pending = tool.execute({ url })
  studio.paint({ base: '#317bdf' })
  const edit = studio.project
  assert.match(((await pending) as { error: string }).error, /设计正在更改/)
  assert.equal(studio.project, edit)
  assert.ok(studio.undo())
  studio.begin()
  assert.match(((await tool.execute({ dataUrl })) as { error: string }).error, /设计正在更改/)
  studio.finish(true)
  assert.equal(studio.project, before)
  assert.equal(studio.state.canUndo, false)
})

test('Measured glass and custom exclusions reject placement before requesting any remote image', async (t) => {
  const requests = t.mock.method(
    globalThis,
    'fetch',
    async (address: string) => new Response(readFileSync('public/' + address)),
  )
  const { studio, tool } = session()
  studio.protect({ ...place, height: 0.12, shape: 'ellipse' })
  const before = studio.project
  for (const point of [place, { face: 'roof', x: 0.5, y: 0.5 }]) {
    const result = (await tool.execute({ url, place: point })) as { ok: boolean; error: string }
    assert.equal(result.ok, false)
    assert.match(result.error, /可贴区域/)
  }
  assert.ok(requests.mock.calls.every((c) => String(c.arguments[0]).startsWith('./vehicles/guides/')))
  assert.equal(studio.project, before)
})

test('A 1 × 16384 stripe with implicit width remains editable after export and reopen', async (t) => {
  const { studio } = session()
  t.mock.method(studio, 'notify', () => undefined)
  const image = await sharp({
    create: { width: 1, height: 16384, channels: 4, background: '#f68542ff' },
  })
    .png()
    .toBuffer()
  const source = 'data:image/png;base64,' + image.toString('base64')
  const file = await assetFile({ dataUrl: source })
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), image)
  const asset: Asset = {
    id: 'stripe',
    name: '长条',
    type: 'custom',
    game: '1 × 16384',
    image: source,
    thumb: dataUrl,
    width: 1,
    height: 16384,
  }
  const point = { face: place.face, x: place.x, y: place.y }
  const initial = studio.project
  const layer = studio.upload([asset], point)
  assert.equal(layer?.width, 0.001)
  const duplicate = studio.place(asset.id, point)
  const restored = parseProject(JSON.parse(JSON.stringify(studio.project)))
  assert.deepEqual(restored.layers.slice(-2), [layer, duplicate])
  assert.equal(restored.uploads.at(0)?.image, source)
  assert.ok(studio.undo())
  assert.ok(studio.undo())
  assert.equal(studio.project, initial)
})

test('Count limits and the project media budget prevent partial imports or orphan layers', async (t) => {
  const requests = t.mock.method(globalThis, 'fetch', async () => response())
  const { studio, tool } = session()
  const item: Asset = {
    id: 'custom',
    name: '徽记',
    game: '测试',
    type: 'custom',
    width: 192,
    height: 128,
    image: dataUrl,
    thumb: dataUrl,
  }
  studio.change({ uploads: Array(500).fill(item) })
  assert.match(((await tool.execute({ url })) as { error: string }).error, /500/)
  assert.ok(studio.undo())
  studio.change({ layers: Array(240).fill(studio.project.layers[0]) })
  assert.match(((await tool.execute({ url, place })) as { error: string }).error, /图层/)
  assert.ok(studio.undo())
  assert.equal(requests.mock.callCount(), 0)
  const before = studio.project
  // Reuse a short string reference rather than allocating a 269 MiB fixture.
  const entry = { ...item, image: 'a'.repeat(1024 * 1024) }
  assert.throws(() => studio.upload(Array(269).fill(entry)), /268 MB/)
  assert.equal(studio.project, before)
  assert.equal(studio.state.canUndo, false)
})
