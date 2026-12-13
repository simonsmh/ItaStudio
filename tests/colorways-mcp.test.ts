import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { type TestContext } from 'node:test'
import { heroes } from '../src/data/library'
import { describeColorway } from '../src/studio/colorways'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

function session() {
  const studio = new Studio()
  const tools = toolsFor(studio, () => undefined)
  const tool = (name: string) => tools.find((t) => t.name === 'itasha_' + name)!
  return { studio, tools, list: tool('list_library'), apply: tool('apply_preset') }
}

function localGuides(t: TestContext) {
  t.mock.method(globalThis, 'fetch', async (url: string) => new Response(readFileSync('public/' + url)))
}

test('WebMCP only lists character palettes on request and searches names, English labels, IDs and themes', async () => {
  const { studio, tools, list } = session()
  const before = studio.project
  assert.equal(tools.length, 32)
  assert.ok(tools.some((tool) => tool.name === 'itasha_export_uv_template'))
  assert.equal(list.annotations.readOnlyHint, true)
  const search = async (args: object) => {
    const result = (await list.execute({ kind: 'colorways', ...args })) as {
      ok: boolean
      error?: string
      data: { colorways: { id: string }[]; totalColorways: number; nextOffset?: number }
    }
    assert.ok(result.ok, result.error)
    return result.data
  }
  assert.ok(!('colorways' in (await search({ kind: 'all' }))))
  const page = await search({ limit: 3 })
  assert.equal(page.totalColorways, heroes.length)
  assert.equal(page.nextOffset, 3)
  const last = await search({ offset: heroes.length - 1 })
  assert.equal(last.nextOffset, undefined)
  assert.deepEqual(
    last.colorways.map((row) => row.id),
    [heroes.at(-1)!.id],
  )
  assert.equal((await search({ group: '鸣潮', query: '八重神子' })).totalColorways, 0)
  const hero = heroes.find((asset) => asset.id === 'yae')!
  const { kit, mode, tone, paints } = describeColorway(hero)
  for (const query of ['八重神子', '  mIkO  ', 'YAE', kit.name, kit.id.toUpperCase()]) {
    const result = await search({ group: hero.game, query, limit: 100 })
    assert.deepEqual(
      result.colorways.find((row) => row.id === hero.id),
      {
        id: hero.id,
        name: hero.name,
        game: hero.game,
        label: hero.label,
        kitId: kit.id,
        kitName: kit.name,
        mode,
        tone,
        paints,
      },
    )
  }
  assert.equal(studio.project, before)
})

test('WebMCP character wraps preserve manual and locked layers, full designs replace them, both undo once', async (t) => {
  localGuides(t)
  const { studio, apply } = session()
  studio.vehicle('supra')
  const manual = studio.addText('custom')
  const locked = studio.update(studio.project.layers.find((l) => l.slot === 'accent-0')!.id, {
    locked: true,
  })
  const before = studio.project
  const hero = heroes.find((asset) => asset.id === 'furina')!
  const { paints } = describeColorway(hero)
  for (const colorway of ['theme', 'analogous', 'contrast'] as const) {
    const target = colorway === 'theme' ? 'design' : 'wrap'
    const result = (await apply.execute({ id: hero.id, target, colorway })) as {
      ok: boolean
      error?: string
    }
    assert.ok(result.ok, result.error)
    assert.equal(studio.project.hero, hero.id)
    for (const [k, color] of Object.entries(paints[colorway])) {
      assert.equal(studio.project.paint[k as keyof typeof paints.theme], color)
    }
    if (target === 'wrap') {
      assert.equal(studio.project.carId, before.carId)
      assert.deepEqual(studio.project.scene, before.scene)
      assert.deepEqual(studio.layer(locked.id), locked)
      assert.deepEqual(studio.layer(manual.id), manual)
    } else {
      assert.notEqual(studio.project.carId, before.carId)
      assert.ok(!studio.project.layers.some((l) => l.id === manual.id || l.id === locked.id))
    }
    assert.ok(studio.undo())
    assert.equal(studio.project, before)
  }
})

test('WebMCP rejects invalid or cancelled palettes and never overwrites concurrent work', async (t) => {
  localGuides(t)
  const { studio, apply } = session()
  const before = studio.project
  const args = { id: 'lily-full', colorway: 'theme', target: 'wrap' }
  for (const patch of [{ id: 'flower' }, { colorway: 'missing' }, { target: 'unknown' }]) {
    assert.partialDeepStrictEqual(await apply.execute({ ...args, ...patch }), { ok: false })
  }
  const controller = new AbortController()
  const cancelled = apply.execute(args, { signal: controller.signal })
  controller.abort()
  await assert.rejects(cancelled, { name: 'AbortError' })
  assert.equal(studio.project, before)
  const pending = apply.execute(args)
  studio.paint({ base: '#bb8732' })
  const edit = studio.project
  assert.partialDeepStrictEqual(await pending, { ok: false })
  assert.equal(studio.project, edit)
  assert.ok(studio.undo())
  assert.equal(studio.project, before)
  assert.equal(studio.state.canUndo, false)
})
