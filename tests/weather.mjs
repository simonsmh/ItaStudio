import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { start, ready, page, shot, log, call, design, errors, urls, close } = await launch({
  screen: { width: 900, height: 570 },
})
const canvas = page.locator('.render-canvas')
// Read samples from the composited car and street. Do not depend on debug
// counters: a changing simulation clock alone would not prove visible rain.
async function change() {
  return canvas.evaluate(async (c) => {
    const out = document.createElement('canvas')
    out.width = 450
    out.height = Math.round((450 * c.height) / c.width)
    const ctx = out.getContext('2d', { willReadFrequently: true })
    const sample = () => {
      ctx.drawImage(c, 0, 0, out.width, out.height)
      return ctx.getImageData(0, 0, out.width, out.height).data
    }
    const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
    await next()
    const first = sample()
    for (let i = 0; i < 4; i++) await next()
    const other = sample()
    let upper = 0,
      road = 0
    for (let i = 0; i < first.length; i += 4) {
      const d = Math.max(
        Math.abs(first[i] - other[i]),
        Math.abs(first[i + 1] - other[i + 1]),
        Math.abs(first[i + 2] - other[i + 2]),
      )
      if (d > 3) {
        if (i < first.length * 0.62) upper++
        else road++
      }
    }
    return { upper, road }
  })
}
async function motion(enabled) {
  await page.emulateMedia({ reducedMotion: enabled ? 'no-preference' : 'reduce' })
  await page.waitForFunction(
    (enabled) => matchMedia('(prefers-reduced-motion: reduce)').matches !== enabled,
    enabled,
  )
}
const stable = { upper: 0, road: 0 }
try {
  await start()
  await ready()
  await call('inspect_view')
  const before = await design()
  assert.equal(before.scene.scene, 'studio')
  await motion(true)
  assert.deepEqual(await change(), stable)
  await motion(false)
  await call('set_scene', {
    scene: 'neon',
    time: 'night',
    weather: 'rain',
    wetness: 0.93,
    roadPosition: 10,
  })
  await ready()
  await call('inspect_view')
  const stationary = await design()
  const staticSize = await canvas.evaluate((c) => [c.width, c.height])
  assert.deepEqual(await change(), stable)
  await motion(true)
  const rain = await change()
  log('Pixels changing at rest across the scene and road', rain)
  assert.ok(rain.upper > 40 && rain.road > 40)
  await shot('01-rain')
  await motion(false)
  // Reduced motion stops the rain and restores the full inspection buffer.
  // A media query can match before that last high-resolution paint arrives.
  await page.waitForFunction(([width, height]) => {
    const c = document.querySelector('.render-canvas')
    return c?.width === width && c.height === height
  }, staticSize)
  await call('inspect_view')
  assert.deepEqual(await change(), stable)
  assert.deepEqual((await design()).layers, stationary.layers)
  assert.deepEqual((await design()).scene, stationary.scene)
  assert.deepEqual((await design()).camera, stationary.camera)
  await call('set_scene', { weather: 'sun', wetness: 0 })
  await call('inspect_view')
  await motion(true)
  assert.deepEqual(await change(), stable)
  assert.ok(!urls.some((url) => url.includes('/scenes/')))
  assert.deepEqual(errors, [])
  log('Studio, moving rain, reduced motion, dry scene and edit isolation passed')
} finally {
  await close()
}
