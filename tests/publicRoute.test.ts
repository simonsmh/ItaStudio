import assert from 'node:assert/strict'
import test from 'node:test'
import { publicRoute, workHash } from '../src/studio/publicRoute'
import { getShowcase, showcases } from '../src/studio/showcase'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

test('Public routes reserve malformed share envelopes before opening the autosave or a test drive', () => {
  for (const h of ['', '#features', '#itastudio', '#gallery-nav']) assert.equal(publicRoute(h), undefined)
  for (const h of [
    '#ita',
    '#ITA=',
    '#ita%3D1.broken',
    '#gallery=bad&tip=1',
    '#gallery?x=1',
    '#showcase',
    '#showcase=../',
    '#showcase=alpha&tip=0',
    '#showcase=foo&tip=2&tip=3',
    '#showcase=foo#gallery',
    '#ita=' + 'x'.repeat(4096),
  ]) {
    assert.deepEqual(publicRoute(h), { kind: 'invalid' }, h)
  }
  assert.deepEqual(publicRoute('#ita=1.truncated'), { kind: 'link', hash: '#ita=1.truncated' })
  assert.deepEqual(publicRoute('#gallery'), { kind: 'gallery' })
  assert.deepEqual(publicRoute('#gallery=apex72'), { kind: 'gallery', id: 'apex72' })
  for (const w of showcases) {
    assert.deepEqual(publicRoute(workHash(w.id)), { kind: 'work', id: w.id })
    for (const tip of w.tips.keys())
      assert.deepEqual(publicRoute(workHash(w.id, tip)), { kind: 'work', id: w.id, tip })
  }
  for (const n of [-1, 0.4, 9, NaN]) assert.throws(() => workHash('apex72', n))
  assert.throws(() => workHash('bad&tip=1'))
})

function tools() {
  const studio = new Studio()
  const api = toolsFor(studio, () => undefined)
  const send = async (name: string, args: object, fail = false) => {
    const tool = api.find((t) => t.name === 'itasha_' + name)!
    const result = (await tool.execute(args)) as {
      ok: boolean
      error?: string
      data: Record<string, unknown>
    }
    assert.equal(result.ok, !fail, result.error)
    return result.data
  }
  return { studio, send }
}
test('Agent search resolves the original exhibit, step and layer without accessing local versions', async () => {
  const { studio, send } = tools()
  const previous = studio.project
  const page = await send('list_library', { kind: 'showcases', offset: 0, limit: 3 })
  assert.equal(page.totalShowcases, showcases.length)
  assert.equal(page.nextOffset, 3)
  const found = await send('list_library', { kind: 'showcases', query: 'GT3 车门号码' })
  assert.equal(found.totalShowcases, 1)
  const [{ id, tips }] = found.showcases as {
    id: string
    tips: { fragment: string; matched: boolean; layerId: string }[]
  }[]
  assert.equal(id, 'apex72')
  assert.equal(tips.find((t) => t.matched)?.fragment, workHash(id, 0))
  assert.ok((await getShowcase(id)).layers.find((l) => l.id === tips[0].layerId))
  assert.equal(studio.project, previous)
  assert.ok(!('showcases' in (await send('list_library', { kind: 'all' }))))
  assert.ok(!('sharing' in (await send('get_design', {}))))
  const report = (await send('get_design', { checkShare: true })).sharing as object
  assert.ok(!('hash' in report || 'url' in report))
  await send('get_design', { checkShare: true, includeLink: true }, true)
  await send('list_library', { kind: 'versions' }, true)
})
test('Applying a complete exhibit preserves imports and can be undone, partial or cancelled changes cannot edit', async () => {
  const { studio, send } = tools()
  const prior = studio.project
  const ask = { source: 'showcase', id: 'crane', target: 'design' }
  for (const patch of [{ target: 'wrap' }, { colorway: 'contrast' }, { id: 'missing' }]) {
    await send('apply_preset', { ...ask, ...patch }, true)
    assert.equal(studio.project, prior)
  }
  const tool = toolsFor(studio, () => undefined).find((t) => t.name === 'itasha_apply_preset')!
  const ac = new AbortController()
  const started = tool.execute(ask, { signal: ac.signal })
  ac.abort()
  await assert.rejects(started, { name: 'AbortError' })
  assert.equal(studio.project, prior)
  for (const work of showcases) {
    const next = await send('apply_preset', { ...ask, id: work.id })
    assert.equal(next.carId, work.carId)
    for (const tip of work.tips) assert.ok(studio.project.layers.some((l) => l.id === tip.layerId))
    for (const key of ['cars', 'fonts', 'uploads'] as const) assert.equal(studio.project[key], prior[key])
    assert.equal(studio.undo(), true)
    assert.deepEqual(studio.project, prior)
  }
})
