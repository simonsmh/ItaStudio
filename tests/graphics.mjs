import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { launch } from './harness.mjs'

const { base, page, engine, ready, shot, call, click, design, download, log, close, urls, errors } =
  await launch({
    screen: { width: 904, height: 574 },
  })
const gl = engine === 'webgl'
const graphics = page.getByRole('region', { name: '画质与性能' })
const road = page.locator('.road-mode')
const latest = async () => (await call('inspect_view')).graphics
const read = async () => {
  const data = await page.locator('.render-canvas').evaluate((c) => c.toDataURL().split(',')[1])
  return sharp(Buffer.from(data, 'base64')).resize(360).removeAlpha().raw().toBuffer()
}
const difference = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length
const failures = []
page.on('console', (m) => {
  if (
    m.type() === 'error' ||
    /GL_INVALID|FRAMEBUFFER_INCOMPLETE|GL_OUT_OF_MEMORY|Shader Error/.test(m.text())
  )
    failures.push(m.text().slice(0, 240))
})
try {
  await page.goto(
    base + '?renderer=' + engine + '&quality=high&clarity=1' + (gl ? '&roadRenderer=webgl' : ''),
    { waitUntil: 'domcontentloaded' },
  )
  await ready()
  const initial = await design()
  const high = await latest()
  assert.equal(high.quality, 'high')
  assert.equal(high.backgroundBlur, 0)
  await click('画质设置')
  await click('流畅', graphics)
  const low = await latest()
  assert.equal(low.quality, 'low')
  assert.equal(low.printWidth, 2048)
  assert.equal(new URL(page.url()).searchParams.has('quality'), false)
  await click('自适应', graphics)
  const normal = await latest()
  await click('极致', graphics)
  const ultra = await latest()
  log(
    'Resolution tiers',
    JSON.stringify([low, normal, high, ultra].map((g) => [g.width, g.height, g.printWidth])),
  )
  assert.ok(low.width < normal.width && normal.width < high.width && high.width < ultra.width)
  assert.equal(ultra.width, ultra.displayWidth * 2)
  assert.equal(ultra.printWidth, ultra.device === 'mobile' || ultra.device === 'emulated' ? 4096 : 8192)
  await graphics.getByText(ultra.width + ' × ' + ultra.height).waitFor()
  await shot('resolution')
  await graphics.getByRole('switch', { name: '全景清晰' }).click()
  const clearOff = await latest()
  assert.equal(clearOff.backgroundBlur, initial.scene.backgroundBlur)
  await page.keyboard.press('Escape')
  assert.ok(!(await graphics.isVisible()))
  const designAfter = await design()
  assert.deepEqual(designAfter.scene, initial.scene)
  assert.equal(initial.canUndo, designAfter.canUndo)
  const spec = { style: 'mesh', color: '#b76e3c', finish: 'polished' }
  const result = await call('set_wheels', { ...spec, focus: true })
  assert.deepEqual(result.wheels, spec)
  assert.ok(result.camera.zoom > 1.5)
  await call('set_camera', { view: 'free' })
  await latest()
  const before = await read()
  await shot('studio')
  const copy = await download(async () => {
    await page.locator('.file-name').click()
    await page.getByRole('menuitem', { name: '下载工程' }).click()
  }, 'wheels.ita')
  const parsed = JSON.parse(readFileSync(copy, 'utf8'))
  assert.deepEqual(parsed.wheels, spec)
  assert.equal(parsed.rendering, undefined)
  await call('drive', { action: 'start', route: 'studio', paused: true })
  await page.locator('.road-mode[data-status="ready"]').waitFor({ timeout: 200000 })
  const active = (await design()).drive
  assert.equal(active.quality, 'ultra')
  assert.equal(active.clarity, false)
  assert.ok(active.width > active.height)
  assert.equal(active.renderer, gl ? 'webgl' : 'cpu')
  await click('路试设置', road)
  await shot('road-ultra')
  await click('流畅', road.getByRole('group', { name: '路试画质' }))
  assert.equal((await design()).drive.quality, 'low')
  const follow = road.getByRole('switch', { name: '跟随设计画质' })
  assert.equal(await follow.getAttribute('aria-checked'), 'false')
  await follow.click()
  assert.equal((await design()).drive.quality, 'ultra')
  await call('drive', { action: 'stop' })
  await road.waitFor({ state: 'detached' })
  await ready()
  assert.equal((await latest()).quality, 'ultra')
  const returned = await read()
  const delta = difference(before, returned)
  log('Drive round trip mean pixel difference', delta)
  assert.ok(delta < 1.5)
  await call('set_rendering', { quality: 'low', clarity: true })
  assert.equal((await latest()).quality, 'low')
  await click('已自动保存到本机，点击立即保存')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  assert.equal((await latest()).quality, 'ultra')
  assert.equal((await latest()).clarity, false)
  assert.deepEqual((await design()).wheels, spec)
  await call('set_wheels', { reset: true })
  await latest()
  assert.equal((await design()).wheels.style, 'stock')
  assert.ok(difference(returned, await read()) > 0.1)
  await call('set_rendering', { quality: 'adaptive', road: 'follow', clarity: false, persist: true })
  await shot('restored')
  assert.deepEqual(urls, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(failures, [])
  log(
    'Display tiers, detail camera, persisted wheels, independent drive settings and frame restoration passed',
  )
} catch (error) {
  await shot('error').catch(() => {})
  throw error
} finally {
  await close()
}
