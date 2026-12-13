// Compare two actual downloaded exposures of the same frozen position.
// A white or static car-shaped overlay cannot satisfy this test.
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
import { setTimeout as nextFrame } from 'node:timers/promises'
import sharp from 'sharp'
const { page, base, call, shot, download, design, log, ready, click, close, errors, urls, engine } =
  await launch({ screen: { width: 918, height: 540 } })
const status = () => call('drive', { action: 'status' })
const panel = page.locator('.road-mode')
const issues = []
page.on('console', (m) => {
  if (m.type() === 'error' || /GL_INVALID|Shader Error|X4122|INCOMPLETE/.test(m.text()))
    issues.push(m.text().slice(0, 200))
})
const wait = async (frames = 0) => {
  const start = Date.now()
  let s
  do {
    s = await status()
    if (s.status === 'failed') throw Error(s.error)
    if (s.status === 'ready' && s.frames > frames) return s
    await nextFrame(140)
  } while (Date.now() - start < 180000)
  throw Error('No new video frame ' + JSON.stringify(s))
}
const shotAt = async (name, shutter, clarity = false) => {
  let f = await status()
  await call('drive', { action: 'set', lens: { shutter }, clarity })
  const s = await wait(f.frames)
  const file = await download(() => click('拍摄路试照片', panel), name + '.png')
  const image = sharp(file)
  const m = await image.metadata()
  assert.equal(m.width, 1920)
  assert.equal(s.speedKmh, 108)
  assert.equal(s.metres, 0)
  const { data, info } = await image.resize(960).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}
function delta(a, b, y0, y1, x0 = 0, x1 = 1) {
  assert.equal(a.data.length, b.data.length)
  let n = 0,
    d = 0,
    g1 = 0,
    g2 = 0
  for (let y = Math.ceil(y0 * a.h); y < a.h * y1; y++)
    for (let x = Math.max(1, Math.ceil(x0 * a.w)); x < a.w * x1; x++) {
      const u = (y * a.w + x) * 3
      for (let c = 0; c < 3; c++) {
        n++
        d += Math.abs(a.data[u + c] - b.data[u + c])
        g1 += Math.abs(a.data[u + c] - a.data[u + c - 3])
        g2 += Math.abs(b.data[u + c] - b.data[u + c - 3])
      }
    }
  return { mad: d / n, sharp: g1 / n, soft: g2 / n }
}
try {
  await page.goto(
    base + '?renderer=cpu&roadRenderer=' + (engine === 'webgl' ? 'webgl' : 'cpu') + '&quality=low',
    { waitUntil: 'domcontentloaded' },
  )
  await ready()
  const before = await design()
  await call('drive', {
    action: 'start',
    route: 'city',
    camera: 'side',
    paused: true,
    mode: 'cruise',
    speed: 108,
    backgroundBlur: 0,
    quality: 'low',
    traffic: false,
    clarity: false,
  })
  const trip = await wait()
  assert.equal(trip.renderer, engine === 'webgl' ? 'webgl' : 'cpu')
  await click('路试设置', panel)
  await click('FHD', panel)
  await click('关闭路试面板', panel)
  const fixed = await shotAt('fast', 2000)
  const flowing = await shotAt('pan', 20)
  const skyline = delta(fixed, flowing, 0.035, 0.27)
  const shell = delta(fixed, flowing, 0.58, 0.65, 0.39, 0.58)
  log('108 km/h at 1/2000s and 1/20s', { skyline, shell })
  assert.ok(skyline.mad > 1)
  assert.ok(skyline.soft < skyline.sharp * 0.93)
  assert.ok(shell.mad < skyline.mad * 0.32)
  const sharpView = await shotAt('clarity', 20, true)
  const unchanged = delta(fixed, sharpView, 0.035, 0.27)
  log('Deep focus disables shutter', unchanged)
  assert.ok(unchanged.mad < skyline.mad * 0.27)
  if (process.env.WHEEL_SAMPLES) {
    const samples = Number(process.env.WHEEL_SAMPLES)
    await click('路试设置', panel)
    await click(samples === 8 ? '精修 · 8×' : '精细 · 4×', panel)
    await click('关闭路试面板', panel)
    const one = await shotAt('wheel-freeze', 2000)
    const follow = await shotAt('wheel-slow', 24)
    const tyre = delta(one, follow, 0.588, 0.723, 0.195, 0.256)
    const detail = delta(one, follow, 0.58, 0.65, 0.39, 0.58)
    log('Wheel exposure', { samples, tyre, detail })
    assert.ok(tyre.mad > 1.8 && tyre.sharp > tyre.soft)
    assert.ok(detail.mad < tyre.mad * 0.15)
  }
  await call('drive', { action: 'stop' })
  assert.deepEqual((await design()).scene, before.scene)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  assert.deepEqual(issues, [])
} catch (error) {
  await shot('error').catch(() => {})
  throw error
} finally {
  await close()
}
