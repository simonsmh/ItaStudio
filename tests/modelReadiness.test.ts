import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { VehicleReadiness } from '../src/ui/VehicleReadiness'
import cars from '../src/data/cars.json'
import evidence from '../src/data/model-evidence.json'
import { vehicleReferences } from '../src/data/vehicleReferences'
import { faces, type Car } from '../src/studio/types'
import { modelReadiness, type ModelEvidence } from '../src/studio/modelReadiness'
import {
  browseFleet,
  favoriteVehicle,
  indexFleet,
  parseFleetPreferences,
  recentLimit,
  visitVehicle,
  type FleetFilters,
} from '../src/studio/fleet'

const legacy = cars.find((c) => c.id === 'model3')!
const fixture: Car = { ...legacy, id: 'test', nativeUV: true }
const values = evidence.model3
const inspect = (patch: Partial<ModelEvidence>) => modelReadiness(fixture, { ...values, ...patch })
const filters: FleetFilters = { make: '', grade: '', scope: 'all', search: '', uv: 'studio' }

test('every listed GLB has a measured mesh, six paired projections and wheel measurements', () => {
  assert.ok(cars.length >= 95)
  for (const c of cars) {
    const r = modelReadiness(c)
    assert.equal(r.triangles, c.triangles, c.id)
    assert.ok(r.paintTriangles && r.paintTriangles <= c.triangles, c.id)
    assert.ok(r.paintAreaM2 && r.paintAreaM2 > 0, c.id)
    assert.ok(r.density && r.density > 0, c.id)
    assert.ok(r.glassTriangles !== null && r.glassTriangles >= 0, c.id)
    assert.ok(r.guides && faces.every((f) => r.guides![f] > 0 && r.guides![f] < 1), c.id)
    assert.ok(r.maxMismatch !== null && r.maxMismatch <= 0.02, c.id)
    assert.ok(r.wheelbaseMm && r.wheelbaseMm < r.dimensionsMm[0], c.id)
    assert.ok(r.contactErrorMm !== null && r.contactErrorMm <= 40, c.id)
    assert.ok(r.uvRatio !== null && r.uvRatio >= 0 && r.uvRatio <= 1, c.id)
    assert.equal(r.reference !== null, Object.hasOwn(vehicleReferences, c.id), c.id)
    if (c.derivedFrom) assert.equal(r.grade, 'B', c.id)
  }
})

