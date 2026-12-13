// Exercise a tab which was left open while the origin switched releases.
// Reject all future requests for the feature modules, as a real asset swap
// would. An unchanged page must still support editing and a local download.
import assert from 'node:assert/strict'
import { launch } from './harness.mjs'
const { start, ready, page, call, errors, urls, close, log, download, design } = await launch({
  screen: { width: 968, height: 682 },
})
try {
  const preload = []
  const missed = []
  let retired = false
  await page.route(/\/assets\/[^/]+\.js(?:\?.*)?$/, async (route) => {
    const path = new URL(route.request().url()).pathname
    if (!retired || path.includes('.worker-')) {
      preload.push(path)
      return route.continue()
    }
    missed.push(path)
    await route.fulfill({ status: 404, body: 'Old build retired' })
  })
  await start()
  await ready()
  await call('inspect_view')
  await page.waitForLoadState('networkidle')
  assert.ok(preload.some((name) => name.includes('/wheels-')))
  assert.ok(preload.some((name) => name.includes('/photo-')))
  const before = await design()
  retired = true
  const wheel = await call('set_wheels', { style: 'split', finish: 'polished', color: '#aa9922' })
  assert.equal(wheel.wheels.style, 'split')
  await call('inspect_view')
  await call('set_scene', { scene: 'neon', weather: 'rain' })
  await call('inspect_view')
  await download(
    () => call('export_photo', { action: 'download', longSide: 640, samples: 4 }),
    'preserved.png',
  )
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual(missed, [])
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log('Preserved wheels, street and photo after the build changed')
} finally {
  await close()
}
