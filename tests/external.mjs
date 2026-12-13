/**
 * Example WebMCP client for the Chromium WebMCP domain.
 * Operate only an isolated test page. All app state travels through the browser's
 * registered tools, without injecting JavaScript or looking up React internals.
 */
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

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
  assert.ok(tools.size >= 26)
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
  assert.equal((await call('drive', { action: 'status' })).active, false)
  assert.equal(p.mainAsset, 'lily')
  assert.equal(p.carId, 'model3')
  const library = await call('list_library', { kind: 'assets', query: '莉莉' })
  assert.ok(library.assets.some((a) => a.id === 'lily-full'))
  const plans = await call('list_library', { kind: 'presets', group: '原神' })
  assert.ok(plans.presets.some((p) => p.id === 'tide'))
  const applied = await call('apply_preset', { id: 'tide', target: 'wrap' })
  assert.equal(applied.mainAsset, 'furina')
  assert.equal(applied.carId, p.carId)
  await call('history', { action: 'undo' })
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
  assert.deepEqual(urls, [])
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
  log('All external tool calls passed', summary.invocations, summary.passed)
  await client.send('WebMCP.disable')
  await client.detach()
} catch (e) {
  await shot('host-error').catch(() => {})
  throw e
} finally {
  await close()
}
