import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

function setup() {
  const s = new Studio(),
    tools = toolsFor(s, () => undefined)
  const call = async (name: string, params: object, fail = false) => {
    const result = (await tools.find((t) => t.name === 'itasha_' + name)!.execute(params)) as {
      ok: boolean
      error?: string
    }
    assert.equal(result.ok, !fail, result.error || name)
  }
  return { s, call }
}
test('Split workspace, vector filters and text retain per-face groups and roll back invalid batch edits', async () => {
  const { s, call } = setup()
  const start = s.project
  await call('set_workspace', { mode: 'split', face: 'rear' })
  assert.equal(s.state.face, 'rear')
  assert.equal(s.state.flat, true)
  assert.equal(s.project, start)
  await call('add_vector', { face: 'rear', ratio: 0.005, vector: { shape: 'rect', fill: '#a4c400' } })
  const mark = s.selected!
  assert.ok(mark.width >= 0.005)
  const fx = { blend: 'overlay', mask: { shape: 'ellipse' }, outline: { color: '#123456', width: 0.018 } }
  await call('edit_layer', {
    id: mark.id,
    effects: fx,
    vector: { shape: 'star', sides: 9, inner: 0.2, fill: '#d1fd5e' },
  })
  assert.deepEqual(s.selected!.effects, fx)
  await call('add_text', { face: 'rear', x: 0.54, y: 0.45, text: 'RING', curve: 80 })
  const label = s.selected!
  await call('batch_layers', { ids: [mark.id, label.id], command: { action: 'group' } })
  assert.ok(s.selected!.group)
  const p = s.project
  const stored = parseProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(
    stored.layers.slice(-2).map((l) => l.group),
    [s.selected!.group, s.selected!.group],
  )
  assert.deepEqual(stored.layers.at(-2)!.effects, fx)
  assert.equal(stored.layers.at(-2)!.vector!.sides, 9)
  await call(
    'edit_layout',
    {
      changes: [
        { id: label.id, text: 'changed' },
        { id: mark.id, curve: 70 },
      ],
    },
    true,
  )
  assert.equal(s.project, p)
  const ids = s.selectedIds
  await call(
    'batch_layers',
    { ids: [label.id, s.project.layers.find((l) => l.face === 'left')!.id], command: { action: 'flipX' } },
    true,
  )
  assert.equal(s.project, p)
  assert.deepEqual(s.selectedIds, ids)
  await call('batch_layers', { command: { action: 'transform', rotation: 22 } })
  assert.equal(s.selected!.rotation, 22)
  await call('history', { action: 'undo' })
  assert.equal(s.project, p)
  await call('batch_layers', { command: { action: 'ungroup' } })
  assert.equal(s.selected!.group, undefined)
  assert.equal(s.redo(), false)
})
test('WebMCP refuses remote font references, dangling font IDs, alien vector keys and malformed strokes without edits', async () => {
  const { s, call } = setup()
  const p = s.project
  for (const dataUrl of [
    'https://example.org/font.woff2',
    'file:///font.ttf',
    'data:image/png;base64,AAA=',
    'data:font/ttf;base64,AAAA',
    'data:font/woff2;base64,AA====',
  ])
    await call('import_font', { name: 'X', dataUrl }, true)
  await call(
    'add_text',
    { face: 'left', x: 0.5, y: 0.5, text: 'X', fontId: 'font-' + '0'.repeat(32) },
    true,
  )
  for (const vector of [
    { shape: 'star', unknown: true },
    { shape: 'path', nodes: [{ x: 0, y: 0 }] },
    { shape: 'brush', nodes: [] },
    { shape: 'rect', radius: -1 },
  ]) {
    await call('add_vector', { face: 'left', vector }, true)
  }
  assert.equal(s.project, p)
  assert.equal(s.state.canUndo, false)
})
