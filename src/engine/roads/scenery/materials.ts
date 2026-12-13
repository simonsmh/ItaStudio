import * as T from 'three'
import { passAtlas } from './passSigns'
import { Batch, random, type Random } from './geometry'
import type { SceneryLight } from '../scenery'

export type District = 'alps' | 'beach' | 'coast' | 'hills' | 'pass'
export const assetPath = './roads/scenery/'

// A 48 m tile switches ends 192 m from the vehicle. Merge its silhouette
// into the foothills before the closest edge reaches 168 m. Measure this along
// the road axis, so sideways camera motion leaves the view across the valley intact.
export const loopFade = `
  float loopFade(vec3 p) {
    float along = abs(dot((modelMatrix*vec4(p,1.)).xz,modelMatrix[0].xz));
    return smoothstep(126.,165.,along);
  }
`

function fadeDistant(material: T.Material, floor: number) {
  const program = material.onBeforeCompile
  const cacheKey = material.customProgramCacheKey()
  material.customProgramCacheKey = () => cacheKey + '-scenery-range'
  material.onBeforeCompile = (shader, renderer) => {
    program.call(material, shader, renderer)
    shader.uniforms.sceneryFloor = { value: floor }
    const varying = 'varying float vLandFade;\n'
    shader.vertexShader =
      varying +
      'uniform float sceneryFloor;\n' +
      loopFade +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vLandFade = loopFade(transformed);
        transformed.y -= vLandFade * max(0., transformed.y-sceneryFloor);
        #include <project_vertex>
        `,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif(vLandFade>.998) discard;',
      )
  }
}

function signAtlas(id: District) {
  if (typeof document === 'undefined') return new T.Texture()
  if (id === 'pass') return passAtlas()
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')!
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#ecf1e9'
  c.fillRect(0, 0, 1024, 512)
  const [name, route, local, distance] = {
    alps: ['Zermatt', '9', 'Mattertal', '3 km'],
    hills: ['Sedona', '89A', 'Oak Creek', '2 mi'],
    coast: ['Hout Bay', 'M6', 'Chapman’s Peak', '4 km'],
    beach: ['Waikīkī', '72', 'Diamond Head', '1 mi'],
  }[id]
  const bg = id === 'alps' ? '#18558d' : '#145c4f'
  c.fillStyle = bg
  c.fillRect(8, 8, 496, 240)
  c.fillRect(520, 8, 496, 240)
  c.fillStyle = 'white'
  c.font = 'bold 76px Arial, sans-serif'
  c.fillText(name, 205, 84, 350)
  c.font = 'bold 48px Arial, sans-serif'
  c.fillText(local, 257, 184, 432)
  c.font = 'bold 96px Arial, sans-serif'
  c.fillText('↑', 440, 83)
  c.font = 'bold 74px Arial, sans-serif'
  c.fillText('P', 587, 84)
  c.fillText('↗', 948, 84)
  c.font = 'bold 54px Arial, sans-serif'
  c.fillText(distance, 772, 90)
  c.font = 'bold 52px Arial, sans-serif'
  c.fillText('Scenic View', 768, 185)
  c.fillStyle = '#d32b1f'
  c.beginPath()
  c.arc(128, 384, 127, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = '#fffef8'
  c.beginPath()
  c.arc(128, 384, 102, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = '#22252b'
  c.font = 'bold 125px Arial, sans-serif'
  c.fillText(id === 'alps' || id === 'coast' ? '60' : '35', 128, 392)
  for (const x of [256, 768]) {
    c.fillStyle = '#ffbc28'
    c.fillRect(x, 256, 256, 256)
    c.strokeStyle = '#292724'
    c.lineWidth = 8
    c.strokeRect(x + 9, 265, 238, 238)
    c.fillStyle = '#212522'
    c.beginPath()
    for (const [u, v] of [
      [49, 25],
      [135, 25],
      [218, 128],
      [135, 231],
      [49, 231],
      [132, 128],
    ]) {
      c.lineTo(x + u, 256 + v)
    }
    c.fill()
  }
  c.fillStyle = bg
  c.fillRect(520, 264, 240, 240)
  c.fillStyle = '#f5f4da'
  c.font = 'bold 85px Arial, sans-serif'
  c.fillText(route, 640, 395, 214)
  const atlas = new T.CanvasTexture(canvas)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  return atlas
}

export function materials(id: District, night: boolean) {
  const jobs: Promise<void>[] = []
  const maps = new Map<string, T.Texture>()
  let disposed = false
  const clock = { value: 0 }
  const wind = { value: 0.17 }
  function map(key: string) {
    const existing = maps.get(key)
    if (existing) return existing
    const normal = key.endsWith('-n')
    const texture = new T.Texture()
    maps.set(key, texture)
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.colorSpace = normal ? T.NoColorSpace : T.SRGBColorSpace
    texture.anisotropy = 4
    if (typeof document !== 'undefined') {
      // Neutral fallback while images stream. Alpha cutouts stay hidden until decoded.
      const c = document.createElement('canvas')
      c.width = c.height = 1
      const g = c.getContext('2d')!
      g.fillStyle = normal ? '#8080ff' : key === 'leaves' ? 'transparent' : '#8a8478'
      g.fillRect(0, 0, 1, 1)
      texture.image = c
      texture.needsUpdate = true
      jobs.push(
        new T.ImageLoader().loadAsync(assetPath + key + '.webp').then(
          (image) => {
            if (!disposed) {
              texture.image = image
              texture.needsUpdate = true
            }
          },
          () => {},
        ),
      )
    }
    return texture
  }
  const painted = (key?: string, normalStrength = 0) => {
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    if (key) mat.map = map(key)
    if (normalStrength && key) {
      mat.normalMap = map(key + '-n')
      mat.normalScale.setScalar(normalStrength)
    }
    if (key === 'concrete') {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          vec3 cement=texture2D(map,vMapUv).rgb;
          float neutral=dot(cement,vec3(.23,.67,.1));
          diffuseColor.rgb *= 1.31*mix(cement,vec3(neutral),.67);
        `,
        )
      }
    }
    if (key === 'shale' || key === 'granite' || key === 'grass' || key === 'grit' || key === 'sand') {
      mat.customProgramCacheKey = () => key
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
          vec3 survey = texture2D(map,vMapUv).rgb;
          vec3 broad = texture2D(map,vec2(vMapUv.y,-vMapUv.x)*.5+.28).rgb;
          vec3 detail = texture2D(map,vMapUv*2.5+.53).rgb;
          vec3 graded = mix(survey,broad,.28) + .29*(detail-survey);
          #ifdef GRASSLAND
            float luminance = dot(graded,vec3(.23,.67,.1));
            graded = mix(graded, vec3(luminance), .36);
          #endif
          diffuseColor.rgb *= graded;
        `,
        )
        if (key === 'grass') shader.defines = { ...shader.defines, GRASSLAND: 1 }
      }
    }
    return mat
  }
  const leaves = painted('leaves')
  leaves.alphaTest = 0.4
  leaves.shadowSide = T.DoubleSide
  leaves.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = clock
    shader.uniforms.gust = wind
    shader.vertexShader =
      'uniform float breeze,gust;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float t = 1.0 - fract((1.0 - uv.y) * 2.0);
      float phase = 1.7 * breeze + position.z * .5 + position.x * .6544985;
      transformed.xz += vec2(1.,.44)*t*(.82+gust)*(.024*sin(phase)+.009*sin(2.2*phase + position.y));
    `,
      )
    // Thin leaves transmit a little skylight through the reverse face.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse += diffuseColor.rgb * .123;
    `,
    )
  }
  const detail = painted()
  if (id === 'coast') {
    // Untextured details reserve negative U for a motion phase, V for the
    // distance from a pinned edge or wing root. No additional pass or upload.
    detail.customProgramCacheKey = () => 'scenery-marine-motion'
    detail.onBeforeCompile = (shader) => {
      shader.uniforms.maritimeClock = clock
      shader.uniforms.maritimeGust = wind
      shader.vertexShader =
        'uniform float maritimeClock, maritimeGust;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float t=maritimeClock;
        if(uv.x< -32.) {
          float phase=uv.x+t*4.91+2.18*uv.y;
          transformed.yz+=uv.y*(.66+maritimeGust)*vec2(.098*sin(phase), .165*sin(phase*.76));
        } else if(uv.x<0.) {
          float orbit=.403*t+uv.x;
          float flap=sin(8.3*t+uv.x)*(.63+.34*cos(orbit*2.1));
          transformed.xz+=vec2(3.72*cos(orbit),2.26*sin(orbit));
          transformed.y+=.53*sin(orbit*1.74)+uv.y*.177*sin(orbit)+abs(uv.y)*.28*flap;
        }
      `,
        )
    }
  }
  const lamps = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  if (id === 'coast' && night) {
    lamps.customProgramCacheKey = () => 'scenery-beacon'
    lamps.onBeforeCompile = (shader) => {
      shader.uniforms.flashClock = clock
      shader.vertexShader =
        'uniform float flashClock;\n' +
        shader.vertexShader.replace(
          '#include <color_vertex>',
          `
        #include <color_vertex>
        #ifdef USE_COLOR
          if(position.y>8.9 && position.z< -35.) {
            float pulse=pow(max(0.,cos(flashClock*1.32)),18.);
            vColor.rgb*=.116+.88*pulse;
          }
        #endif
      `,
        )
    }
  }
  const signs = signAtlas(id)
  maps.set('signs', signs)
  const collection = {
    // Ground and rock faces have different normal strength so distant grass doesn't shimmer.
    turf:
      id === 'beach' ? painted('sand', 0.33) : id === 'hills' ? painted('grit') : painted('grass', 0.42),
    stone: painted(id === 'coast' ? 'shale' : 'granite', 0.76),
    bark: painted(id === 'beach' ? 'palm' : 'pine'),
    pavement: painted('concrete'),
    leaves,
    detail,
    rail: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.57,
      side: T.DoubleSide,
    }),
    signs: new T.MeshLambertMaterial({ map: signs, vertexColors: true, side: T.DoubleSide }),
    lamps,
  }
  for (const [name, material] of Object.entries(collection)) {
    material.name = 'scenery-' + name
    fadeDistant(material, id === 'coast' ? -3.38 : id === 'beach' ? -1.48 : -0.26)
  }

  return {
    id,
    night,
    collection,
    clock,
    wind,
    waves: id === 'beach' || id === 'coast' ? map('waves-n') : null,
    ready: Promise.all(jobs).then(() => {}),
    dispose() {
      disposed = true
      for (const texture of maps.values()) texture.dispose()
      for (const material of Object.values(collection)) material.dispose()
    },
  }
}
export type Palette = ReturnType<typeof materials>

