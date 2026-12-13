import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { page, start, ready, call, design, click, shot, errors, log, close } = await launch({
  screen: { width: 1440, height: 900 },
  touch: true,
})
const bar = page.locator('.vector-tools')
const choose = (name) => click(name, bar)
const canvas = page.locator('canvas.vector-overlay')
const last = async () => (await design()).layers.at(-1)
const undo = () => call('history', { action: 'undo' })
const redo = () => call('history', { action: 'redo' })

async function point(x, y) {
  await canvas.waitFor()
  const box = await canvas.boundingBox()
  assert.ok(box && box.width > 100 && box.height > 20)
  const a = box.x + x * box.width,
    b = box.y + y * box.height
  assert.ok(
    await canvas.evaluate((el, [x, y]) => document.elementFromPoint(x, y) === el, [a, b]),
    'A floating control blocked the vector drawing area',
  )
  return [a, b]
}

async function stroke(...knots) {
  const path = await Promise.all(knots.map(([x, y]) => point(x, y)))
  await page.mouse.move(...path[0])
  await page.mouse.down()
  for (const p of path.slice(1)) await page.mouse.move(...p, { steps: 7 })
  await page.mouse.up()
}

try {
  await start()
  await ready()
  const before = await design()

  // Agent-created shapes are ordinary vector layers with the same undo stack.
  const shape = { shape: 'ribbon', fill: '#ccbbff', gradient: { to: '#f4cf86', angle: 25 } }
  await call('add_vector', {
    face: 'left',
    vector: shape,
    x: 0.49,
    y: 0.65,
    width: 0.31,
    ratio: 4,
    name: 'Ribbon',
  })
  const ribbon = await last()
  assert.equal(ribbon.kind, 'pattern')
  assert.equal(ribbon.assetId, 'vector')
  assert.equal(ribbon.vector.shape, 'ribbon')
  await call('edit_layer', { id: ribbon.id, vector: { ...shape, fill: '#242633' } })
  assert.equal((await last()).vector.fill, '#242633')
  await undo()
  assert.equal((await last()).vector.fill, shape.fill)
  await undo()
  assert.deepEqual((await design()).layers, before.layers)

  await page.keyboard.press('b')
  await bar.waitFor()
  await choose('绘制形状')
  await choose('星芒')
  await choose('线性渐变')
  await choose('关闭')
  await stroke([0.415, 0.39], [0.56, 0.69])
  const star = await last()
  assert.equal(star.vector.shape, 'star')
  assert.equal(star.vector.gradient.kind, 'linear')
  assert.ok(Math.abs(star.width - 0.145) < 0.01)
  await choose('橡皮擦')
  await stroke([0.467, 0.53], [0.484, 0.51], [0.512, 0.545])
  const cut = await last()
  assert.equal(cut.id, star.id)
  assert.equal(cut.vector.erasers.length, 1)
  assert.ok(cut.vector.erasers[0].points.length >= 2)
  await undo()
  assert.deepEqual((await last()).vector, star.vector, 'One drag is one undo step')
  await redo()
  assert.deepEqual((await last()).vector, cut.vector)
  await choose('重置擦除')
  assert.equal((await last()).vector.erasers, undefined)
  await choose('完成编辑')

  // A drag sets a pair of symmetric handles. The editable node survives the
  // tight fit of the new layer, so the original pointer coordinates still hit it.
  await choose('钢笔工具')
  await stroke([0.32, 0.61])
  await stroke([0.47, 0.42], [0.527, 0.475])
  await stroke([0.65, 0.63])
  await choose('完成路径')
  const path = await last()
  assert.equal(path.vector.shape, 'path')
  assert.equal(path.vector.nodes.length, 3)
  assert.ok(path.vector.nodes[1].in && path.vector.nodes[1].out)
  await stroke([0.47, 0.42], [0.473, 0.49])
  assert.notDeepEqual((await last()).vector.nodes, path.vector.nodes)
  await undo()
  assert.deepEqual((await last()).vector.nodes, path.vector.nodes)
  await shot('vectors-nodes')
  await choose('完成编辑')

  await choose('自由画笔')
  await stroke([0.31, 0.51], [0.395, 0.635], [0.509, 0.54], [0.58, 0.415], [0.64, 0.57])
  const brush = await last()
  assert.equal(brush.vector.shape, 'brush')
  assert.ok(brush.vector.nodes.length > 3)
  assert.ok(brush.vector.nodes.some((n) => n.in && n.out))
  await choose('完成编辑')
  await undo()
  assert.equal((await last()).id, path.id)
  await redo()
  assert.equal((await last()).id, brush.id)
  assert.deepEqual((await design()).layers.slice(0, before.layers.length), before.layers)

  await page.setViewportSize({ width: 390, height: 844 })
  await bar.getByRole('button', { name: '绘制形状', exact: true }).tap()
  const pop = bar.locator('.vt-options')
  await pop.waitFor()
  for (const el of [pop, bar.locator('.vt-strip')]) {
    const box = await el.boundingBox()
    assert.ok(box && box.x >= -1 && box.x + box.width <= 391 && box.y >= 0 && box.y + box.height <= 845)
    assert.ok(await el.evaluate((node) => node.scrollWidth <= node.clientWidth + 1))
  }
  await shot('vectors-touch')
  await choose('椭圆')
  await choose('关闭')
  await page.touchscreen.tap(...(await point(0.49, 0.53)))
  assert.equal((await last()).vector.shape, 'ellipse')
  assert.deepEqual(errors, [])
  log('Vector tools, Bézier handles, pressure-ready freehand, erasing, undo, touch and WebMCP passed')
} catch (e) {
  await shot('vectors-error').catch(() => {})
  throw e
} finally {
  await close()
}
