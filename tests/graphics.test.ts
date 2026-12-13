import assert from 'node:assert/strict'
import test from 'node:test'
import { graphics, readGraphics, qualities, defaultGraphics } from '../src/studio/graphics'
import { mobileGraphics, resolution, paintResolution } from '../src/engine/resolution'
import { DriveSession, roadFromURL } from '../src/studio/drive'
import { Studio } from '../src/studio/store'
import { parseProject } from '../src/studio/files'
import { toolsFor } from '../src/studio/webmcp'
import { defaultTeslaTemplate, teslaTemplates } from '../src/engine/tesla'
import { defaultWrapName } from '../src/studio/teslaExport'

test('quality options handle corrupt local data, temporary links and independent road overrides', () => {
  for (const raw of [null, '{', 'false', 'null', '""', '{"quality":"imax","road":42,"clarity":"true"}'])
    assert.deepEqual(readGraphics(raw), defaultGraphics)
  assert.deepEqual(
    readGraphics('{"quality":"low","road":"high","clarity":true}', '?quality=ultra&clarity=0'),
    { quality: 'ultra', road: 'high', clarity: false },
  )
  const road = roadFromURL('?drive=city&quality=ultra&clarity=1')
  assert.deepEqual(road, { route: 'city', quality: 'ultra', clarity: true })
  const studio = new Studio()
  const previous = studio.project
  const data = graphics.snapshot()
  try {
    graphics.set({ quality: 'high', clarity: true, road: 'low' }, false)
    const drive = new DriveSession()
    drive.start(previous, { paused: true })
    assert.equal(drive.state.quality, 'low')
    assert.equal(drive.state.clarity, true)
    drive.ready()
    assert.equal(drive.parking().backgroundBlur, drive.state.backgroundBlur)
    assert.notEqual(drive.parking().backgroundBlur, 0)
    graphics.set({ road: 'follow' }, false)
    drive.start(previous)
    assert.equal(drive.state.quality, 'high')
    drive.start(previous, road)
    assert.equal(drive.state.quality, 'ultra')
    assert.equal(studio.project, previous)
    assert.equal(studio.state.canUndo, false)
  } finally {
    graphics.set(data, false)
  }
})
test('memory budget follows the device, even in a narrow desktop tab or a landscape phone', () => {
  assert.equal(mobileGraphics({ width: 600, height: 1080 }, false, false), false)
  assert.equal(mobileGraphics({ width: 2560, height: 1440 }, true, false), false)
  assert.equal(mobileGraphics({ width: 844, height: 390 }, true, false), true)
  assert.equal(mobileGraphics({ width: 390, height: 844 }, true, true), true)
  assert.equal(mobileGraphics({ width: 1024, height: 1366 }, true, true), true)
})

