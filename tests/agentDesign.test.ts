import assert from 'node:assert/strict'
import test from 'node:test'
import type { Stage } from '../src/engine/stage'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

function setup(stage?: Partial<Stage>) {
  const studio = new Studio()
  const tools = toolsFor(studio, () => stage as Stage | undefined)
  const run = async (name: string, args: object = {}) =>
    (await tools.find((t) => t.name === 'itasha_' + name)!.execute(args)) as {
      ok: boolean
      error?: string
      data?: unknown
    }
  return { studio, run }
}

test('agent preview is opt-in, expires and cannot be enabled by tool arguments', async (t) => {
  let now = 5_000
  t.mock.method(Date, 'now', () => now)
  const { studio, run } = setup()
  assert.equal(studio.agentPreviewAccess, undefined)
  for (const args of [
    {},
    { enable: true },
    { size: 4096 },
    { face: 'left' },
    { url: 'https://example.com' },
    { download: true },
  ]) {
    const result = await run('render_preview', args)
    assert.equal(result.ok, false)
    assert.equal(result.data, undefined)
    assert.equal(studio.agentPreviewAccess, undefined)
  }
  studio.allowAgentPreviews(true)
  const expires = now + 300_000
  const grant = (current: Studio) => current.agentPreviewAccess
  assert.equal(grant(studio)?.until, expires)
  now = expires
  assert.equal((await run('render_preview')).ok, false)
  assert.equal(studio.agentPreviewAccess, undefined)
})

test('project navigation revokes the grant, even via undo or redo across documents', () => {
  const { studio } = setup()
  studio.allowAgentPreviews(true)
  studio.reset(true)
  assert.equal(studio.agentPreviewAccess, undefined)
  studio.allowAgentPreviews(true)
  studio.addText('Example')
  assert.ok(studio.undo())
  assert.ok(studio.agentPreviewAccess)
  assert.ok(studio.undo())
  assert.equal(studio.agentPreviewAccess, undefined)
  studio.allowAgentPreviews(true)
  assert.ok(studio.redo())
  assert.equal(studio.agentPreviewAccess, undefined)
})

test('in-flight previews fail closed if revoked, re-enabled or invalidated by a reverted edit', async () => {
  for (const cancel of ['revoke', 'renew', 'revert']) {
    let snapshots = 0
    const stage = {
      async settled() {
        if (cancel === 'revert') {
          studio.addText('Other')
          studio.undo()
        } else {
          studio.allowAgentPreviews(false)
          if (cancel === 'renew') studio.allowAgentPreviews(true)
        }
      },
      async snapshot() {
        snapshots++
        return new Blob()
      },
    }
    const { studio, run } = setup(stage)
    studio.allowAgentPreviews(true)
    const result = await run('render_preview')
    assert.equal(result.ok, false)
    assert.equal(result.data, undefined)
    assert.equal(snapshots, 0)
  }
})

test('manual edits to automatic layers are protected, including after undo and redo', async () => {
  const { studio, run } = setup()
  const base = studio.project
  const layer = base.layers.find((l) => l.generated && !l.locked)!
  assert.ok(layer)
  const before = studio.revision
  studio.update(layer.id, { locked: true })
  assert.equal(studio.layer(layer.id).edited, undefined)
  studio.undo()
  assert.equal(studio.project, base)
  assert.ok(studio.revision > before)
  const response = await run('edit_layer', { id: layer.id, opacity: 0.31 })
  assert.ok(response.ok, response.error)
  assert.ok(studio.layer(layer.id).edited)
  assert.ok(studio.undo())
  assert.equal(studio.layer(layer.id).edited, undefined)
  assert.ok(studio.redo())
  assert.ok(studio.layer(layer.id).edited)
  const current = studio.project
  assert.equal((await run('apply_concept', { proposalId: 'expired' })).ok, false)
  assert.equal((await run('review_composition', { proposalId: 'expired' })).ok, false)
  const info = await run('suggest_focus', { assetId: 'lily-full' })
  assert.ok(info.ok, info.error)
  assert.doesNotMatch(JSON.stringify(info), /data:image|\.webp|\.png|https?:/i)
  assert.equal(studio.project, current)
})
