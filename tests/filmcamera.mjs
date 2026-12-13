import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { engine, page, ready, call, design, download, base, click, close, errors, urls, shot, tmp, log } =
  await launch({ screen: { width: 1120, height: 730 } })
const checkConsole = []
page.on('console', (m) => {
  if (m.type() === 'error' || /GL_INVALID|Shader Error|X4122|INCOMPLETE/.test(m.text()))
    checkConsole.push(m.text().slice(0, 200))
})
const settle = async () => {
  await ready()
  const s = await call('inspect_view')
  assert.equal(s.renderer, engine === 'webgl' ? 'webgl2' : 'wasm')
  return s.graphics
}
const scene = async (patch) => {
  await call('set_scene', patch)
  return settle()
}
async function measure(image, label) {
  const rgb = await sharp(image).resize({ width: 480 }).removeAlpha().raw().toBuffer()
  let chroma = 0,
    cyan = 0
  for (let i = 0; i < rgb.length; i += 3) {
    chroma += Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) - Math.min(rgb[i], rgb[i + 1], rgb[i + 2])
    cyan += rgb[i + 2] - rgb[i]
  }
  chroma = (chroma * 3) / rgb.length
  cyan = (cyan * 3) / rgb.length
  log(label, { chroma, cyan })
  return { chroma, cyan, rgb }
}
async function frame(label) {
  const blob = await page.locator('.render-canvas').evaluate((c) => c.toDataURL('image/png').split(',')[1])
  const file = join(tmp, label + '.png')
  await sharp(Buffer.from(blob, 'base64')).png().toFile(file)
  return measure(file, label)
}
const wrap = (label) =>
  download(() => call('export_tesla_wrap', { format: 'png', name: 'Film' }), label + '.png')
try {
  await page.goto(base + '?renderer=' + engine + '&quality=low&clarity=0', {
    waitUntil: 'domcontentloaded',
  })
  await settle()
  const before = await design()
  const original = await wrap('wrap-original')
  await click('场景', page.getByRole('navigation'))
  const pane = page.locator('.scene-panel .camera-panel')
  await pane.locator('summary').click()
  await click('焦距 35 mm', pane)
  await click('光圈 ƒ/1.4', pane)
  const g = await settle()
  assert.partialDeepStrictEqual(g.lens, { focalLength: 35, aperture: 1.4 })
  assert.ok(
    g.lens.focusMetres > 0 && g.lens.effectiveFocalLength > 8 && g.lens.effectiveFocalLength <= 35.1,
  )
  const color = await frame('0-plain')
  assert.ok(color.chroma > 4)
  await shot('1-lens')
  await click('银盐黑白', pane)
  const mono = await settle()
  assert.equal(mono.grade.look, 'noir')
  const bw = await frame('2-mono')
  assert.ok(bw.chroma < 1, 'noir must remove chroma')
  const still = await download(
    () =>
      call('export_photo', {
        action: 'download',
        format: 'png',
        longSide: 1024,
        aspect: '16:9',
        samples: 1,
      }),
    'photo.png',
  )
  const photo = await measure(still, 'photo')
  assert.ok(photo.chroma < 1)
  const graded = await wrap('wrap-graded')
  assert.deepEqual(readFileSync(graded), readFileSync(original))
  log('Tesla PNG bytes matched', readFileSync(graded).length)
  await click('铬蓝', pane)
  await settle()
  await pane.locator('.film-proofs').scrollIntoViewIfNeeded()
  await shot('3-looks')
  const custom = await scene({
    lens: { focalLength: 85 },
    grade: { temperature: 3200, tint: 0.15, strength: 0.9, vignette: 0.35, grain: 0.24, shoulder: 0.65 },
  })
  assert.equal(custom.grade.look, 'chrome')
  assert.equal(custom.lens.aperture, 1.4)
  const cold = await frame('4-cold')
  await scene({ grade: { temperature: 9300 } })
  const warm = await frame('5-warm')
  assert.ok(warm.cyan < cold.cyan - 1)
  await click('重置色彩', pane)
  await click('重置镜头参数', pane)
  await settle()
  const after = await design()
  assert.deepEqual(after.scene, before.scene)
  assert.deepEqual(after.paint, before.paint)
  assert.deepEqual(after.layers, before.layers)
  const reset = await frame('6-reset')
  assert.ok(reset.chroma > 4)
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(checkConsole, [])
  log('Full-frame camera, custom film, reset, grade-free Tesla export and final still passed')
} catch (e) {
  await shot('fail').catch(() => {})
  throw e
} finally {
  await close()
}
