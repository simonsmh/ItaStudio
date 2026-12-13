import * as T from 'three'
import { ease, turn } from './geometry'
import { assetPath, type Palette } from './materials'

// Rows contain progressively more distant elevation surveys, in centimetres.
// No background image is used. Summits can occlude each other as the camera moves.
const columns = 1024
const rows = 62
const sectors = 16
const arc = columns / sectors

// 124 KiB immutable survey. Reuse it when the user switches sky or time of day.
let caldera: Int16Array | undefined

// A continuous volcanic caldera with fluted gullies behind two lower forested
// ranges. Same centimetre grid, culling sectors and CPU path as the surveys.
function volcanicRange() {
  if (caldera) return caldera
  const { sin, cos } = Math
  const heights = new Int16Array(columns * rows)
  for (let j = 0; j < rows; j++) {
    const r = 206 + 524 * (j / (rows - 1)) ** 1.23
    for (let i = 0; i < columns; i++) {
      const a = (turn * i) / columns
      const x = -r * cos(a) + 553,
        z = r * sin(a) + 233
      const phi = Math.atan2(z, x)
      const distance = Math.hypot(x, z)
      const fluting =
        sin(16 * phi + 0.016 * distance) * 3.1 +
        sin(37 * phi) * 1.9 +
        sin(79 * phi - 0.014 * distance) * 1.1
      const cone =
        159 * Math.max(0, 1 - Math.max(0, distance - 19) / 318) ** 1.53 +
        fluting * ease(9, 46, distance) -
        ease(21, 11, distance) * 6
      const deep = 24 + 12 * sin(5 * a - 0.015 * r) + 8 * sin(11 * a + 0.024 * r)
      const furrows =
        7 * sin(23 * a + 0.053 * r) +
        3.7 * sin(43 * a - 0.044 * r) +
        2 * sin(92 * a + 0.061 * r) +
        1.7 * sin(163 * a - 0.31 * r) +
        sin(266 * a + 0.29 * r)
      const saddle = 1 - 0.67 * ease(0.7, 0.23, Math.abs(Math.atan2(sin(a + 0.393), cos(a + 0.393))))
      const ridge =
        Math.exp(-(((r - 288 + 31 * sin(a * 6)) / 42) ** 2)) * 0.74 +
        Math.exp(-(((r - 428 + 44 * cos(a * 9)) / 72) ** 2)) * 1.52
      const forests = (deep + 10) * saddle * ridge + furrows * (0.5 + ridge * 0.41)
      const h = Math.max(forests, cone + 0.33 * furrows) * ease(206, 231, r) - ease(234, 206, r) * 27
      heights[j * columns + i] = Math.round(h * 100)
    }
  }
  caldera = heights
  return heights
}

