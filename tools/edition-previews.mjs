// Recreate the featured gallery from the real editor. Uses the public WebMCP
// surface, not a parallel renderer or a hand-retouched screenshot.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { launch } from '../tests/harness.mjs'

const output = process.env.OUTPUT || 'public/presets'
mkdirSync(join(output, 'full'), { recursive: true })
const shots = {
  studio: { view: 'left', azimuth: 28, elevation: 9, zoom: 0.955 },
  side: { view: 'left', azimuth: 0, elevation: 2.5, zoom: 0.954 },
  right: { view: 'right', azimuth: 180, elevation: 2.5, zoom: 0.954 },
  front: { view: 'front', elevation: 8, zoom: 1.25, panY: -0.05 },
  rear: { view: 'rear', elevation: 7, zoom: 1.24, panY: -0.045 },
  roof: { view: 'roof', zoom: 1.1 },
  hood: { view: 'left', azimuth: 90, elevation: 49, zoom: 2.68, panX: 0, panY: -0.47 },
  night: { view: 'right', azimuth: 153, elevation: 5, zoom: 0.88, panY: 0.02 },
  solid: { view: 'roof', zoom: 1.1 },
}
const { page, ready, base, call, close, tmp, log, errors, urls } = await launch({
  engine: 'webgl',
  screen: { width: 1152, height: 648 },
})
try {
  await page.goto(base + '?renderer=webgl&quality=ultra&clarity=1', { waitUntil: 'domcontentloaded' })
  await ready()
  const { presets } = await call('list_library', { kind: 'presets' })
  const keys = process.argv.slice(2)
  const choices = presets.filter((p) => p.id.startsWith('ed-') && (!keys.length || keys.includes(p.id)))
  assert.equal(choices.length, keys.length || 6)
  for (const item of choices) {
    const design = await call('apply_preset', { id: item.id, target: 'design' })
    const status = await call('check_layout')
    assert.equal(status.needReview, 0)
    log(item.id, design.name, design.layers.length)
    for (const [view, settings] of Object.entries(shots)) {
      if (process.env.VIEWS && !process.env.VIEWS.split(',').includes(view)) continue
      if (view === 'night')
        await call('set_scene', {
          scene: 'neon',
          weather: 'rain',
          time: 'night',
          wetness: 0.93,
          lights: true,
          roadPosition: 9,
          exposure: 0.55,
          backgroundBlur: 0,
        })
      if (view === 'solid') {
        if (!process.env.VIEWS || process.env.VIEWS.split(',').includes('night'))
          await call('apply_preset', { id: item.id, target: 'design' })
        await call('set_vehicle', { id: 'ae86' })
      }
      await call('set_camera', { ...settings, preview: true })
      let frame
      for (let n = 0; n < 6; n++) {
        try {
          frame = await call('inspect_view')
          break
        } catch (e) {
          if (!/等待视角|画布正在更新/.test(e.message) || n >= 5) throw e
          log('retrying settled()')
        }
      }
      const { graphics, renderer } = frame
      assert.equal(renderer, 'webgl2')
      assert.equal(graphics.draft, false)
      const images = await page.locator('.render-canvas').evaluate((c) => {
        const sheet = document.createElement('canvas')
        sheet.width = 1280
        sheet.height = 720
        const ctx = sheet.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(c, 0, 0, 1280, 720)
        const small = sheet.toDataURL('image/webp', 0.93)
        const large = c.toDataURL('image/webp', 0.96)
        return [small, large]
      })
      const filename = item.id + (view === 'studio' ? '' : '-' + view) + '.webp'
      const [small, large] = images.map((i) => Buffer.from(i.split(',')[1], 'base64'))
      assert(small.length > 16000)
      writeFileSync(join(output, filename), small)
      assert.equal(graphics.width, 2304)
      assert.equal(graphics.height, 1296)
      writeFileSync(join(output, 'full', filename), large)
      if (process.env.CAPTURES) writeFileSync(join(tmp, filename), large)
      log(filename, graphics.width, graphics.height, small.length, large.length)
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
} finally {
  await close()
}
