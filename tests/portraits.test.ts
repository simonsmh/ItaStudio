import assert from 'node:assert/strict'
import test from 'node:test'
import { assetById } from '../src/data/library'
import { archiveKeys } from '../src/data/portraits'
import { parseProject } from '../src/studio/files'
import { projectTemplate } from '../src/studio/layout'
import { readAutosave, projectKey } from '../src/studio/sceneMigration'

test('original files and autosaves keep the old images, focus coordinates and favorites exactly once', async () => {
  const p = projectTemplate()
  for (const key of archiveKeys) {
    const prev = 'v1-' + key
    const project = {
      ...p,
      artRevision: undefined,
      hero: key,
      settings: { ...p.settings, edition: undefined },
      focuses: [{ assetId: key, x: 0.312, y: 0.5, width: 0.255 }],
      layers: p.layers
        .filter((l) => l.kind === 'image' && l.assetId === 'lily')
        .map((l) => ({ ...l, assetId: key })),
    }
    assert.ok(project.layers.length)
    const saved = { project, favorites: [key, 'sakura', 'ef-jsspsi'], recent: ['#005ea5'] }
    const read = await readAutosave(async (k) => (k === projectKey ? saved : undefined))
    const result = read.design!
    assert.equal(result.project.hero, prev)
    assert.equal(assetById(prev)?.image, './art/' + key + '.webp')
    assert.equal(assetById(prev)?.thumb, './art/thumbs/' + key + '.webp')
    assert.equal(assetById(key)?.image, './art/portraits/' + key + '.webp')
    assert.deepEqual(result.favorites, [prev, 'sakura', 'ef-jsspsi'])
    assert.deepEqual(result.recent, saved.recent)
    assert.deepEqual(result.project.focuses, [{ ...project.focuses[0], assetId: prev }])
    assert.deepEqual(
      result.project.layers,
      project.layers.map((l) => ({ ...l, assetId: prev })),
    )
    const file = parseProject(JSON.parse(JSON.stringify(project)))
    assert.equal(file.hero, prev)
    assert.equal(file.artRevision, 2)
    assert.deepEqual(file.layers, JSON.parse(JSON.stringify(result.project.layers)))
    assert.deepEqual(parseProject(file), file)
    assert.equal(project.hero, key)
    assert.equal(saved.favorites[0], key)
  }
  const current = await readAutosave(async () => ({
    project: p,
    favorites: ['lily', 'v1-lily'],
    recent: [],
  }))
  assert.deepEqual(current.design?.favorites, ['lily', 'v1-lily'])
  assert.equal(current.design?.project.hero, 'lily')
})
