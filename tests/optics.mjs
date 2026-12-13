// Exercise the actual WebGL programs with an isolated scene, independently
// of time progression, steering integration, assets or the user's project.
import assert from 'node:assert/strict'
import { build } from 'vite'
import { launch } from './harness.mjs'

const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    rollupOptions: { input: 'optics-fixture', output: { format: 'iife' } },
  },
  plugins: [
    {
      name: 'optics-fixture',
      resolveId(id) {
        if (id === 'optics-fixture') return id
      },
      load(id) {
        if (id === 'optics-fixture')
          return `
        import * as T from 'three'
        import {Atmosphere, noiseField} from './src/engine/roads/atmosphere'
        import {Film} from './src/engine/roads/film'
        globalThis.fixture={T,Atmosphere,noiseField,Film}
      `
      },
    },
  ],
})
const { page, errors, close, log } = await launch({ engine: 'webgl' })
const shaderErrors = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.text().includes('X4122')) shaderErrors.push(m.text().slice(0, 320))
})
try {
  await page.addScriptTag({ content: bundle.output.find((f) => f.type === 'chunk').code })
  const stats = await page.evaluate(() => {
    const { T, Atmosphere, noiseField, Film } = globalThis.fixture
    const w = 643,
      h = 293
    const r = new T.WebGLRenderer({ antialias: false })
    r.setSize(w, h)
    const gl = r.getContext()
    let ggx = 0,
      unstable = 0
    const source = gl.shaderSource.bind(gl)
    gl.shaderSource = (shader, code) => {
      if (code.includes('GGX_SAMPLES')) {
        ggx++
        if (/1\.0\s*-\s*t1\s*\*\s*t1/.test(code)) unstable++
      }
      source(shader, code)
    }
    function frame() {
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    const skyScene = new T.Scene()
    const sky = new Atmosphere(skyScene, noiseField(), false)
    const eye = new T.PerspectiveCamera(42, w / h, 0.047, 856)
    function compare(a, b, minX = 0, maxX = w) {
      let error = 0
      for (let y = 0; y < h; y++)
        for (let x = minX; x < maxX; x++) {
          const i = 4 * (y * w + x)
          error += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
        }
      return error / ((maxX - minX) * h * 3)
    }
    function renderSky(heading, follow) {
      sky.turn(heading, 12)
      eye.rotation.set(0.51, follow ? 0 : -heading, 0, 'YXZ')
      eye.position.set(heading * 4, 1.7, heading * 9)
      r.render(skyScene, eye)
      return frame()
    }
    const skyErrors = []
    for (const time of ['day', 'night']) {
      sky.set({ route: 'coast', time, weather: time === 'day' ? 'cloud' : 'sun', intensity: 1 })
      const reference = renderSky(0, false)
      for (const yaw of [-0.46, 0.42]) {
        skyErrors.push({
          time,
          yaw,
          fixed: compare(reference, renderSky(yaw, false)),
          chase: compare(reference, renderSky(yaw, true)),
        })
      }
    }
    const cube = new T.WebGLCubeRenderTarget(32, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    new T.CubeCamera(0.047, 856, cube).update(r, skyScene)
    const pmrem = new T.PMREMGenerator(r)
    pmrem.fromCubemap(cube.texture).dispose()
    pmrem.dispose()
    cube.dispose()
    sky.dispose()

    // Uniform stripes behind an opaque panel and a tinted window.
    // The blur up to the silhouette must match the unobstructed background.
    const scene = new T.Scene(),
      panel = new T.Group(),
      weather = new T.Group()
    const wall = new T.Mesh(
      new T.PlaneGeometry(180, 80),
      new T.ShaderMaterial({
        vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'void main(){float x=mod(floor(gl_FragCoord.x/2.),2.);gl_FragColor=vec4(vec3(.03+x*.29),1.);}',
      }),
    )
    wall.position.z = -28
    const glass = new T.Mesh(
      new T.PlaneGeometry(1.6, 4),
      new T.MeshBasicMaterial({ color: 0x102841, transparent: true, opacity: 0.48, depthWrite: false }),
    )
    glass.position.set(1.3, 0.7, 0.1)
    const body = new T.Mesh(new T.PlaneGeometry(2.6, 4), new T.MeshBasicMaterial({ color: 0x512a04 }))
    body.position.set(-0.8, 0.7, 0.1)
    panel.add(body, glass)
    scene.background = new T.Color(0x342121)
    scene.add(wall, panel, weather)
    eye.position.set(0, 0.7, 5)
    eye.lookAt(0, 0.7, 0)
    eye.updateMatrixWorld()
    const film = new Film(true, false)
    const vehicle = { group: panel, car: { height: 1.4, width: 2, length: 4.7 } }
    const dragEnv = { route: 'city', quality: 'ultra', time: 'day', paused: true, backgroundBlur: 1 }
    function shoot(blur, visible, cheap = false, gesture = false) {
      panel.visible = visible
      film.render(
        r,
        scene,
        eye,
        gesture ? dragEnv : { ...dragEnv, backgroundBlur: blur },
        { speed: 0 },
        vehicle,
        weather,
        undefined,
        cheap,
        gesture,
      )
      if (eye.layers.mask !== 1 || body.layers.mask !== 1 || !scene.background || !r.autoClear)
        throw Error('Lens leaked scene state')
      return frame()
    }
    function stripes(p, min, max) {
      let sum = 0
      for (let y = 0; y < h; y++)
        for (let x = min; x < max; x++) {
          const i = 4 * (y * w + x)
          sum += Math.abs(p[i] - p[i + 8])
        }
      return sum / (h * (max - min))
    }
    const full = shoot(0, true),
      open = shoot(1, false),
      blur = shoot(1, true),
      low = shoot(1, true, true)
    // Only the moving subject should be drawn twice. Rebuilding the scene
    // when the camera changes and on release is required for correctness.
    let passes = 0
    wall.onBeforeRender = () => {
      passes++
    }
    const first = shoot(1, true, true, true)
    const second = shoot(1, true, true, true)
    const reuse = passes
    eye.position.x += 0.2
    eye.updateMatrixWorld()
    const moved = shoot(1, true, true, true)
    const final = shoot(1, true, true)
    const checks = {
      reuse,
      passes,
      first: compare(first, low),
      second: compare(first, second),
      moved: compare(moved, final),
      exterior: compare(blur, open, 134, 153),
      body: compare(full, blur, 204, 335),
      distance: [full, blur, low].map((p) => stripes(p, 16, 120)),
      window: [full, blur, low].map((p) => stripes(p, 384, 462)),
    }
    film.dispose()
    r.dispose()
    return { skyErrors, ggx, unstable, checks, error: gl.getError() }
  })
  log(stats)
  assert.deepEqual(errors, [])
  assert.deepEqual(shaderErrors, [])
  assert.equal(stats.error, 0)
  assert.equal(stats.checks.reuse, 1)
  assert.equal(stats.checks.passes, 3)
  assert.ok(stats.checks.first < 0.05 && stats.checks.second < 0.05 && stats.checks.moved < 0.05)
  assert.ok(stats.ggx > 0)
  assert.equal(stats.unstable, 0)
  for (const { fixed, chase, time } of stats.skyErrors) {
    assert.ok(fixed < 0.04)
    assert.ok(chase > (time === 'day' ? 1 : 0.06))
  }
  const { body, exterior, distance, window } = stats.checks
  assert.ok(body < 0.25 && exterior < 0.25)
  for (const [sharp, blur, low] of [distance, window]) {
    assert.ok(sharp > 10 && blur < 0.36 * sharp && low < 0.45 * sharp)
  }
} finally {
  await close()
}