test('editing resolution tiers respect hardware bounds, DPR and adaptive frame time without downgrading fixed tiers', () => {
  for (const device of ['webgl', 'mobile', 'emulated', 'cpu'] as const) {
    for (const dpr of [0.75, 1, 1.5, 2, 3, 4]) {
      for (const [width, height] of [
        [1920, 1080],
        [390, 810],
        [7280, 2048],
        [2100, 5100],
        [7680, 4320],
      ]) {
        const input = { width, height, dpr, device, maxSide: 4096 }
        for (const phase of ['edit', 'draft', 'drive', 'paused'] as const) {
          let prior = 0
          for (const quality of qualities) {
            const out = resolution({ ...input, quality }, phase)
            assert.ok(
              out.width >= prior,
              JSON.stringify({ device, dpr, width, height, phase, quality, out, prior }),
            )
            assert.ok(out.width <= 4096 && out.height <= 4096)
            assert.ok(Math.abs(out.height - height * out.ratio) <= 0.501)
            const underLoad = resolution({ ...input, quality }, phase, 0.56)
            if (quality !== 'adaptive' || !['drive', 'draft'].includes(phase))
              assert.deepEqual(underLoad, out)
            else assert.ok(underLoad.width < out.width)
            prior = out.width
          }
        }
      }
    }
  }
  const desktop = { width: 1920, height: 1080, dpr: 1, device: 'webgl' as const, maxSide: 16384 }
  const ultra = resolution({ ...desktop, quality: 'ultra' }, 'edit')
  assert.deepEqual([ultra.width, ultra.height], [3840, 2160])
  assert.equal(ultra.capped, false)
  const four = resolution({ ...desktop, dpr: 2, quality: 'ultra' }, 'edit')
  assert.deepEqual([four.width, four.height], [6144, 3456])
  assert.equal(four.capped, true)
  assert.equal(paintResolution('ultra', 600, 16384), 8192)
  assert.equal(paintResolution('ultra', 600, 4096), 4096)
  assert.equal(paintResolution('high', 3000, 16384), 8192)
  assert.equal(paintResolution('adaptive', 3500, 8192), 4096)
  assert.equal(paintResolution('adaptive', 4500, 8192), 8192)
  assert.equal(paintResolution('low', 6000, 8192), 2048)
})
test('rim edits are reversible and portable, old designs still restore stock wheels', async () => {
  const studio = new Studio()
  const tools = toolsFor(studio, () => undefined)
  const invoke = (name: string, args: object = {}) =>
    tools.find((t) => t.name === 'itasha_' + name)!.execute(args) as Promise<{
      ok: boolean
      data: { wheels: unknown }
    }>
  const before = studio.project
  assert.deepEqual(parseProject(before).wheels, before.wheels)
  assert.equal(parseProject({ ...before, wheels: undefined }).wheels, undefined)
  const wheels = { style: 'mesh', finish: 'polished', color: '#bd875a' }
  const after = await invoke('set_wheels', wheels)
  assert.deepEqual(after.data.wheels, wheels)
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(studio.project))).wheels, wheels)
  const first = studio.project
  await invoke('set_wheels', wheels)
  assert.equal(studio.project, first)
  assert.equal((await invoke('set_wheels', { finish: 'raw' })).ok, false)
  assert.equal((await invoke('set_wheels', { color: 'blue' })).ok, false)
  assert.equal((await invoke('set_wheels', { reset: true, color: null })).ok, false)
  assert.equal(studio.undo(), true)
  assert.equal(studio.project, before)
  assert.equal(studio.redo(), true)
  assert.deepEqual(studio.project.wheels, wheels)
  await invoke('set_wheels', { color: null })
  assert.equal(studio.project.wheels?.style, 'mesh')
  assert.equal(studio.project.wheels?.color, undefined)
  await invoke('set_wheels', { reset: true })
  assert.equal(studio.project.wheels, undefined)
  assert.deepEqual((await invoke('get_design')).data.wheels, { style: 'stock', finish: 'satin' })
  assert.throws(() => parseProject({ ...before, wheels: { ...wheels, style: 'spoof' } }))
  const unchanged = studio.project
  assert.equal((await invoke('set_rendering', { quality: 'low', clarity: true })).ok, true)
  assert.equal((await invoke('set_rendering', { quality: 'bad-option' })).ok, false)
  assert.equal(
    (await invoke('export_tesla_wrap', { templateId: '../../secret', format: 'check' })).ok,
    false,
  )
  assert.equal((await invoke('export_tesla_wrap', { templateId: 'model3', format: 'send' })).ok, false)
  assert.equal((await invoke('export_tesla_wrap', { format: 'png', baseAssetId: 'missing' })).ok, false)
  assert.equal(studio.project, unchanged)
  graphics.set(defaultGraphics, false)
})
test('Tesla templates and default filenames refer to real supported years', () => {
  assert.equal(teslaTemplates.length, 12)
  for (const row of teslaTemplates) assert.equal(defaultTeslaTemplate(row.id), row.id)
  assert.equal(defaultTeslaTemplate('model3'), 'model3')
  assert.equal(defaultTeslaTemplate('modely'), 'modely')
  assert.equal(defaultTeslaTemplate('models'), 'models-2021')
  assert.equal(defaultTeslaTemplate('modelx'), 'modelx-2021')
  assert.equal(defaultTeslaTemplate('local-car'), 'model3')
  const p = new Studio().project
  assert.equal(defaultWrapName(p, 'model3'), 'Lily-model3')
  assert.equal(defaultWrapName({ ...p, name: 'Lily 01' }, 'model3'), 'Lily 01')
})
