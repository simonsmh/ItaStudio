import { compatibleWheels } from '../studio/wheelCalibration'
import { model3Trim, plateMaterial } from './trim'
import * as T from 'three'
import type { UVMode } from '../data/sourceUV'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'meshoptimizer/decoder'
import {
  type Project,
  type Car,
  type WheelSpec,
  clamp,
  skinChannel,
  nativeUVSide,
  skinOpacityOn,
} from '../studio/types'
import type { WheelRig } from './wheels'
import type { Quality } from '../studio/graphics'
import { Prints } from './print'
import { headlights } from './lights'
import { WaterSampler, filmNormal, filmUniforms, probeReflection, probeUniforms } from './coat'
import { setPaintEffect } from './paintEffect'
import { pigmentFunctions, pigmentLayer } from './paintShader'

export const uvProjection = `
  vec3 q = (panelInverse * vec4(bodyPos, 1.)).xyz/carLength;
  float u = q.x + .5;
  float az = abs(q.z);
  vec3 n = normalize(mat3(panelInverse) * bodyNormal);
  vec4 ink = vec4(0.);
  if(region>1.5 && region<2.5) { /* mirrors use solid paint */ }
  else if((region>.5&&region<1.5) || (region<.5 && u < .355 && q.y > .100 && n.y>.52 && az<.199)){
    ink=texture2D(hoodPrint,vec2(.5+q.z/.408, 1.0-u/.306));
    if(u>.306)ink.a=0.;
  }else if(u>=.355 && q.y>.218 && n.y>.53 && az<.165){
    ink=texture2D(roofPrint,vec2(.5+q.z/.33,1.-(u-.355)/.495));
    if(u>.85)ink.a=0.;
  }else if(region<.5 && u<.1 && az<.128){
    ink=texture2D(frontPrint,vec2(q.z/.426+.5,1.-q.y/.213));
  }else if((u>.917 && n.x>.64) || (u>.955 && az<.135)){
    ink=texture2D(rearPrint,vec2(.5-q.z/.426,1.-q.y/.213));
  }else if(q.y<.25 && q.y>0. && az>.11){
    float edgeU=u-smoothstep(.126,.2,.316-az)*.039*(1.-smoothstep(.03,.15,u));
    ink=q.z>0.?texture2D(leftPrint,vec2(edgeU,1.-q.y*4.)):texture2D(rightPrint,vec2(1.-edgeU,1.-q.y*4.));
    if(u<.1)ink.a*=smoothstep(.128,.14,az);
    if(q.y>.194&&region<2.5)ink.a*=1.-smoothstep(.194,.213,q.y);
  }
  float strength=q.z>=0. ? skinStrength.x : skinStrength.y;
  vec2 paintUV=skinNative!=0. && (q.z>=0.)==(skinNative>0.) ? rawUV.zw : rawUV.xy;
  if(strength>0. && any(notEqual(paintUV,vec2(0.)))){
    bool other=skinSide!=0. && (skinSide>0.)!=(q.z>=0.);
    vec4 original = other ? texture2D(oemOther,fract(paintUV)) : texture2D(oemPrint,fract(paintUV));
    diffuseColor.rgb=mix(diffuseColor.rgb,original.rgb,original.a*strength);
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a);
`

export { projectPoint } from './projection'

// Batch the small hardware built by model3Trim(). Each wheel and the rear
// plate keeps its own transform. User imports and source GLBs stay untouched.
function groupedTrim() {
  const trim = model3Trim()
  for (const assembly of trim.children) {
    const byMaterial = new Map<T.Material, T.Mesh[]>()
    for (const mesh of assembly.children) {
      if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material) || mesh.children.length) continue
      const pieces = byMaterial.get(mesh.material) ?? []
      pieces.push(mesh)
      byMaterial.set(mesh.material, pieces)
    }
    for (const [material, pieces] of byMaterial) {
      if (pieces.length < 2) continue
      const parts = pieces.map((piece) => {
        piece.updateMatrix()
        return piece.geometry.clone().applyMatrix4(piece.matrix)
      })
      const geometry = mergeGeometries(parts)
      for (const part of parts) part.dispose()
      if (!geometry) continue
      assembly.remove(...pieces)
      assembly.add(new T.Mesh(geometry, material))
    }
  }
  return trim
}

function finishVertex(body: boolean) {
  return `
    varying vec3 bodyPos;
    varying vec3 bodyNormal;
    ${body ? 'varying float region; varying vec4 rawUV;' : ''}
  `
}

