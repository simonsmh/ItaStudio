import assert from 'node:assert/strict'
import test from 'node:test'
import { newScene, scenes } from '../src/data/scenes'
import { DriveSession, roadFromURL } from '../src/studio/drive'
import { parseProject, readProject } from '../src/studio/files'
import { projectTemplate } from '../src/studio/layout'
import { projectKey, readAutosave } from '../src/studio/sceneMigration'
import { Studio } from '../src/studio/store'
import { toolsFor } from '../src/studio/webmcp'

const legacy = {
  ...projectTemplate(),
  scene: {
    ...newScene('coast'),
    scene: 'private',
    setting: 'photo' as const,
    cameraHeight: 1.3,
    rotation: -32,
  },
  worlds: [{ id: 'private', name: 'Hidden', src: 'data:image/png;base64,PRIVATE', thumb: 'PRIVATE' }],
}

test('every old built-in environment resolves to a modeled scene, preserving lighting and stripping obsolete controls', () => {
  const project = projectTemplate(true)
  for (const { id } of scenes) {
    for (const setting of [undefined, 'photo']) {
      const scene = {
        scene: id,
        setting,
        rotation: 33,
        cameraHeight: 1.5,
        exposure: 0.42,
        intensity: 1.2,
        weather: 'rain',
        wetness: 0.84,
        lights: true,
      }
      const p = parseProject({ ...project, scene })
      assert.deepEqual(p.scene, {
        ...newScene(id),
        exposure: scene.exposure,
        intensity: scene.intensity,
        weather: ['studio', 'garage', 'showroom'].includes(id) ? 'cloud' : 'rain',
        wetness: ['studio', 'garage', 'showroom'].includes(id) ? 0 : 0.84,
        lights: true,
      })
    }
  }
  assert.throws(() => parseProject({ ...legacy, worlds: [] }), /场景/)
  assert.throws(() =>
    parseProject({ ...legacy, scene: { ...legacy.scene, scene: 'https://example.test' } }),
  )
})

test('older files retain camera and editable layers while private scenes stay only in the original file', async () => {
  const camera = { view: 'free', angle: 0.3, pitch: 0.4, zoom: 1.2, panX: -0.1, panY: 0.13 }
  const content = JSON.stringify({ ...legacy, camera })
  const file = new File([content], 'legacy.ita')
  const result = await readProject(file)
  assert.match(result.migrationNotice!, /保留原 .ita 文件/)
  assert.equal(await file.text(), content)
  assert.deepEqual(result.scene, newScene('studio'))
  assert.deepEqual(result.camera, camera)
  assert.deepEqual(result.layers, JSON.parse(content).layers)
  assert.ok(!('worlds' in result))
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|Hidden|cameraHeight/)
  const current = { ...newScene('alps'), roadPosition: 49, roadLane: 1.3, backgroundBlur: 0.78 }
  const withOldLibrary = parseProject({ ...legacy, scene: current })
  assert.deepEqual(withOldLibrary.scene, current)
  assert.ok(!('worlds' in withOldLibrary))
  assert.deepEqual(parseProject(withOldLibrary), withOldLibrary)
})

test('autosave isolates an older private library, ignores its poster and resumes the new slot first', async () => {
  const old = {
    project: legacy,
    favorites: ['lily'],
    recent: ['#ffffff'],
    poster: { image: 'data:image/webp;base64,PRIVATE', aspect: 1.5 },
  }
  const original = structuredClone(old)
  const { key, design } = await readAutosave(async (id) => (id === projectKey ? old : undefined))
  assert.notEqual(key, projectKey)
  assert.deepEqual(old, original)
  assert.ok(design?.archived)
  assert.deepEqual(design.project.scene, newScene('studio'))
  assert.equal(design.poster, undefined)
  assert.doesNotMatch(JSON.stringify(design), /PRIVATE|Hidden/)
  const current = { ...design, project: { ...design.project, scene: newScene('alley') } }
  const resumed = await readAutosave(async (id) => {
    assert.equal(id, key, 'must not read the old private payload on subsequent starts')
    return current
  })
  assert.equal(resumed.key, key)
  assert.deepEqual(resumed.design?.project, current.project)
  const ordinary = await readAutosave(async (id) => (id === projectKey ? current : undefined))
  assert.equal(ordinary.key, projectKey)
  await assert.rejects(
    readAutosave(async () => {
      throw Error('cannot read')
    }),
    /cannot read/,
  )
})

test('studio opens a moving neon drive by default, explicit links and parked road settings remain available', () => {
  const session = new DriveSession()
  const project = projectTemplate()
  session.start(project)
  assert.equal(session.state.route, 'neon')
  assert.equal(session.state.paused, false)
  assert.equal(session.state.time, 'night')
  assert.equal(session.state.weather, 'rain')
  assert.equal(session.state.lights, true)
  const performance = {
    reflectionFps: 22,
    probeFps: 12,
    frameMs: 16.65,
    width: 1920,
    height: 1080,
    frameScale: 0.78,
  }
  Object.assign(session.telemetry, performance)
  assert.partialDeepStrictEqual(session.summary(), performance)
  session.start(project, roadFromURL('?drive=studio&camera=chase'))
  assert.equal(session.state.route, 'studio')
  assert.ok(session.state.paused)
  assert.equal(session.state.camera, 'quarter')
  assert.equal(session.telemetry.width, undefined)
  session.change({ time: 'night' })
  assert.equal(session.state.lights, false)
  const road = { ...newScene('coast'), time: 'dawn' as const, exposure: 0.57, backgroundBlur: 0.43 }
  session.start({ ...project, scene: road })
  assert.partialDeepStrictEqual(session.state, {
    route: 'coast',
    time: 'dawn',
    exposure: 0.57,
    backgroundBlur: 0.43,
  })
  assert.deepEqual(project.scene, newScene('studio'))
})

test('WebMCP exposes only built-in modeled locations and refuses obsolete controls without editing', async () => {
  const studio = new Studio()
  studio.replace(parseProject(legacy))
  const before = studio.project
  const tools = toolsFor(studio, () => undefined)
  assert.equal(tools.length, 43)
  assert.ok(tools.some((tool) => tool.name === 'itasha_export_uv_template'))
  const tool = (name: string) => tools.find((t) => t.name === 'itasha_' + name)!
  assert.doesNotMatch(JSON.stringify(tool('set_scene')), /cameraHeight|photo|rotation/)
  const list = await tool('list_library').execute({ kind: 'scenes' })
  const expected = scenes.map(({ id, name }) => ({
    id,
    name,
    drive: id !== 'studio',
    studio: id === 'studio',
  }))
  assert.partialDeepStrictEqual(list, { ok: true, data: { scenes: expected } })
  for (const patch of [
    { scene: 'private' },
    { setting: 'photo' },
    { cameraHeight: 1.3 },
    { rotation: 40 },
  ]) {
    assert.partialDeepStrictEqual(await tool('set_scene').execute(patch), { ok: false })
    assert.equal(studio.project, before)
  }
  assert.doesNotMatch(JSON.stringify(await tool('get_design').execute({})), /PRIVATE|Hidden|cameraHeight/)
  const route = { scene: 'coast', setting: 'model', time: 'night', roadPosition: 84 }
  assert.partialDeepStrictEqual(await tool('set_scene').execute(route), {
    ok: true,
    data: { ...route, lights: true },
  })
  studio.environment({ scene: 'studio', weather: 'rain', wetness: 0.9 })
  assert.deepEqual(studio.project.scene, newScene('studio'))
  studio.environment({ time: 'dawn' })
  assert.equal(studio.project.scene.lights, false)
})
