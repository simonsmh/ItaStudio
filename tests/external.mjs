/**
 * Example WebMCP client for the Chromium WebMCP domain.
 * Operate only an isolated test page. All app state travels through the browser's
 * registered tools, without injecting JavaScript or looking up React internals.
 */
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const { page, browser, tmp, start, ready, log, close, shot, errors, urls } = await launch({
  screen: { width: 1400, height: 864 },
})
const schema = JSON.parse(readFileSync('public/webmcp-tools.json', 'utf8')).tools
const trace = []
try {
  await start()
  await ready()
  const client = await page.context().newCDPSession(page)
  const tools = new Map()
  const responses = new Map()
  const pending = new Map()
  client.on('WebMCP.toolsAdded', ({ tools: list }) => {
    for (const t of list) tools.set(t.name, t)
  })
  client.on('WebMCP.toolResponded', (event) => {
    const finish = pending.get(event.invocationId)
    if (finish) finish(event)
    else responses.set(event.invocationId, event)
  })
  await client.send('WebMCP.enable')
  assert.deepEqual([...tools.keys()].sort(), schema.map((t) => t.name).sort())
  assert.equal(tools.size, 43)
  log('Native discovery', browser.version(), tools.size)
  const call = async (name, input = {}) => {
    const t = tools.get('itasha_' + name)
    assert.ok(t, 'Unknown tool ' + name)
    const { invocationId } = await client.send('WebMCP.invokeTool', {
      frameId: t.frameId,
      toolName: t.name,
      input,
    })
    const event =
      responses.get(invocationId) ??
      (await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('No browser response for ' + name)), 90000)
        pending.set(invocationId, (e) => {
          clearTimeout(timer)
          resolve(e)
        })
      }))
    responses.delete(invocationId)
    pending.delete(invocationId)
    assert.equal(event.invocationId, invocationId)
    assert.equal(event.status, 'Completed', name + ' ' + event.errorText)
    const result = typeof event.output === 'string' ? JSON.parse(event.output) : event.output
    assert.ok(result.ok, name + ' ' + result.error)
    trace.push({ name: t.name, status: event.status, ok: true })
    return result.data
  }
  const p = await call('get_design')
  {
    assert.equal(p.agentPreview.enabled, false)
    const reference = await call('suggest_focus', { assetId: p.mainAsset })
    assert.ok(reference.suggested.x > 0 && reference.suggested.y > 0)
    const batch = await call('plan_concepts', { from: 'left' })
    assert.deepEqual(
      batch.proposals.map((c) => c.id),
      ['circuit', 'gallery', 'asymmetric'],
    )
    const proposal = batch.proposals[1]
    const report = await call('review_composition', { proposalId: proposal.proposalId })
    assert.equal(report.score, proposal.score)
    assert.equal(report.sampling, 'pixels')
    assert.deepEqual((await call('get_design')).layers, p.layers)
    // Permission is a local user gesture. There is deliberately no WebMCP
    // method for enabling it. Test the isolated page's control directly.
    await page.locator('.file-name').click()
    await page.getByRole('menuitem', { name: /WebMCP/ }).click()
    const consent = page.getByRole('switch', { name: '允许 Agent 读取预览图' })
    await consent.click()
    assert.equal((await call('get_design')).agentPreview.enabled, true)
    const proof = await call('render_preview', { proposalId: proposal.proposalId, face: 'left', size: 960 })
    assert.equal(proof.underlayIncluded, false)
    assert.match(proof.dataUrl, /^data:image\/png;base64,/)
    const bits = Buffer.from(proof.dataUrl.split(',')[1], 'base64')
    const alpha = await sharp(bits).ensureAlpha().raw().toBuffer()
    assert.equal(alpha.length, 960 * 240 * 4)
    assert(alpha.some((a, i) => i % 4 === 3 && a > 0))
    assert(alpha.some((a, i) => i % 4 === 3 && a === 0))
    writeFileSync(join(tmp, 'agent-sheet.png'), bits)
    await call('apply_concept', { proposalId: proposal.proposalId })
    await call('inspect_view')
    const rendered = await call('render_preview', { size: 960 })
    assert.equal(rendered.underlayIncluded, true)
    assert.match(rendered.dataUrl, /^data:image\/jpeg;base64,/)
    const screen = Buffer.from(rendered.dataUrl.split(',')[1], 'base64')
    const meta = await sharp(screen).metadata()
    assert.deepEqual([meta.width, meta.height], [960, 540])
    writeFileSync(join(tmp, 'agent-render.jpg'), screen)
    await consent.click()
    assert.equal((await call('get_design')).agentPreview.enabled, false)
    const review = await call('improve_composition')
    assert.equal(review.applied, false)
    await call('history', { action: 'undo' })
    assert.deepEqual((await call('get_design')).layers, p.layers)
    await page.getByRole('navigation').getByRole('button', { name: '素材', exact: true }).click()
    log('Three uncommitted proposals, consent, rendered vehicle and masked print, review and undo passed')
  }
  const photo = await call('export_photo', { action: 'check', longSide: 15360, aspect: '4:5', samples: 8 })
  assert.partialDeepStrictEqual(photo, {
    width: 12288,
    height: 15360,
    samples: 8,
    downloadRequested: false,
  })
  assert.equal((await call('drive', { action: 'status' })).active, false)
  const optics = { focalLength: 85, aperture: 2.8, shutter: 125 }
  const film = { look: 'amber', strength: 0.68, temperature: 5700, grain: 0.15 }
  const setting = await call('set_scene', { lens: optics, grade: film })
  assert.partialDeepStrictEqual(setting, { lens: optics, grade: film })
  const reset = await call('set_scene', { lens: {}, grade: {} })
  assert.deepEqual(reset, p.scene)
  assert.equal(p.mainAsset, 'lily')
  assert.equal(p.carId, 'model3')
  const prefs = await call('set_rendering', { quality: 'low', clarity: true })
  assert.equal(prefs.frame.backgroundBlur, 0)
  const rims = await call('set_wheels', { style: 'split', finish: 'polished', color: '#cd973e' })
  assert.equal(rims.wheels.color, '#cd973e')
  assert.deepEqual((await call('history', { action: 'undo' })).wheels, p.wheels)
  const wrap = await call('export_tesla_wrap', { format: 'check', name: 'Lily' })
  assert.equal(wrap.templateId, 'model3')
  assert.equal(wrap.filename, 'Lily.png')
  assert.equal(wrap.width, 1024)
  assert.ok(wrap.bytes > 50000 && wrap.bytes <= 1000000)
  assert.equal(wrap.downloadRequested, false)
  await call('set_rendering', { quality: 'adaptive', clarity: false })
  {
    const sharing = await call('get_design', { checkShare: true })
    assert.ok(sharing.sharing.linkEligible)
    assert.ok(sharing.sharing.chars > 100 && sharing.sharing.chars <= 4096)
    assert.ok(!('url' in sharing.sharing) && !('hash' in sharing.sharing))
    const gallery = await call('list_library', { kind: 'showcases', query: 'GT3 车门号码' })
    assert.equal(gallery.totalShowcases, 1)
    const [work] = gallery.showcases
    const step = work.tips.find((t) => t.matched)
    assert.equal(step.fragment, '#showcase=apex72&tip=1')
    const remix = await call('apply_preset', { id: work.id, source: 'showcase', target: 'design' })
    assert.equal(remix.carId, work.carId)
    assert.ok(remix.layers.some((l) => l.id === step.layerId))
    await ready()
    await call('focus_layer', { id: step.layerId, subject: false })
    assert.equal((await call('get_design')).selected, step.layerId)
    const restored = await call('history', { action: 'undo' })
    assert.equal(restored.carId, p.carId)
    assert.deepEqual(restored.layers, sharing.layers)
    await ready()
    await call('set_camera', { view: 'free' })
    log('Public exhibit, focus, one undo and link check')
  }
  const library = await call('list_library', { kind: 'assets', query: '莉莉' })
  assert.ok(library.assets.some((a) => a.id === 'lily-full'))
  const plans = await call('list_library', { kind: 'presets', group: '原神' })
  assert.ok(plans.presets.some((p) => p.id === 'tide'))
  const applied = await call('apply_preset', { id: 'tide', target: 'wrap' })
  assert.equal(applied.mainAsset, 'furina')
  assert.equal(applied.carId, p.carId)
  await call('history', { action: 'undo' })
  const search = { kind: 'colorways', group: '鸣潮', query: '莉莉', limit: 1 }
  const first = await call('list_library', search)
  assert.ok(first.totalColorways >= 2)
  assert.equal(first.nextOffset, 1)
  const second = await call('list_library', { ...search, offset: first.nextOffset })
  assert.equal(second.totalColorways, first.totalColorways)
  const [choice] = second.colorways
  assert.equal(choice.game, search.group)
  assert.ok(choice.name.includes(search.query))
  assert.notEqual(choice.id, first.colorways[0].id)
  assert.deepEqual(Object.keys(choice.paints).sort(), ['analogous', 'contrast', 'theme'])
  const tinted = await call('apply_preset', { id: choice.id, target: 'wrap', colorway: 'contrast' })
  assert.equal(tinted.mainAsset, choice.id)
  assert.equal(tinted.carId, p.carId)
  assert.deepEqual(tinted.scene, p.scene)
  for (const [key, color] of Object.entries(choice.paints.contrast)) assert.equal(tinted.paint[key], color)
  const restored = await call('history', { action: 'undo' })
  assert.equal(restored.mainAsset, p.mainAsset)
  assert.deepEqual(restored.layers, p.layers)
  assert.deepEqual(restored.paint, p.paint)
  log('Character palette search, paging, application and undo passed')
  await call('set_focus', { assetId: 'lily-full', focus: { x: 0.59, y: 0.14, width: 0.36 } })
  const guide = await call('get_surface', { face: 'left', x: 0.4, y: 0.38, width: 0.065, ratio: 1 })
  assert.ok(guide.measured)
  const zone = await call('protect_area', {
    ...guide.suggested,
    width: 0.08,
    height: 0.12,
    shape: 'ellipse',
  })
  assert.equal((await call('get_surface', guide.suggested)).atPoint, false)
  await call('unprotect_area', { id: zone.id })
  assert.equal((await call('get_surface', guide.suggested)).atPoint, true)
  // Build one transparent decal, then exercise all three input forms via the
  // browser's own WebMCP domain. No test page globals or app hooks are used.
  const stamp = await sharp(
    Buffer.from(
      '<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><path fill="#f76137" d="M280 12 42 279h152L147 500l326-307H293Z"/></svg>',
    ),
  )
    .png()
    .toBuffer()
  const base64 = stamp.toString('base64')
  const name = 'WebMCP 闪电'
  const custom = () => call('list_library', { kind: 'assets', assetType: 'custom', query: name })
  const item = await call('import_asset', { name, dataUrl: 'data:image/png;base64,' + base64 })
  assert.equal(item.assetId, item.asset.id)
  assert.equal(item.asset.type, 'custom')
  assert.equal(item.layer, null)
  assert.deepEqual([item.asset.width, item.asset.height], [512, 512])
  assert.deepEqual((await custom()).assets, [item.asset])
  assert.doesNotMatch(JSON.stringify(item), /data:image|base64|thumb/)
  const point = { face: 'left', x: 0.38, y: 0.43, width: 0.065 }
  const placed = await call('place_asset', { ...point, assetId: item.assetId })
  assert.equal(placed.assetId, item.assetId)
  await call('history', { action: 'undo' })
  await call('history', { action: 'undo' })
  const place = { ...point, rotation: 12, opacity: 0.87, flipX: true, flipY: false }
  const both = await call('import_asset', { name, base64, mimeType: 'image/png', place })
  assert.partialDeepStrictEqual(both.layer, { ...place, assetId: both.assetId })
  const snapshot = await call('get_design')
  assert.equal(snapshot.selected, both.layer.id)
  assert.deepEqual(snapshot.layers.at(-1), both.layer)
  await call('inspect_view')
  await shot('imported-layer')
  assert.deepEqual((await call('history', { action: 'undo' })).layers, p.layers)
  assert.equal((await custom()).totalAssets, 0)

  // Fulfill a synthetic CORS response entirely in this test browser. Check that
  // neither a credential nor the editor URL accompanies the remote request.
  const url = 'https://cdn.example.com/studio-decal.webp'
  const webp = await sharp(stamp).webp().toBuffer()
  const headers = []
  await page
    .context()
    .addCookies([{ name: 'cdn-session', value: 'test-only', url, sameSite: 'None', secure: true }])
  await page.route(url, async (route) => {
    headers.push(await route.request().allHeaders())
    await route.fulfill({
      contentType: 'image/webp',
      headers: { 'access-control-allow-origin': '*' },
      body: webp,
    })
  })
  const fetched = await call('import_asset', { name, url })
  assert.equal(fetched.asset.width, 512)
  assert.ok(!JSON.stringify(fetched).includes(url))
  assert.equal(headers.length, 1)
  assert.equal(headers[0].origin, new URL(page.url()).origin)
  for (const key of ['cookie', 'authorization', 'referer']) assert.equal(headers[0][key], undefined)
  await call('history', { action: 'undo' })
  log('WebMCP data URL, Base64, CORS, custom listing, selection and one-step undo passed')
  const sticker = await call('place_asset', { ...guide.suggested, assetId: 'flower', width: 0.065 })
  const [other] = await call('mirror_side', {
    from: 'left',
    layerId: sticker.id,
    mirror: true,
    readableText: true,
  })
  assert.equal(other.face, 'right')
  assert.ok(Math.abs(sticker.x + other.x - 1) < 1e-6)
  await call('edit_layout', {
    changes: [
      { id: sticker.id, rotation: -12 },
      { id: other.id, rotation: 12 },
    ],
  })
  await call('edit_layer', { id: sticker.id, opacity: 0.95 })
  await call('history', { action: 'undo' })
  const left = (await call('get_design')).layers.find((l) => l.id === sticker.id)
  assert.equal(left.opacity, sticker.opacity)
  assert.equal(left.rotation, -12)
  const base16 = await call('get_design')
  await call('set_workspace', { mode: 'split' })
  const fontBytes = readFileSync(
    'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  )
  const font = await call('import_font', {
    name: 'Inter',
    dataUrl: 'data:font/woff2;base64,' + fontBytes.toString('base64'),
  })
  assert.equal(font.reused, false)
  assert.deepEqual((await call('get_design')).fonts, [{ name: 'Inter', id: font.id }])
  const vector = await call('add_vector', {
    face: 'left',
    x: 0.57,
    y: 0.58,
    width: 0.06,
    vector: { shape: 'star', sides: 7, fill: '#7630ea', gradient: { to: '#ffa600', angle: 23 } },
  })
  const preview = await call('continue_layer', { action: 'check', id: vector.id, to: 'front', share: 0.45 })
  assert.equal(preview.layerId, null)
  assert.equal((await call('get_design')).layers.at(-1).x, 0.57)
  const extended = await call('continue_layer', {
    action: 'apply',
    id: vector.id,
    to: 'front',
    share: 0.45,
  })
  assert.deepEqual(extended.target, preview.target)
  assert.equal((await call('get_design')).layers.at(-1).id, extended.layerId)
  await call('history', { action: 'undo' })
  const badge = await call('add_text', {
    face: 'left',
    x: 0.58,
    y: 0.5,
    width: 0.1,
    text: 'RACE',
    curve: 90,
    fontId: font.id,
  })
  const batch = await call('batch_layers', { ids: [badge.id, vector.id], command: { action: 'group' } })
  assert.equal(batch.layers.length, 2)
  assert.equal(batch.layers[0].group, batch.layers[1].group)
  assert.ok(batch.layers[0].group)
  const batchMove = await call('batch_layers', {
    command: { action: 'transform', dx: 0.014, rotation: 10 },
  })
  assert.equal(batchMove.layers[0].rotation, 10)
  for (let i = 0; i < 5; i++) await call('history', { action: 'undo' })
  assert.deepEqual((await call('get_design')).layers, base16.layers)
  await call('set_workspace', { mode: '3d' })
  const word = await call('add_text', { face: 'left', x: 0.29, y: 0.52, width: 0.065, text: '03' })
  await call('manage_layer', { id: word.id, operation: 'delete' })
  assert.ok(!(await call('get_design')).layers.some((l) => l.id === word.id))
  const replaced = await call('replace_asset', { layerId: sticker.id, assetId: 'lily-chibi' })
  assert.equal(replaced[0].assetId, 'lily-chibi')
  const check = await call('check_layout', { face: 'left' })
  assert.ok(check.measured)
  const focus = await call('focus_layer', { id: sticker.id, subject: false })
  assert.ok(focus.zoom > 1)
  await call('set_camera', { view: 'free' })
  log('Area checks, edit, mirror, text, undo, focus and placement passed')
  const template = await call('export_uv_template', { layout: 'studio', size: 2048 })
  assert.ok(template.bytes > 1000)
  assert.equal(template.carId, 'model3')
  const uvA = await call('import_asset', {
    name: 'Satin',
    base64,
    mimeType: 'image/png',
    uvLayout: 'native',
  })
  const uvB = await call('import_asset', {
    name: 'Door',
    base64,
    mimeType: 'image/png',
    uvLayout: 'studio',
    uvSide: 'left',
  })
  await call('set_uv', { assetId: uvB.assetId, side: 'left', opacity: 0.68 })
  const uv = (await call('get_design')).uv
  assert.deepEqual(uv.left, { assetId: uvB.assetId, layout: 'studio', opacity: 0.68 })
  assert.deepEqual(uv.right, { assetId: uvA.assetId, layout: 'native', opacity: 1 })
  await call('set_uv', { assetId: null, side: 'left' })
  assert.equal((await call('get_design')).uv.right.assetId, uvA.assetId)
  await call('set_uv', { assetId: null })
  const origin = (await call('get_design')).layers
  await call('set_vehicle', { id: 'supra' })
  assert.equal((await call('inspect_view')).carId, 'supra')
  await call('set_vehicle', { id: 'model3' })
  assert.deepEqual((await call('get_design')).layers, origin)
  await call('inspect_view')
  await call('manage_layer', { id: sticker.id, operation: 'delete' })
  await call('manage_layer', { id: other.id, operation: 'delete' })
  const palette = await call('recommend_paint', { assetId: 'lily-full' })
  await call('auto_layout', {
    assetId: 'lily-full',
    from: 'left',
    mode: 'flow',
    scheme: 'analogous',
    mirror: true,
    avoid: true,
    decoration: true,
    recolor: true,
  })
  await call('set_paint', { ...palette.analogous[0], finish: 'satin' })
  await call('set_scene', { scene: 'coast', weather: 'sun', wetness: 0.06, lights: false })
  await call('set_camera', { view: 'free', azimuth: 22.5, elevation: 3.8 })
  const view = await call('inspect_view')
  const after = await call('get_design')
  assert.equal(after.scene.scene, 'coast')
  assert.equal(after.mainAsset, 'lily-full')
  assert.equal(after.paint.finish, 'satin')
  assert.equal(view.carId, 'model3')
  assert.deepEqual(new Set(trace.map((x) => x.name)), new Set(tools.keys()))
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [url])
  await shot('host-result')
  const summary = {
    browser: browser.version(),
    protocol: 'WebMCP',
    discovered: tools.size,
    invocations: trace.length,
    passed: new Set(trace.map((t) => t.name)).size,
    initial: { main: p.mainAsset, car: p.carId, scene: p.scene.scene },
    result: {
      main: after.mainAsset,
      car: after.carId,
      scene: after.scene.scene,
      finish: after.paint.finish,
    },
    trace,
  }
  writeFileSync(join(tmp, 'host-result.json'), JSON.stringify(summary, null, 2))
  assert.equal(summary.passed, summary.discovered)
  log('All external tool calls passed', summary.invocations, summary.passed)
  await client.send('WebMCP.disable')
  await client.detach()
} catch (e) {
  await shot('host-error').catch(() => {})
  throw e
} finally {
  await close()
}
