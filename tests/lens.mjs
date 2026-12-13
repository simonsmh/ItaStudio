// Match the long side view in which a hard change in blur was reported.
// Use the same settled scene and compare optical changes within each strip,
// not absolute contrasts between unrelated buildings.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { launch } from './harness.mjs'
const { page, base, engine, tmp, ready, call, design, log, close, errors, urls } = await launch({
  screen: { width: 1500, height: 605 },
})
async function capture(tag) {
  const { graphics } = await call('inspect_view')
  assert.equal(graphics.quality, 'ultra')
  assert.equal(graphics.draft, false)
  const data = await page.locator('.render-canvas').evaluate((c) => c.toDataURL('image/png'))
  const png = Buffer.from(data.split(',')[1], 'base64')
  writeFileSync(join(tmp, 'Perlica-' + tag + '.png'), png)
  const {
    data: luma,
    info: { width, height },
  } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true })
  assert.equal(width, graphics.width)
  assert.equal(height, graphics.height)
  function sharpness(left, top, w, h) {
    const end = Math.floor((left + w) * width),
      bottom = Math.floor((top + h) * height)
    let score = 0,
      n = 0
    for (let y = Math.floor(top * height); y < bottom; y++)
      for (let x = Math.floor(left * width); x < end; x++) {
        const i = y * width + x
        score += Math.abs(luma[i] - luma[i + 1]) + Math.abs(luma[i] - luma[i + width])
        n++
      }
    return score / n
  }
  const skyline = Array.from({ length: 5 }, (_, i) => sharpness(0.04 + i * 0.19, 0.025, 0.16, 0.094))
  const text = sharpness(0.343, 0.603, 0.138, 0.102)
  log(
    tag,
    width,
    height,
    'skyline and door lettering',
    [...skyline, text].map((v) => v.toFixed(2)),
  )
  return { skyline, text, graphics }
}
try {
  await page.goto(base + '?renderer=' + engine + '&quality=low&clarity=0', {
    waitUntil: 'domcontentloaded',
  })
  await ready()
  await call('apply_preset', { id: 'perlica', target: 'wrap', colorway: 'theme' })
  await call('set_wheels', { style: 'mesh', color: '#d8a343', finish: 'polished' })
  await call('set_camera', { view: 'left', azimuth: 8, elevation: 3, zoom: 1.075, preview: true })
  await call('set_scene', {
    scene: 'city',
    time: 'night',
    weather: 'sun',
    roadPosition: 0,
    wetness: 0.39,
    lights: true,
    backgroundBlur: 0.32,
  })
  await call('set_rendering', { quality: 'ultra', clarity: false })
  const lens = await capture('City')
  await call('set_rendering', { clarity: true })
  const clear = await capture('Clear')
  assert.equal(lens.graphics.clarity, false)
  assert.equal(clear.graphics.clarity, true)
  assert.equal((await design()).scene.backgroundBlur, 0.32)
  for (const [i, score] of clear.skyline.entries())
    assert.ok(score > lens.skyline[i] * 1.12, 'Clarity in skyline strip ' + i)
  assert.ok(
    lens.text > 1 && Math.abs(lens.text - clear.text) < clear.text * 0.16,
    'Door lettering should stay in focus',
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Five skyline sections, foreground lettering and saved scene depth passed')
} finally {
  await close()
}