export function relief(style: Palette, signal: AbortSignal) {
  const group = new T.Group()
  group.name = 'distant-landforms'
  const { id, night } = style
  const dawn = id === 'hills' || id === 'beach'
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide, fog: false })
  const data = {
    pass: [0x344737, 0x535b5e, 0x8b8881],
    alps: [0x52634a, 0x716f6d, 0xa79e8b],
    hills: [0x8e754e, 0xb26e49, 0xdb9f72],
    beach: [0x4a6448, 0x6f7158, 0x989072],
    coast: [0x676d43, 0x786654, 0xa39674],
  }[id]
  const haze = { value: new T.Color(night ? 0x394762 : dawn ? 0xf1bfa3 : 0xacc7df) }
  const light = { value: night ? -1 : dawn ? 1 : 0 }
  material.name = 'far-' + id
  material.customProgramCacheKey = () => material.name
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRidgeMap = { value: style.collection.stone.map }
    shader.uniforms.uCracks = { value: style.collection.stone.normalMap }
    shader.uniforms.uTree = { value: new T.Color(data[0]) }
    shader.uniforms.uStone = { value: new T.Color(data[1]) }
    shader.uniforms.uRock = { value: new T.Color(data[2]) }
    shader.uniforms.uHaze = haze
    shader.uniforms.uPhase = light
    shader.vertexShader =
      'attribute float ridge;\nvarying float vRidge;\nvarying vec3 vRange;\nvarying vec3 vForm;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vRange = position;
        vForm = normal;
        vRidge = ridge;
      `,
      )
    shader.fragmentShader =
      `
      varying float vRidge;
      varying vec3 vRange;
      varying vec3 vForm;
      uniform sampler2D uRidgeMap, uCracks;
      uniform vec3 uTree, uStone, uRock, uHaze;
      uniform float uPhase;
      ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 p = vRange * vec3(.079,.104,.081);
        vec3 n = abs(vForm);
        n *= n;
        n /= max(.0001,n.x+n.y+n.z);
        float g = dot(n,vec3(
          texture2D(uRidgeMap,p.zy).g,
          texture2D(uRidgeMap,p.xz).g,
          texture2D(uRidgeMap,p.xy).g
        ));
        float micro = texture2D(uRidgeMap,p.xy*3.7+p.z*vec2(-.18,.31)).r;
        vec2 xy = texture2D(uCracks,p.xy).xy - .5;
        vec2 xz = texture2D(uCracks,p.xz).xy - .5;
        vec2 zy = texture2D(uCracks,p.zy).xy - .5;
        vec3 cracks = n.x*vec3(0.,zy.y,zy.x)+n.y*vec3(xz.x,0.,xz.y)+n.z*vec3(xy,0.);
        float noise = clamp((g-.133)*3.4+(micro-.21)*1.7+dot(cracks,vec3(.84)), -.64, .78);
        float slope = vForm.y + noise*.34;
        vec3 rock = mix(uStone,uRock,.23+vRidge*.19+g*.53);
        vec3 base = mix(rock,uTree, smoothstep(.57,.91,slope-.006*vRange.y));
        #ifdef VOLCANIC
          float snow = smoothstep(102.,130.,vRange.y+noise*15.+vRidge*11.);
          base = mix(base,vec3(.97,.98,1.07),snow * smoothstep(.16,.79,slope));
        #endif
        #ifdef SNOW_CAPS
          float ice = smoothstep(38.,64.,vRange.y+12.*noise + 6.*vRidge) * smoothstep(.44,.92,slope);
          base = mix(base, vec3(.93,.97,1.1), ice);
        #endif
        diffuseColor.rgb *= base * (.89+.77*noise) * (1.+vRidge*.64);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        normal = normalize(normal + mat3(viewMatrix) * cracks * 2.5);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float distM = length(vViewPosition);
        float sunrise = max(0.,uPhase);
        float haze = .04 + .6*(1.-exp(-pow(max(.0,distM*.00151),1.66))) + .12*sunrise;
        vec3 tint = mix(vec3(.72,.82,.92),vec3(.93,.91,.94),sunrise);
        if(uPhase<-.5) outgoingLight*=.47;
        outgoingLight = mix(outgoingLight,uHaze*tint,haze);
        #include <opaque_fragment>
      `,
        )
    if (id === 'pass') shader.defines = { ...shader.defines, VOLCANIC: 1 }
    if (id === 'alps') shader.defines = { ...shader.defines, SNOW_CAPS: 1 }
  }

  const load = async () => {
    let heights: Int16Array
    if (id === 'pass') heights = volcanicRange()
    else {
      if (typeof window === 'undefined') return
      const response = await fetch(assetPath + id + '.bin', { signal })
      if (!response.ok) return
      heights = new Int16Array(await response.arrayBuffer())
    }
    if (signal.aborted || heights.length !== rows * columns) return
    const ridges = new Float32Array(heights.length)
    const coords = new Float32Array(heights.length * 3)
    const faces = new Uint16Array((rows - 1) * columns * 6)
    const sectorFaces = arc * (rows - 1) * 6
    for (let j = 0; j < rows; j++) {
      const radius = 206 + 524 * (j / (rows - 1)) ** 1.23
      for (let i = 0; i < columns; i++) {
        const a = (turn * i) / columns
        const index = columns * j + i
        coords[3 * index] = -radius * Math.cos(a)
        coords[3 * index + 1] = heights[index] / 100
        coords[3 * index + 2] = radius * Math.sin(a)
        if (j === 0) continue
        if (j > 1 && j < rows - 2) {
          const left = j * columns + ((i + columns - 5) % columns)
          const right = j * columns + ((i + 5) % columns)
          const across = heights[left] + heights[right]
          const along = heights[index - 2 * columns] + heights[index + 2 * columns]
          ridges[index] = Math.tanh((4 * heights[index] - across - along) * 0.00134)
        }
        const next = j * columns + ((i + 1) % columns)
        let k = Math.floor(i / arc) * sectorFaces + ((j - 1) * arc + (i % arc)) * 6
        faces[k++] = index - columns
        faces[k++] = index
        faces[k++] = next
        faces[k++] = index - columns
        faces[k++] = next
        faces[k++] = next - columns
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(coords, 3))
    geometry.setAttribute('ridge', new T.BufferAttribute(ridges, 1))
    geometry.setIndex(new T.BufferAttribute(faces, 1))
    geometry.computeVertexNormals()
    // Independent bounds allow culling the mountains behind the camera.
    // The index data and normals remain shared, including at sector boundaries.
    const point = new T.Vector3()
    for (let i = 0; i < sectors; i++) {
      const sector = new T.BufferGeometry()
      for (const [name, value] of Object.entries(geometry.attributes)) sector.setAttribute(name, value)
      sector.setIndex(geometry.index)
      sector.setDrawRange(i * sectorFaces, sectorFaces)
      const bounds = new T.Box3()
      for (let j = 0; j < rows; j++) {
        for (let a = 0; a <= arc; a++) {
          const k = j * columns + ((i * arc + a) % columns)
          bounds.expandByPoint(point.fromArray(coords, k * 3))
        }
      }
      sector.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
      group.add(new T.Mesh(sector, material))
    }
  }
  return { group, material, haze, light, ready: load().catch(() => {}) }
}