export class Segment {
  readonly index: number
  readonly id: District
  readonly rnd: Random
  readonly group = new T.Group()
  readonly lights: SceneryLight[] = []
  readonly grids: { steps: number[]; heights: Float32Array }[] = []
  readonly buildings: [number, number][] = []
  readonly overlook: boolean
  readonly tidalRocks: [number, number, number, number][] = []
  waterFeature?: [number, number, number, number]
  readonly turf = new Batch()
  readonly stone = new Batch()
  readonly bark = new Batch()
  readonly pavement = new Batch()
  readonly leaves = new Batch()
  readonly rail = new Batch()
  readonly detail = new Batch()
  readonly lamps = new Batch()
  readonly signs = new Batch()
  readonly style: Palette

  constructor(style: Palette, index: number, seed: number) {
    this.style = style
    this.id = style.id
    this.index = index
    this.overlook = index === 4 && (this.id === 'coast' || this.id === 'hills')
    if (this.id === 'alps') {
      if (index === 0 || index === 5) this.buildings.push(index === 0 ? [14, -38] : [-11, -24])
      if (index === 2 || index === 6) this.buildings.push([-2, 29])
    }
    if (this.id === 'beach') {
      if (index !== 3 && index !== 7) this.buildings.push([-6, 24])
      if (index % 2 === 0) this.buildings.push([13, 29])
    }
    if (this.id === 'pass') {
      if (index === 1 || index === 5) this.buildings.push([-14, -25], [3, -31], [16, -22])
      if (index === 3 || index === 7) this.buildings.push([-5, -42], [9, -39])
    }
    this.rnd = random(seed + Math.imul(index + 1, 147653))
    this.group.name = 'landscape-' + style.id + '-' + index
  }

