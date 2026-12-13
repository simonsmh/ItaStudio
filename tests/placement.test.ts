import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { cars, heroes } from '../src/data/library'
import { guideDepth, loadGuide } from '../src/engine/guides'
import { createLayout, defaults, projectTemplate, refitVehicle, focusBox } from '../src/studio/layout'
import { inspectArtwork } from '../src/studio/inspection'
import { faces, layouts } from '../src/studio/types'
import { parseProject } from '../src/studio/files'
import { Studio } from '../src/studio/store'

// Exercise the compressed, shipped depth maps and the shipped image focus data.
// Coverage and crease scores are trajectory checks on the virtual model.
const fullMatrix = process.argv.includes('--matrix') || process.env.MATRIX === 'all'
test(
  fullMatrix
    ? 'all car × illustration × style × side combinations'
    : 'every hero on Model 3 and representative focal boxes on every car',
  async (t) => {
    const request = globalThis.fetch
    globalThis.fetch = async (url) => new Response(readFileSync('public/' + String(url)))
    try {
      const project = projectTemplate()
      const risks: string[] = []
      let n = 0
      for (const car of cars) {
        const maps = await loadGuide(car)
        assert.ok(maps, 'missing depth maps for ' + car.id)
        for (const face of faces)
          assert.ok(
            maps[face].data.some((v) => v > 0),
            car.id + ' ' + face,
          )
        if (car.id === 'model3') {
          assert.equal(guideDepth(maps.left, 0.17, 0.67), 0)
          assert.ok(guideDepth(maps.left, 0.55, 0.45))
          const before = inspectArtwork(project, 'left')
          const main = project.layers.find((l) => l.slot === 'main' && l.face === 'left')!
          assert.equal(before.needReview, 0)
          // Place the eye line across the measured Model 3 B-pillar seam.
          const delta =
            0.521 -
            focusBox(
              heroes.find((a) => a.id === main.assetId)!,
              main,
            ).x
          const moved = project.layers.map((l) => (l === main ? { ...l, x: l.x + delta } : l))
          assert.ok(
            inspectArtwork({ ...project, layers: moved }, 'left').layers.some((l) => l.seam && l.subject),
          )
          assert.ok(before.layers.find((l) => l.layerId === main.id)?.ppi)
        }
        const fitted = { ...project, carId: car.id, layers: refitVehicle(project, car.id) }
        const risk = inspectArtwork(fitted).layers.filter((l) => l.issues.length > 0)
        assert.deepEqual(
          risk.map((r) => [car.id, r.name, r.issues]),
          [],
        )
        const count = risks.length
        const sample =
          fullMatrix || car.id === 'model3'
            ? heroes
            : heroes.filter(
                (a, i) =>
                  i < 7 ||
                  i % 129 === 0 ||
                  ['ak-1035', 'lily-full', 'kaltsit', 'kafka', 'sirin', 'jinhsi', 'ellen-full'].includes(
                    a.id,
                  ),
              )
        for (const hero of sample)
          for (const mode of layouts) {
            const layers = createLayout(hero, { ...defaults, mode }, [], 'left', car.id)
            const p = { ...project, carId: car.id, hero: hero.id, layers }
            for (const face of ['left', 'right'] as const) {
              const check = inspectArtwork(p, face)
              assert.ok(check.measured)
              assert.equal(layers.filter((l) => l.slot === 'main' && l.face === face).length, 1)
              assert.equal(layers.filter((l) => l.slot === 'title' && l.face === face).length, 1)
              if (check.needReview) risks.push([hero.id, car.id, mode, face].join(' '))
              n++
            }
          }
        if (fullMatrix) {
          console.log(car.id, n, 'layouts tested,', risks.length, 'flagged so far')
          if (risks.length > count) console.log('Review:', risks.slice(count, count + 10))
        }
      }
      t.diagnostic(n + ' layouts checked, flagged ' + risks.length)
      assert.deepEqual(risks, [])
      const route = [...cars, ...cars.slice().reverse()]
      let touring = project
      const positions = (p: typeof project) => p.layers.map(({ id, x, y, width }) => [id, x, y, width])
      for (const car of route) {
        const direct = { ...project, carId: car.id, layers: refitVehicle(project, car.id) }
        touring = parseProject(
          JSON.parse(JSON.stringify({ ...touring, carId: car.id, layers: refitVehicle(touring, car.id) })),
        )
        assert.deepEqual(positions(touring), positions(direct), 'vehicle-switch drift on ' + car.id)
        const title = touring.layers.find((l) => l.face === 'left' && l.slot === 'title')!
        t.diagnostic(car.id + ' title width ' + title.width.toFixed(4))
        assert.ok(title.width >= 0.064)
      }
      assert.deepEqual(positions(touring), positions(project), 'return to the initial car')
      const studio = new Studio()
      studio.vehicle('supra')
      const moved = studio.project.layers.find((l) => l.fitOrigin)!
      assert.ok(moved)
      assert.deepEqual(studio.update(moved.id, { opacity: 0.77 }).fitOrigin, moved.fitOrigin)
      const edited = studio.update(moved.id, { width: moved.width * 0.91 })
      assert.equal(edited.fitOrigin, undefined)
      studio.vehicle('model3')
      const target = studio.layer(edited.id)
      assert.equal(target.fitOrigin?.width ?? target.width, edited.width)
    } finally {
      globalThis.fetch = request
    }
  },
)