function installFinish(
  material: T.MeshPhysicalMaterial,
  prints: Prints,
  body: boolean,
  params: Record<string, T.IUniform>,
) {
  const live = !!params.roadProbe
  material.customProgramCacheKey = () =>
    (body ? 'projected-wrap-v3' : 'reflective-glass-v2') + (live ? '-probe' : '')
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, params)
    if (body) {
      for (const [key, texture] of Object.entries(prints.textures))
        shader.uniforms[key + 'Print'] = { value: texture }
      // A previously uploaded texture retains a nonzero version after dispose.
      // Bind the renderer's empty sampler while no image is assigned.
      shader.uniforms.oemPrint = {
        get value() {
          return prints.skin.image ? prints.skin : null
        },
      }
      shader.uniforms.oemOther = {
        get value() {
          return prints.oppositeSkin.image ? prints.oppositeSkin : null
        },
      }
    }
    const varying = finishVertex(body)
    shader.vertexShader =
      (body ? 'attribute float _region; attribute vec2 _nativeuv;\n' : '') +
      varying +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
          bodyPos = (modelMatrix * vec4(transformed, 1.)).xyz;
          bodyNormal = normalize((vec4(transformedNormal, 0.) * viewMatrix).xyz);
          ${body ? 'rawUV = vec4(uv,_nativeuv); region = _region;' : ''}
          #include <project_vertex>
        `,
      )
    shader.fragmentShader =
      varying +
      'uniform mat4 panelInverse;\n' +
      (body
        ? `
          const float pane = 0.;
          uniform sampler2D leftPrint, rightPrint, hoodPrint, frontPrint, rearPrint, roofPrint;
          uniform sampler2D oemPrint, oemOther;
          uniform float carLength, skinSide, skinNative;
          uniform vec2 skinStrength;
        `
        : '#define WINDOW_GLASS\nconst float pane = 1.;\n') +
      filmUniforms +
      (live ? probeUniforms : '') +
      (body ? pigmentFunctions : '') +
      shader.fragmentShader
        .replace('#include <map_fragment>', body ? pigmentLayer + uvProjection : '')
        .replace('#include <clearcoat_normal_fragment_maps>', filmNormal)
    if (live) {
      // A PMREM from a previous block would freeze its shop lights onto the
      // car. Keep the direct lights and diffuse hemisphere but evaluate IBL
      // only once, from the live parallax-corrected cube below.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_fragment_maps>', '')
        .replace(
          '#include <lights_fragment_end>',
          `
          RE_IndirectDiffuse(irradiance, geometryPosition, geometryNormal, geometryViewDir,
                              geometryClearcoatNormal, material, reflectedLight);
        `,
        )
        .replace('#include <opaque_fragment>', probeReflection + '\n#include <opaque_fragment>')
    }
  }
}

function probeBias(texture?: T.CubeTexture) {
  const face = texture?.image?.[0] as { width?: number } | undefined
  const side = face?.width ?? 256
  return Math.log2(Math.max(32, side) / 256)
}

export function loader(localOnly = false) {
  const manager = new T.LoadingManager()
  if (localOnly)
    manager.setURLModifier((url) => {
      if (!url.startsWith('blob:') && !url.startsWith('data:'))
        throw Error('请导入已内嵌全部纹理的 GLB 文件')
      return url
    })
  return new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
}
export function disposeObject(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Sprite) {
      o.material.map?.dispose()
      o.material.dispose()
      return
    }
    if (!(o instanceof T.Mesh)) return
    o.geometry.dispose()
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose()
      m.dispose()
    }
  })
}
export function modelKey(m: T.Material) {
  return m.name || '未命名材质'
}
export function normalizeCar(o: T.Group, car: Car) {
  if (!car.source) return
  const wrapper = new T.Group()
  wrapper.add(...o.children.slice())
  o.add(wrapper)
  wrapper.rotation.y = T.MathUtils.degToRad(car.rotation ?? 0)
  let box = new T.Box3().setFromObject(wrapper, true)
  wrapper.scale.multiplyScalar(car.length / box.getSize(new T.Vector3()).x)
  box = new T.Box3().setFromObject(wrapper, true)
  const c = box.getCenter(new T.Vector3())
  wrapper.position.set(-c.x, -box.min.y, -c.z)
  o.updateMatrixWorld()
}
export class Vehicle {
  readonly group: T.Group
  readonly panelInverse = new T.Matrix4()
  wheelRig?: WheelRig
  wheelRevision = 0
  wheelFinishRevision = 0
  private wheelPreparation?: Promise<void>
  private disposed = false
  readonly meshes: T.Mesh[] = []
  readonly materialSlots = new WeakMap<T.Mesh, number>()
  readonly importedMaterials = new WeakMap<T.Mesh, string>()
  readonly nodes: T.Mesh[] = []
  readonly paint = new T.MeshPhysicalMaterial({ clearcoat: 1, metalness: 0.12, roughness: 0.28, ior: 1.48 })
  readonly glass = new T.MeshPhysicalMaterial({
    color: 0x050711,
    transparent: true,
    opacity: 0.8,
    roughness: 0.147,
    metalness: 0.23,
    ior: 1.51,
    depthWrite: false,
    side: T.FrontSide,
  })
  readonly led = new T.MeshStandardMaterial({
    color: 0xceeeff,
    roughness: 0.26,
    emissive: 0x91ccff,
    side: T.DoubleSide,
  })
  readonly tail = new T.MeshStandardMaterial({ color: 0x900919, roughness: 0.28, emissive: 0xe20414 })
  readonly params: Record<string, T.IUniform>
  readonly pigment = new Float32Array(10)
  private readonly water = new WaterSampler()
  private weatherTime = 0
  private movingFaces = 0
  readonly beams?: T.Group
  readonly trims: T.MeshStandardMaterial[] = []
  readonly optics: T.MeshStandardMaterial[] = []
  readonly car: Car
  uvMode: UVMode = 'native'
  get studioUV() {
    return this.uvMode === 'studio' || this.uvMode === 'combined'
  }
  get sourceUV() {
    return this.uvMode === 'source' || this.uvMode === 'combined'
  }
  // Called once on a fresh GLB, before indexing or uploading its vertices.
  async prepareUV(mode: UVMode) {
    if (mode === 'source' || mode === 'combined') {
      const { applySourceUV } = await import('./sourceUV')
      applySourceUV(this)
    }
    if (mode === 'studio' || mode === 'combined') {
      const { applyBodyUV } = await import('./bodyUV')
      applyBodyUV(this)
    }
    this.uvMode = mode
  }
  readonly points: T.Vector3[] = []
  constructor(group: T.Group, car: Car, prints: Prints, roadProbe?: T.CubeTexture) {
    this.group = group
    this.car = car
    normalizeCar(group, car)
    if (car.id === 'model3') group.add(groupedTrim())
    group.updateMatrixWorld(true)
    this.setPaintQuality('adaptive')
    this.params = {
      carLength: { value: car.length },
      panelInverse: { value: this.panelInverse },
      wet: { value: 0 },
      panelWater: this.water,
      runoff: { value: new T.Vector4() },
      probeDrift: { value: new Float32Array(6 * 4) },
      probeMoving: { value: 0 },
      probeBias: { value: probeBias(roadProbe) },
      pigment: { value: this.pigment.subarray(0, 4) },
      pigmentMid: { value: this.pigment.subarray(4, 7) },
      pigmentEdge: { value: this.pigment.subarray(7) },
      polish: { value: 1 },
      lightPower: { value: 1 },
      skinStrength: { value: new T.Vector2() },
      skinNative: { value: 0 },
      skinSide: { value: 0 },
      ...(roadProbe ? { roadProbe: { value: roadProbe } } : {}),
    }
    installFinish(this.paint, prints, true, this.params)
    installFinish(this.glass, prints, false, { ...this.params, polish: { value: 1 } })
    const steel = (color: number, metalness: number, roughness: number) =>
      new T.MeshStandardMaterial({ color, metalness, roughness })
    const common: Record<string, T.MeshStandardMaterial> = {
      paint: this.paint,
      glass: this.glass,
      light: this.led,
      rear: this.tail,
      trim: steel(0x17171c, 0.62, 0.23),
      rim:
        car.derivedFrom || car.id === 'model3'
          ? steel(0x424050, 0.855, 0.21)
          : steel(0x6c6b74, 0.86, 0.195),
      chrome: steel(0xc1c5cd, 0.98, 0.12),
      lens: new T.MeshPhysicalMaterial({
        color: 0x455269,
        roughness: 0.06,
        metalness: 0.13,
        transparent: true,
        opacity: 0.13,
        clearcoat: 0.75,
        clearcoatRoughness: 0.03,
        depthWrite: false,
      }),
      red: new T.MeshPhysicalMaterial({
        color: 0xa10013,
        transparent: true,
        opacity: 0.66,
        roughness: 0.14,
        clearcoat: 0.9,
        depthWrite: false,
      }),
      brake: steel(
        car.id.endsWith('-performance') ? 0xd0171f : car.derivedFrom ? 0x55565f : 0x9757ea,
        0.36,
        0.32,
      ),
      dark: steel(0x141418, 0.24, 0.47),
    }
    const replace = (original: T.MeshStandardMaterial) => {
      let role = original.name.split('__')[0]
      if (car.source) {
        role = car.body?.includes(modelKey(original))
          ? 'paint'
          : /windshield|window|glass|玻璃/i.test(original.name)
            ? 'glass'
            : 'standard'
      }
      if (car.derivedFrom && role === 'plate') return plateMaterial()
      if ((car.id === 'model3' || car.derivedFrom === 'model3') && original.name === 'standard__4__Disk')
        return steel(0x51525d, 0.68, 0.41)
      if (car.id === 'model3' && original.name === 'chrome__31__Phare_alu') {
        const lightTrim = steel(0xc3d4ec, 0.78, 0.12)
        lightTrim.side = T.DoubleSide
        this.trims.push(lightTrim)
        return lightTrim
      }
      if (!car.source && original.name.startsWith('itastudio-')) this.optics.push(original)
      if (common[role]) return common[role]
      if (role === 'rubber') {
        original.metalness = 0.02
        original.roughness = 0.455
        original.color.set(original.map ? 0xffffff : 0x2a2a31)
        original.emissive.set(0x19191c)
        original.emissiveIntensity = 0.8
      } else if (!original.map) {
        original.roughness = clamp(original.roughness, 0.18, 0.89)
        if (!car.source && original.name.includes('Interieur')) original.color.multiplyScalar(0.28)
      }
      return original
    }
    group.traverse((o) => {
      if (o instanceof T.Light || o instanceof T.Camera) o.visible = false
      if (!(o instanceof T.Mesh)) return
      if (car.source && !Array.isArray(o.material)) this.importedMaterials.set(o, modelKey(o.material))
      if (!car.source && !Array.isArray(o.material)) {
        const slot = Number(o.material.name.split('__')[1])
        if (Number.isInteger(slot)) this.materialSlots.set(o, slot)
      }
      o.material = Array.isArray(o.material) ? o.material.map(replace) : replace(o.material)
      // Transparent lenses must not become opaque occluders in the depth pass.
      o.castShadow = o.material !== common.lens && o.material !== common.red
      o.receiveShadow = true
      if (!Array.isArray(o.material) && o.geometry.hasAttribute('color')) o.material.vertexColors = true
      if (!o.geometry.hasAttribute('_region') && o.material === this.paint)
        o.geometry.setAttribute(
          '_region',
          new T.BufferAttribute(new Uint8Array(o.geometry.getAttribute('position').count), 1),
        )
      this.meshes.push(o)
      if (o.material === this.paint) this.nodes.push(o)
      const pos = o.geometry.getAttribute('position')
      const step = Math.max(1, Math.ceil(pos.count / 500))
      for (let i = 0; i < pos.count; i += step)
        this.points.push(new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld))
      if (o.material === this.glass || o.material === common.lens || o.material === common.red)
        o.renderOrder = 2
    })
    if (car.id === 'model3') this.beams = headlights(group)
    if (!this.nodes.length) throw Error('该模型找不到可绘制的车身材质')
  }
  refreshProbeBias() {
    this.params.probeBias.value = probeBias(this.params.roadProbe?.value)
  }
  setPaintQuality(quality: Quality) {
    this.pigment[3] = quality === 'low' ? 0 : quality === 'adaptive' ? 1 : 2
  }
  setRoadProbe(prints: Prints, texture?: T.CubeTexture) {
    if (texture === this.params.roadProbe?.value) return
    this.params.probeBias.value = probeBias(texture)
    this.params.probeDrift.value.fill(0)
    this.params.probeMoving.value = this.movingFaces = 0
    if (texture && this.params.roadProbe) {
      this.params.roadProbe.value = texture
      return
    }
    if (texture) this.params.roadProbe = { value: texture }
    else delete this.params.roadProbe
    installFinish(this.paint, prints, true, this.params)
    installFinish(this.glass, prints, false, { ...this.params, polish: { value: 1 } })
    this.paint.needsUpdate = true
    this.glass.needsUpdate = true
  }
  // Metres/second with +speed travelling towards the front (-X). Accumulate
  // the advected distance separately so speed changes do not move old drops.
  setWeatherFrame(seconds: number, speed: number) {
    const elapsed = seconds - this.weatherTime
    this.weatherTime = seconds
    if (!this.water.enabled) return
    const rate = clamp(speed / 31, -1, 1)
    const frame = this.params.runoff.value as T.Vector4
    frame.x = (seconds * 0.057) % 1
    frame.y = (frame.y + rate * Math.min(0.35, Math.max(0, elapsed)) * 0.248) % 1
    frame.z = Math.min(1, Math.abs(rate) * 1.4)
    frame.w = (seconds * 0.009) % 1
  }

  // Per-face capture poses in Three's CubeCamera order (+X,-X,+Y,-Y,+Z,-Z).
  // Store sin and cos-1 so a fresh face is four zeros and the fragment shader
  // never needs to evaluate trigonometric functions per pixel.
  setProbeDrift(face: number, distance: number, lateral: number, heading: number, capturedHeading: number) {
    const offsets = this.params.probeDrift.value as Float32Array
    const i = face * 4
    const angle = heading - capturedHeading
    if (distance || lateral || angle) {
      const s = Math.sin(capturedHeading)
      const c = Math.cos(capturedHeading)
      const attenuation = Math.min(1, 3.6 / (Math.abs(distance) + Math.abs(lateral) + 0.0001))
      offsets[i] = (-distance * c - lateral * s) * attenuation
      offsets[i + 1] = (lateral * c - distance * s) * attenuation
      offsets[i + 2] = Math.sin(angle)
      offsets[i + 3] = Math.cos(angle) - 1
      this.movingFaces |= 1 << face
    } else {
      offsets.fill(0, i, i + 4)
      this.movingFaces &= ~(1 << face)
    }
    this.params.probeMoving.value = this.movingFaces
  }

  // Untouched parked cars use the original merged GLB without downloading
  // axle metadata. A single pending preparation serves rapid paint previews.
  async prepareWheels(spec?: WheelSpec) {
    spec = compatibleWheels(this.car, spec)
    if (this.disposed || this.wheelRig || !spec) return
    if (spec.style === 'stock' && !spec.color && spec.finish === 'satin') return
    this.wheelPreparation ??= import('./wheels')
      .then(async ({ rigWheels }) => {
        if (this.disposed) return
        const rig = await rigWheels(this, true)
        if (this.disposed) rig.dispose()
      })
      .finally(() => {
        this.wheelPreparation = undefined
      })
    await this.wheelPreparation
  }

  update(p: Project, _unused?: null) {
    this.wheelRig?.apply(p.wheels)
    const paint = p.paint,
      scene = p.scene
    const matte = paint.finish === 'matte',
      satin = paint.finish === 'satin'
    const water = scene.weather === 'rain' ? clamp(scene.wetness) : 0
    Object.assign(this.paint, {
      metalness: paint.metal,
      roughness: Math.max(0.04, (matte ? 0.82 : satin ? 0.48 : 0.25) - 0.06 * water - 0.06 * paint.coat),
      clearcoat: 0.001 + (matte ? 0.07 : satin ? 0.46 : 1) * paint.coat,
      clearcoatRoughness: matte ? 0.62 : satin ? 0.29 : 0.15 - 0.103 * paint.coat,
    })
    this.paint.color.set(paint.base)
    this.water.enabled = water > 0.001
    this.params.wet.value = water
    this.params.lightPower.value = scene.intensity
    this.params.polish.value = paint.coat * (matte ? 0.03 : satin ? 0.27 : 1)
    setPaintEffect(this.pigment, paint.paintEffect, this.paint.color, paint.metal, this.params.polish.value)
    const skin = p.skin?.carId === p.carId ? p.skin : undefined
    this.params.skinSide.value = skinChannel(skin)
    this.params.skinNative.value = nativeUVSide(skin)
    this.params.skinStrength.value.set(skinOpacityOn(skin, 'left'), skinOpacityOn(skin, 'right'))
    if (this.beams) this.beams.visible = scene.lights
    this.led.emissiveIntensity = scene.lights ? 7 : 0.01
    for (const trim of this.trims) {
      trim.emissive.set(0x90caff)
      trim.emissiveIntensity = scene.lights ? 0.19 : 0
    }
    for (const lens of this.optics) {
      lens.emissiveIntensity = scene.lights ? (lens.name.endsWith('optic') ? 0.065 : 1.06) : 0
    }
    this.led.toneMapped = !scene.lights
    this.led.color.set(scene.lights ? 0xc5eaff : 0x5d6779)
    this.tail.emissiveIntensity = scene.lights ? 1.7 : 0.08
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.wheelRig?.dispose()
    this.water.dispose()
    disposeObject(this.group)
  }
}
