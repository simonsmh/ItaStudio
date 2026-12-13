import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { effectiveFocal, focalPixels, opticalBlur, patchPhotography } from '../src/engine/roads/exposure'
import { opticalField } from '../src/engine/roads/roadShots'
import { coastKeys, Dynamics } from '../src/engine/roads/simulation'
import { drive, DriveSession, availableAngles } from '../src/studio/drive'
import { parseProject } from '../src/studio/files'
import { projectTemplate } from '../src/studio/layout'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

test('full-frame optics stay calibrated on portrait, landscape, cropped working areas and photo cameras', () => {
  for (const aspect of [0.57, 1, 1.54, 2.4])
    for (const mm of [18, 50, 85, 135]) {
      const camera = new PerspectiveCamera(opticalField(mm, aspect), aspect)
      assert.ok(Math.abs(effectiveFocal(camera) - mm) < 1e-6)
      const f = focalPixels(930, 840, mm)
      camera.fov = (Math.atan(920 / (2 * f)) * 360) / Math.PI
      camera.userData.itaFilmGate = 930 / 920
      assert.ok(Math.abs(effectiveFocal(camera.clone()) - mm) < 1e-6)
    }
  assert.equal(opticalBlur(0.43, undefined, 10), 0.43)
  const open = { focalLength: 85, aperture: 2 }
  const strength = opticalBlur(0, open, 10)
  assert.ok(strength > 0 && strength <= 1)
  assert.ok(opticalBlur(0, open, 10, 30) < strength)
  assert.ok(opticalBlur(0, open, 20) < strength)
  assert.ok(opticalBlur(0, { ...open, aperture: 11 }, 10) < strength)
})

test('partial edits, individual auto controls and full lens or film resets persist without tinting the wrap', () => {
  const s = new Studio()
  s.replace(projectTemplate(true))
  const p = s.project
  s.environment({ lens: { focalLength: 50, aperture: 1.8 }, grade: { look: 'tungsten', grain: 0.3 } })
  s.environment({ lens: { aperture: undefined }, grade: { strength: 0.65 } })
  const result = s.project.scene
  assert.deepEqual(result.lens, { focalLength: 50 })
  assert.partialDeepStrictEqual(result.grade!, { look: 'tungsten', grain: 0.3, strength: 0.65 })
  s.environment({ scene: 'garage', weather: 'rain', wetness: 0.76 })
  assert.deepEqual(s.project.scene.lens, result.lens)
  assert.deepEqual(s.project.scene.grade, result.grade)
  assert.equal(s.project.scene.wetness, 0)
  assert.equal(s.project.scene.weather, 'cloud')
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(s.project))).scene, s.project.scene)
  s.environment({ lens: {}, grade: {} })
  assert.ok(!('lens' in s.project.scene) && !('grade' in s.project.scene))
  assert.deepEqual(s.project.layers, p.layers)
  assert.deepEqual(s.project.paint, p.paint)
  s.undo()
  assert.deepEqual(s.project.scene.grade, result.grade)
  assert.deepEqual(patchPhotography({ lens: result.lens }, { lens: { focalLength: undefined } }), {})
})

test('trip resets, switching projects, parking, dry venues and manual takeover have no stale settings', () => {
  const d = new DriveSession(),
    p = projectTemplate(true)
  const lens = { focalLength: 105, aperture: 2.4, shutter: 30 }
  d.start(p, { route: 'pass', camera: 'trackside', lane: 'outer', lens, grade: { look: 'chrome' } })
  d.ready()
  assert.equal(d.parking().grade?.look, 'chrome')
  assert.deepEqual(d.parking().lens, lens)
  assert.equal(d.state.lane, 'outer')
  d.change({ mode: 'manual' })
  assert.equal(d.state.lane, 'hold')
  d.change({ grade: {}, lens: {} })
  assert.equal(d.parking().grade, undefined)
  assert.equal(d.parking().lens, undefined)
  d.change({ route: 'studio', lens, grade: { look: 'noir' } })
  assert.ok(availableAngles('studio').some((a) => a === d.state.camera))
  assert.equal(d.state.paused, true)
  d.change({ route: 'showroom', weather: 'rain', wetness: 1 })
  assert.equal(d.state.paused, false)
  assert.equal(d.state.weather, 'cloud')
  assert.equal(d.state.wetness, 0)
  d.stop()
  d.start(p)
  assert.equal(d.state.lens, undefined)
  assert.equal(d.state.grade, undefined)
  assert.equal(availableAngles('pass').length, 8)
})

test('cruise changes lanes smoothly and holds a partial change across speed settings', () => {
  for (const road of ['pass', 'city', 'coast'])
    for (const kmh of [20, 70, 150]) {
      const d = new Dynamics(road)
      d.speed = kmh / 3.6
      d.selectLane('outer')
      assert.equal(d.lateral, -1.59)
      const go = (n: number) => {
        for (let i = 0; i < n; i++) d.step(1 / 60, coastKeys(), 'cruise', kmh)
      }
      go(600)
      assert.ok(Math.abs(d.lateral + 4.58) < 0.1, road + ' ' + kmh + ' ' + d.lateral)
      d.selectLane('inner')
      go(55)
      const x = d.lateral
      assert.ok(x > -4.58 && x < -1.59)
      d.selectLane('hold')
      go(960)
      assert.ok(Math.abs(d.lateral - x) < 0.12)
      d.selectLane('inner')
      go(540)
      assert.ok(Math.abs(d.lateral + 1.59) < 0.1)
    }
})

test('WebMCP validates optics, film and cruise and preserves the current project until park', async () => {
  const s = new Studio()
  s.replace(projectTemplate(true))
  const tools = toolsFor(s, () => undefined)
  const apply = (k: string, patch: object) => tools.find((t) => t.name === 'itasha_' + k)!.execute(patch)
  const before = s.project
  for (const invalid of [
    { lens: { aperture: 0 } },
    { lens: { shutter: 2001 } },
    { grade: { look: 'invalid' } },
    { grade: { temperature: 2000 } },
    { grade: { grain: 1.01 } },
  ]) {
    assert.partialDeepStrictEqual(await apply('set_scene', invalid), { ok: false })
    assert.equal(s.project, before)
  }
  const lens = { aperture: 8, shutter: 30, focalLength: 85 }
  const grade = { look: 'noir', shoulder: 0.35 }
  assert.partialDeepStrictEqual(await apply('set_scene', { lens, grade }), {
    ok: true,
    data: { lens, grade },
  })
  const p = s.project
  try {
    assert.partialDeepStrictEqual(
      await apply('drive', { action: 'start', route: 'pass', lane: 'outer', camera: 'wheel' }),
      { ok: true, data: { lens, grade, lane: 'outer' } },
    )
    assert.partialDeepStrictEqual(
      await apply('drive', { action: 'set', lens: {}, grade: { look: 'amber' } }),
      { ok: true, data: { grade: { look: 'amber', shoulder: 0.35 } } },
    )
    assert.equal(s.project, p)
    drive.ready()
    await apply('drive', { action: 'park' })
    assert.equal(s.project.scene.lens, undefined)
    assert.equal(s.project.scene.grade?.look, 'amber')
    s.undo()
    assert.deepEqual(s.project.scene, p.scene)
  } finally {
    drive.stop()
  }
})
