import assert from 'node:assert/strict'
import { launch } from './harness.mjs'

const { start, ready, page, call, design, click, shot, close, urls, errors, log } = await launch({
  screen: { width: 1440, height: 900 },
})
const panel = page.locator('.float-panel')
const openLibrary = async () => {
  if (
    !(await panel.getByRole('button', { name: '智能布局设置' }).isVisible()) &&
    !(await panel.locator('.review-current').isVisible())
  )
    await click('素材', page.getByRole('navigation'))
}
try {
  await start()
  await ready()
  await call('render_preview', { size: 480 }, true)
  const origin = await design()
  const ref = origin.layers.find((l) => l.slot === 'main' && l.face === 'left')
  assert.ok(ref)
  const { proposals } = await call('plan_concepts', { assetId: ref.assetId })
  const { proposalId } = proposals[0]
  await call('set_paint', { base: '#143453' })
  await call('apply_concept', { proposalId }, true)
  await call('history', { action: 'undo' })
  await call('apply_concept', { proposalId }, true)
  assert.deepEqual((await design()).layers, origin.layers)
  await call('edit_layer', { id: ref.id, rotation: -8 })
  const manual = await call('add_text', {
    text: 'STUDIO',
    face: 'left',
    x: 0.57,
    y: 0.65,
    width: 0.012,
    flipX: true,
  })
  const before = await design()
  const fixed = before.layers.find((l) => l.id === ref.id)
  assert.ok(fixed.edited)
  const review = await call('review_composition')
  assert.equal(review.sampling, 'pixels')
  const warning = review.issues.find((i) => i.layerId === manual.id)
  assert.ok(warning)
  const result = await call('improve_composition')
  assert.equal(result.applied, false)
  assert.deepEqual((await design()).layers, before.layers)
  await openLibrary()
  if (!(await panel.locator('.review-current').isVisible())) await click('智能布局设置', panel)
  await panel.locator('.review-current').click()
  await panel.locator('.composition-body').waitFor()
  assert.equal(await panel.locator('.review-current b').textContent(), review.score + '/100')
  const showAll = panel.locator('.composition-more')
  if (await showAll.isVisible()) await showAll.click()
  const target = panel
    .locator('.composition-jump')
    .filter({ hasText: '图层 ' + before.layers.length })
    .first()
  await target.scrollIntoViewIfNeeded()
  await shot('review')
  await target.click()
  assert.equal((await design()).selected, manual.id)
  await openLibrary()
  await click('整车提案', panel)
  const dialog = page.getByRole('dialog', { name: '整车提案' })
  const risk = dialog.locator('.concept-risk').first()
  await risk.click({ timeout: 95000 })
  await dialog.locator('.concept-print .concept-sheet[data-state=ready]').waitFor()
  await dialog.locator('.concept-pin').waitFor()
  await shot('issue-pin')
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.deepEqual((await design()).layers, before.layers)
  const plans = await call('plan_concepts', { from: 'right' })
  const plan = plans.proposals.find((s) => s.id === 'asymmetric')
  assert.ok(plan.issues.some((i) => i.layerId === manual.id))
  await call('apply_concept', { proposalId: plan.proposalId })
  const after = await design()
  for (const id of [manual.id, ref.id]) {
    assert.deepEqual(
      after.layers.find((l) => l.id === id),
      before.layers.find((l) => l.id === id),
    )
  }
  await call('apply_concept', { proposalId: plan.proposalId }, true)
  await call('history', { action: 'undo' })
  assert.deepEqual((await design()).layers, before.layers)
  assert.deepEqual(errors, [])
  assert.deepEqual(urls, [])
  log(
    'Revocation, stale proposal IDs after undo, current report, warning jump, panel marker and manual-edit retention passed',
  )
} catch (e) {
  await shot('failure').catch(() => {})
  throw e
} finally {
  await close()
}