test('old Model 3 uses external mirror-inclusive dimensions, signed deviations and actual guide occupancy', () => {
  const r = modelReadiness(legacy)
  assert.equal(r.grade, 'S')
  assert.deepEqual(r.reasons, [])
  assert.deepEqual(r.dimensionsMm, [4694, 2115, 1403])
  assert.deepEqual(r.reference?.dimensionsMm, [4694, 2088, 1443])
  assert.deepEqual(r.reference?.deltaMm, [0, 27, -40, -10])
  assert.equal(r.reference?.wheelbaseMm, 2875)
  assert.equal(r.wheelbaseMm, 2865)
  assert.equal(r.contactErrorMm, 0.02)
  assert.match(r.reference!.source, /^https:\/\/www\.tesla\.cn\/ownersmanual\/2017_2023_model3\//)
  assert.ok(r.guides && r.guides.roof < 0.1 && r.guides.left > 0.4)
  r.dimensionsMm[0] = 1
  r.reference!.dimensionsMm[0] = 2
  r.guides!.roof = 0
  assert.equal(modelReadiness(legacy).dimensionsMm[0], 4694)
  assert.equal(modelReadiness(legacy).reference?.dimensionsMm[0], 4694)
  assert.ok(modelReadiness(legacy).guides!.roof > 0)
})

test('the grade follows measured paint density, glass, UV, guides and tyre contact independently', () => {
  assert.equal(inspect({}).grade, 'S')
  assert.equal(inspect({}).reference, null)
  assert.equal(
    inspect({
      paintAreaM2: 10,
      paintTriangles: 30000,
      uvRatio: 0.98,
      maxMismatch: 0.005,
      contactErrorMm: 5,
    }).grade,
    'S',
  )
  assert.equal(inspect({ paintAreaM2: 10, paintTriangles: 29999 }).grade, 'A')
  assert.equal(
    inspect({ paintAreaM2: 10, paintTriangles: 10000, maxMismatch: 0.01, contactErrorMm: 10 }).grade,
    'A',
  )
  assert.equal(inspect({ paintAreaM2: 10, paintTriangles: 9999 }).grade, 'B')
  assert.equal(inspect({ glassTriangles: 0 }).grade, 'B')
  assert.equal(inspect({ uvRatio: 0.97 }).grade, 'A')
  assert.equal(inspect({ maxMismatch: 0.00501 }).grade, 'A')
  assert.equal(inspect({ maxMismatch: 0.011 }).grade, 'B')
  assert.equal(inspect({ maxMismatch: 0.021 }).grade, 'C')
  assert.equal(inspect({ contactErrorMm: 6 }).grade, 'A')
  assert.equal(inspect({ contactErrorMm: 11 }).grade, 'B')
  assert.equal(inspect({ contactErrorMm: 41 }).grade, 'C')
  assert.equal(inspect({ coverage: [0.1, 0.1, 0.2, 0.1, 0.1, 0] }).grade, 'C')
  assert.equal(inspect({ coverage: [0.2] }).grade, 'C')
  assert.equal(inspect({ wheelbaseMm: 0 }).grade, 'C')
  assert.equal(inspect({ paintAreaM2: NaN }).grade, 'C')
  assert.equal(inspect({ glassTriangles: NaN }).grade, 'B')
  assert.equal(inspect({ paintTriangles: 0 }).grade, 'C')
})

test('source, visible modifications, UV support and manual tolerances limit the grade', () => {
  assert.equal(modelReadiness({ ...fixture, derivedFrom: 'model3' }, values).grade, 'B')
  for (const series of ['宽体', '低趴', '概念版', 'Prototype']) {
    assert.equal(modelReadiness({ ...fixture, series }, values).grade, 'B')
  }
  assert.equal(modelReadiness({ ...fixture, nativeUV: false }, values).grade, 'A')
  assert.equal(modelReadiness(legacy, { ...values, wheelbaseMm: 2760 }).grade, 'A')
  assert.equal(modelReadiness(legacy, { ...values, wheelbaseMm: 2600 }).grade, 'B')
  assert.equal(modelReadiness({ ...legacy, triangles: legacy.triangles - 1 }).grade, 'C')
  assert.equal(modelReadiness({ ...fixture, id: '__proto__' }).grade, 'C')
  assert.equal(modelReadiness({ ...fixture, id: 'constructor' }).reference, null)
})

test('local GLBs cannot borrow a catalogue ID to claim masks or manufacturer verification', () => {
  const local: Car = { ...legacy, source: 'blob:local', body: ['BodyPaint'], nativeUV: true }
  const raw = modelReadiness(local)
  assert.equal(raw.kind, 'local')
  assert.equal(raw.grade, 'C')
  assert.equal(raw.guides, null)
  assert.equal(raw.paintTriangles, null)
  assert.equal(raw.reference, null)
  assert.equal(raw.uvRatio, null)
  assert.equal(raw.wheelbaseMm, null)
  assert.equal(raw.contactErrorMm, null)
  assert.equal(raw.nativeUV, true)
  const hubs = [-1.4, -1.4, 1.4, 1.4].map((x, i) => ({
    x,
    y: 0.335,
    z: i % 2 ? -0.8 : 0.8,
    radius: 0.33,
    width: 0.2,
  }))
  const calibrated = (mode: string, positions = hubs) =>
    modelReadiness({
      ...local,
      wheelCalibration: { mode, hubs: positions },
    } as unknown as Car)
  assert.equal(calibrated('locked').grade, 'C')
  assert.equal(calibrated('spin', hubs.slice(0, 3)).grade, 'C')
  assert.equal(calibrated('spin', hubs.toReversed()).grade, 'C')
  for (const mode of ['spin', 'color', 'styles']) {
    const r = calibrated(mode)
    assert.equal(r.grade, 'B')
    assert.equal(r.wheelbaseMm, 2800)
    assert.equal(r.contactErrorMm, 5)
    assert.equal(r.reference, null)
  }
})

test('preferences guard storage corruption, deduplicate vehicle IDs and bound recent history', () => {
  const empty = parseFleetPreferences('broken JSON')
  assert.deepEqual(empty, { favorites: [], recent: [] })
  assert.deepEqual(parseFleetPreferences('{"favorites":[null,1,"","a","a","b"],"recent":"x"}'), {
    favorites: ['a', 'b'],
    recent: [],
  })
  const saved = favoriteVehicle(empty, 'gtr')
  assert.deepEqual(saved.favorites, ['gtr'])
  assert.deepEqual(favoriteVehicle(saved, 'gtr'), empty)
  let prefs = saved
  for (let i = 0; i < recentLimit + 4; i++) prefs = visitVehicle(prefs, 'car-' + i)
  assert.equal(prefs.recent.length, recentLimit)
  assert.equal(prefs.recent.at(-1), 'car-4')
  prefs = visitVehicle(prefs, 'car-4')
  assert.equal(prefs.recent[0], 'car-4')
  assert.strictEqual(visitVehicle(prefs, 'car-4'), prefs)
  assert.deepEqual(parseFleetPreferences(JSON.stringify(prefs)), prefs)
  assert.deepEqual(saved, { favorites: ['gtr'], recent: [] })
})

test('brand, alias, grade, template and favorites filters compose while preserving recent order', () => {
  const { items, brands } = indexFleet(cars)
  assert.ok(brands.length > 20)
  const prefs = { recent: ['modely', 'model3'], favorites: ['model3', 'su7', 'unknown-id'] }
  const ids = (query: Partial<FleetFilters>) =>
    browseFleet(items, { ...filters, ...query }, prefs).list.map((item) => item.car.id)
  assert.deepEqual(ids({ scope: 'recent', make: 'Tesla' }), prefs.recent)
  assert.deepEqual(ids({ scope: 'favorites', search: '旧款 毛豆三', grade: 'S' }), ['model3'])
  assert.deepEqual(ids({ scope: 'favorites', search: '小米 ＳＵ７' }), ['su7'])
  assert.deepEqual(ids({ make: 'Tesla', scope: 'favorites', uv: 'tesla' }), ['model3'])
  assert.equal(ids({ make: 'Tesla', uv: 'tesla' }).length, 14)
  assert.deepEqual(ids({ make: 'Tesla', grade: 'C' }), [])
  assert.deepEqual(
    ids({}),
    cars.map((c) => c.id),
  )
})

test('the evidence sheet exposes numeric checks and hides missing or local source links', () => {
  const render = (car: Car) =>
    renderToStaticMarkup(
      createElement(VehicleReadiness, {
        car,
        report: modelReadiness(car),
        sourceUV: false,
        previewNote: '',
      }),
    )
  const baseline = render(legacy)
  assert.match(baseline, /CAD/)
  assert.match(baseline, /0\.02 mm/)
  assert.ok(baseline.includes(legacy.credit.source))
  assert.ok(baseline.includes(vehicleReferences.model3.source))
  assert.match(baseline, /\+27/)
  assert.doesNotMatch(baseline, /\{\d+\}/)
  const partial = render(cars.find((c) => c.id === 'rx7')!)
  assert.match(partial, /27\.74%/)
  assert.doesNotMatch(partial, /tesla\.cn/)
  const local = render({ ...legacy, source: 'blob:local-data', body: ['BodyPaint'] })
  assert.doesNotMatch(local, /https?:|blob:local-data|0\.02 mm/)
})
