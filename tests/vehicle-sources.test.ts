import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import published from '../cloudflare/media.json'
import sources from '../tools/vehicle-sources.json'
import { cars, layoutsFor } from '../src/data/library'
import { paintShopId } from '../src/engine/tesla'
import { modelReadiness } from '../src/studio/modelReadiness'

test('redistributed GLBs have traceable source, attribution, matching catalogue evidence and bytes', () => {
  for (const [id, s] of Object.entries(sources)) {
    const car = cars.find((c) => c.id === id)
    assert.ok(car, id)
    assert.equal(car.derivedFrom, undefined, id)
    assert.ok(/^CC-BY-4\.0(?:\s|$)/.test(s.credit.license), id)
    assert.match(s.verifiedPage.license, /^https?:\/\/creativecommons\.org\/licenses\/by\/4\.0\/$/)
    assert.ok(car.credit.author.includes(s.credit.author), id)
    assert.ok(car.credit.author.includes(s.verifiedPage.profile), id)
    assert.match(s.file, /^[a-f0-9]{32}\.glb$/)
    assert.ok(car.credit.source.includes(s.file.slice(0, -4)), id)
    if ('mirror' in s) assert.ok(car.credit.author.includes(s.mirror.author), id)
    for (const value of [s.sha256, s.decodedSha256, s.distributionSha256])
      assert.match(value, /^[a-f0-9]{64}$/)
    const url = '/vehicles/' + id + '.glb'
    assert.equal(Object.hasOwn(published, url), false, id + ' shadowed by an R2 asset')
    const bytes = readFileSync('public' + url)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), s.distributionSha256, id)
    assert.ok(bytes.length < 12 * 1024 * 1024)
    assert.ok(modelReadiness(car).wheelbaseMm, id)
  }
})

test('independent Tesla meshes keep their own identities through Paint Shop template lookup', () => {
  for (const [id, template] of [
    ['model3-highland', 'model3-2024-base'],
    ['models-plaid', 'models-2021'],
  ]) {
    const car = cars.find((c) => c.id === id)!
    assert.ok(layoutsFor(car).includes('tesla'))
    assert.equal(paintShopId(id), template)
    assert.notEqual(car.credit.source, cars.find((c) => c.id === template)!.credit.source)
    assert.equal(paintShopId(template), template)
  }
})
