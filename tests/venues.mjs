import { setTimeout as frameDelay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const gl = process.env.ENGINE === 'webgl'
const { page, call, design, base, close, shot, ready, log, errors, urls } = await launch({
  screen: { width: 996, height: 644 },
})
const failures = []
page.on('console', (m) => {
  if (m.type() === 'error' || /GL_INVALID|Shader Error|X4122|INCOMPLETE/.test(m.text()))
    failures.push(m.text().slice(0, 200))
})
const mode = page.locator('.road-mode')
const state = () => call('drive', { action: 'status' })
const set = (p) => call('drive', { action: 'set', ...p })
async function until(fn, name) {
  const start = Date.now()
  let s
  do {
    s = await state()
    if (s.status === 'failed') throw Error(s.error)
    if (s.status === 'ready' && fn(s)) return s
    await frameDelay(160)
  } while (Date.now() - start < 185000)
  throw Error('timeout: ' + name + ' ' + JSON.stringify(s))
}
async function change(p) {
  const f = (await state()).frames
  await set(p)
  return until((s) => s.frames > f, JSON.stringify(p))
}
const bounds = async (label) => {
  const bad = await mode.evaluate((root) => {
    const visible = (e) => e.offsetWidth > 0 && e.offsetHeight > 0
    const items = [
      ...root.querySelectorAll('.rd-bar button,.rd-angle-picker,.rd-top button,.rd-mode button,.rd-press'),
    ].filter(visible)
    return items
      .filter((e) => {
        const r = e.getBoundingClientRect()
        const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
        return (
          r.left < -0.5 ||
          r.right > innerWidth + 0.5 ||
          r.top < -0.5 ||
          r.bottom > innerHeight + 0.5 ||
          !e.contains(hit)
        )
      })
      .map((e) => e.getAttribute('aria-label') || e.textContent)
  })
  assert.deepEqual(bad, [], label + ' unreachable buttons: ' + bad)
}
try {
  await page.goto(base + '?renderer=cpu&roadRenderer=' + (gl ? 'webgl' : 'cpu') + '&quality=low', {
    waitUntil: 'domcontentloaded',
  })
  await ready()
  const p = await design()
  await call('drive', {
    action: 'start',
    route: 'pass',
    camera: 'quarter',
    quality: 'low',
    speed: 92,
    traffic: true,
    paused: true,
    clarity: false,
  })
  const first = await until((s) => s.frames > 0, 'pass first frame')
  assert.equal(first.renderer, gl ? 'webgl' : 'cpu')
  assert.equal(first.trafficAvailable, true)
  await bounds('desktop')
  await shot('00-pass')
  await change({
    camera: 'wheel',
    grade: { look: 'amber', strength: 0.62 },
    lens: { focalLength: 35, aperture: 2.8 },
  })
  await shot('01-wheel')
  await change({ camera: 'trackside', traffic: false, lens: { shutter: 40 } })
  await shot('02-roadside')
  const reset = await change({ lens: {}, grade: {}, camera: 'chase' })
  assert.equal(reset.lens, undefined)
  assert.equal(reset.grade, undefined)
  log('Wheel, roadside, chase, film and lens reset passed')
  if (!gl) {
    await set({ lane: 'outer', paused: false, traffic: true })
    const moved = await until((s) => s.lateralMetres < -2.6, 'lane switch')
    assert.ok(moved.metres > 0)
    await set({ lane: 'hold', paused: true })
    log('Lateral movement', first.lateralMetres, moved.lateralMetres, moved.speedKmh)
  }
  const places = [
    ['garage', 'high'],
    ['showroom', 'side'],
    ['pits', 'quarter'],
  ]
  for (const [id, camera] of places) {
    const s = await change({ route: id, camera, weather: 'rain', wetness: 1, paused: true })
    assert.equal(s.trafficAvailable, false)
    assert.equal(s.wetness, id === 'pits' ? 1 : 0)
    assert.equal(s.weather, id === 'pits' ? 'rain' : 'cloud')
    await shot(id)
    log('Ready', s.renderer, id, camera)
  }
  if (!gl) {
    const sizes = [
      [1480, 860],
      [1130, 675],
      [965, 566],
      [813, 390],
      [736, 380],
      [580, 680],
      [412, 855],
      [375, 780],
      [320, 624],
    ]
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await bounds(width + '×' + height)
      if (width === 375 || width === 1480) await shot('ui-' + width)
    }
    const pick = page.locator('.rd-angle-picker select')
    assert.equal(await pick.locator('option').count(), 8)
    await pick.selectOption('trackside')
    assert.equal((await state()).camera, 'trackside')
    await mode.locator('.rd-icons button').nth(1).click()
    const panel = mode.locator('.camera-panel')
    await panel.locator('summary').click()
    await panel.locator('.camera-dial.shutter [role=group] button').nth(1).click()
    assert.equal((await state()).lens.shutter, 30)
    await panel.locator('.film-proofs button').last().click()
    assert.equal((await state()).grade.look, 'noir')
    await panel.locator('.film-proofs').scrollIntoViewIfNeeded()
    await shot('ui-mobile-camera')
    const overflow = await panel.evaluate((e) => e.scrollWidth - e.clientWidth)
    assert.ok(overflow < 2, 'photography panel overflow ' + overflow)
    await page.keyboard.press('Escape')
    await change({ route: 'studio', camera: 'trackside' })
    assert.equal((await state()).camera, 'quarter')
    assert.equal(await pick.locator('option').count(), 5)
    await bounds('studio')
  }
  await call('drive', { action: 'stop' })
  assert.deepEqual((await design()).scene, p.scene)
  assert.deepEqual((await design()).layers, p.layers)
  assert.deepEqual(failures, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Venues, weather limits, controls and original design passed')
} catch (e) {
  await shot('fail').catch(() => {})
  throw e
} finally {
  await close()
}