  global(x: number) {
    return x - 48 * this.index
  }

  occupied(x: number, z: number, margin = 0) {
    if (this.id === 'pass') {
      if (z > 0 && z < 10.45 + margin) return true
      if (z < 0) {
        if (this.index === 0 && Math.abs(x - 8) < 4.2 + margin && z > -25 - margin) return true
        if (this.index === 2 && Math.abs(x + 4) < 12.5 + margin && z > -15 - margin) return true
        if (this.index === 4 && Math.abs(x) < 16.5 + margin && z > -24 - margin) return true
      }
    }
    if (this.id === 'coast' && this.index === 2 && Math.abs(x) < 3.9 + margin && z < 0 && z > -24 - margin)
      return true
    if (this.overlook && Math.abs(x) < 4.2 + margin && Math.abs(z + 9.58) < 3.36 + margin) return true
    return this.buildings.some(
      ([cx, cz]) => Math.abs(x - cx) < 5.45 + margin && Math.abs(z - cz) < 5.95 + margin,
    )
  }

  finish() {
    const collection = this.style.collection
    for (const key of Object.keys(collection) as (keyof typeof collection)[]) {
      const mesh = this[key].build(collection[key], key !== 'lamps' && key !== 'turf', key !== 'lamps')
      if (mesh) this.group.add(mesh)
    }
    return { group: this.group, lights: this.lights }
  }
}
