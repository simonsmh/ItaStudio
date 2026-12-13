// Exercise the registered browser tools and normal user inputs in the same
// session. No app state is injected and no WebGL scene object is inspected.
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { setTimeout as delay } from 'node:timers/promises'

const { base, page, engine, close, click, ready, shot, call, design, download, log, urls, errors } =
  await launch({ screen: { width: 960, height: 580 } })
const device = engine === 'webgl' ? 'webgl' : 'cpu'
const panel = page.locator('.road-mode')
const set = (patch) => call('drive', { action: 'set', ...patch })
const status = () => call('drive', { action: 'status' })
const until = async (condition, label, timeout = 185000) => {
  const start = Date.now()
  let s
  do {
    s = await status()
    if (s.status === 'failed') throw Error(s.error)
    if (condition(s)) return s
    await delay(155)
  } while (Date.now() - start < timeout)
  throw Error('Timeout ' + label + ' ' + JSON.stringify(s))
}
const operating = () => until((s) => s.status === 'ready' && s.frames > 0, 'first frame')
const photograph = async () => {
  if (process.env.FINE_DRIVE) {
    await click('路试设置', panel)
    await click('FHD', panel)
    await click('精细 · 4×', panel)
    await shot('photo-input')
    await click('路试设置', panel)
  }
  const path = await download(() => click('拍摄路试照片', panel), 'drive.png')
  const info = await sharp(path).metadata()
  assert.equal(Math.max(info.width, info.height), process.env.FINE_DRIVE ? 1920 : 3840)
  const data = await sharp(path).resize(128).removeAlpha().stats()
  assert.ok(data.channels[0].stdev > 10, 'blank photo')
}
try {
  // Keep the static editor inexpensive on machines where GL is emulated.
  await page.goto(base + '?renderer=cpu' + (device === 'webgl' ? '&roadRenderer=webgl' : ''), {
    waitUntil: 'domcontentloaded',
  })
  await ready()
  const before = await design()
  assert.equal(before.drive.active, false)
  await call('drive', { action: 'set', paused: true }, true)
  await call('drive', { action: 'start', route: 'invalid' }, true)
  const list = (await call('list_library', { kind: 'scenes' })).scenes
  assert.equal(list.filter((s) => s.drive).length, 15)
  assert.equal(list.filter((s) => s.studio).length, 1)
  await call('drive', {
    action: 'start',
    route: 'neon',
    camera: 'quarter',
    paused: true,
    quality: 'low',
    speed: 65,
  })
  await panel.waitFor()
  const initial = await operating()
  log('ready', initial.renderer, initial.camera, initial.speedKmh)
  assert.equal(initial.renderer, device)
  assert.equal(initial.speedKmh, 65)
  assert.equal(initial.metres, 0)
  assert.equal(await panel.getAttribute('data-renderer'), device)
  assert.equal(await page.locator('.app').getAttribute('aria-hidden'), 'true')
  await shot('01-stopped')
  await click('路试设置', panel)
  await click('磨砂', panel)
  assert.equal((await status()).finish, 'matte')
  assert.deepEqual((await design()).paint, before.paint)
  await click('晴天', panel)
  await click('关闭路试面板', panel)
  assert.equal((await status()).weather, 'sun')
  await page.keyboard.press('h')
  await until((s) => s.lights !== initial.lights, 'headlight')
  await set({ paused: false, weather: 'rain', mode: 'cruise', lights: true, speed: 80 })
  const moving = await until((s) => s.metres > 3 && s.speedKmh > 65, 'cruising')
  assert.equal(moving.wetness >= 0.82, true)
  await page.keyboard.down('ArrowLeft')
  let steered
  try {
    steered = await until(
      (s) => s.mode === 'manual' && s.lateralMetres > moving.lateralMetres + 0.025,
      'manual steering',
    )
  } finally {
    await page.keyboard.up('ArrowLeft')
  }
  log('manual', steered.metres, 'm', steered.lateralMetres, 'lane', steered.steerDegrees, 'degrees')
  await page.keyboard.press('p')
  const still = await until((s) => s.paused, 'pause')
  const start = (await status()).metres
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  assert.ok(Math.abs((await status()).metres - start) < 0.02, 'car moved while paused')
  await click('跟车', panel)
  const chase = await until((s) => s.camera === 'chase' && s.frames > still.frames, 'chase camera')
  await set({ route: 'coast', camera: 'chase', time: 'day', paused: true, weather: 'sun' })
  const highland = await operating()
  assert.ok(highland.frames > chase.frames)
  assert.equal(highland.route, 'coast')
  assert.equal(highland.lights, false)
  assert.equal(highland.weather, 'sun')
  await shot('02-coast')
  if (device === 'cpu' || process.env.PHOTO === '1') await photograph()
  await click('隐藏路试界面', panel)
  await panel.getByRole('button', { name: '显示路试界面' }).waitFor()
  await page.keyboard.press('Escape')
  await click('复位路试镜头', panel)
  await page.keyboard.press('Escape')
  await panel.waitFor({ state: 'detached' })
  assert.deepEqual(await design(), before)
  if (device === 'cpu') {
    await page.setViewportSize({ width: 390, height: 844 })
    await click('三维路试')
    await operating()
    await click('暂停路试', panel)
    await click('霓虹街区', panel)
    const items = panel.locator('.rd-grid img')
    assert.equal(await items.count(), (await call('list_library', { kind: 'scenes' })).scenes.length)
    await items.evaluateAll((nodes) => Promise.all(nodes.map((image) => image.decode())))
    await shot('03-route')
    await click('摄影棚', panel)
    const studio = await operating()
    assert.equal(studio.route, 'studio')
    assert.ok(studio.paused)
    assert.equal(studio.speedKmh, 0)
    assert.equal(await panel.locator('.rd-touch').count(), 0)
    await set({ route: 'alps', paused: true, camera: 'quarter' })
    await operating()
    await shot('04-mobile')
    const throttle = panel.getByRole('button', { name: '加速', exact: true })
    const box = await throttle.boundingBox()
    assert.ok(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    try {
      await until((s) => !s.paused && s.mode === 'manual' && s.speedKmh > 2, 'touch controls')
    } finally {
      await page.mouse.up()
    }
    await call('drive', { action: 'stop' })
    await panel.waitFor({ state: 'detached' })
    assert.equal((await design()).drive.active, false)
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('3D route, camera, weather, controls, keyboard, WebMCP, unchanged project passed')
} catch (e) {
  await shot('error').catch(() => {})
  throw e
} finally {
  await close()
}
