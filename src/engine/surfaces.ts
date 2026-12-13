import { model3Trim } from './trim'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'meshoptimizer/decoder'
import { type Project, type Car, clamp } from '../studio/types'
import { Prints } from './print'
import { headlights } from './lights'
import { sceneInfo } from '../data/scenes'

export const uvProjection = `
  vec3 q = bodyPos/carLength;
  float u = q.x + .5;
  float az = abs(q.z);
  vec3 n = normalize(bodyNormal);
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
  if(skinStrength>0.){
    vec4 original=texture2D(oemPrint,fract(rawUV));
    diffuseColor.rgb=mix(diffuseColor.rgb,original.rgb,original.a*skinStrength);
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a);
`

export { projectPoint } from './projection'
const vertexData = `
 varying float region;
 varying vec3 bodyPos;
 varying vec3 bodyNormal;
 varying vec2 rawUV;
`
const rainMaterial = `
 uniform sampler2D cityPhoto;
 uniform float isNeon;
 uniform float wet;
 uniform float polish;
 uniform float windowGlass;
 uniform float lightPower;
 float rainHash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
 }
 // Small, scattered drops on the clear coat, each with a split highlight.
 vec2 droplets(vec2 pos) {
    vec2 tile=floor(pos);
    float pick=rainHash(tile);
    vec2 d=fract(pos)-vec2(.22+.56*rainHash(tile+32.3),.22+.56*rainHash(tile+73.1));
    float size=.055+.111*pow(rainHash(tile+3.5),1.3);
    d.y*=.84;
    float l=length(d)/size;
    float bright=smoothstep(.7,1.,1.-length(d/size-vec2(.2,.48))*.44);
    return step(.735,pick)*vec2(bright+smoothstep(.76,1.,l)*.35,1.)*(1.-smoothstep(.68,1.,l));
 }
`
const reflectionDetail = `
 vec3 V=normalize(cameraPosition-bodyPos);
 vec3 N=normalize(bodyNormal);
 if(windowGlass>.5){
    N=normalize(inverseTransformDirection(normal,viewMatrix));
 }
 vec3 R=reflect(-V,N);
 float fresnel=pow(1.0-max(0.,dot(V,N)),4.);
 if(isNeon>.5){
    float angle=atan(R.z,R.x)*.56+.257;
    vec2 ruv=vec2(abs(fract(angle)*2.-1.),clamp(R.y*.51+.48,.005,.997));
    vec3 street=texture2D(cityPhoto,ruv,windowGlass>.5?.05:1.05).rgb;
    float facing=max(0.,dot(N,V));
    float factor=(.009+.053*fresnel+.034*windowGlass)*polish*(1.-smoothstep(.68,.965,abs(R.y)));
    if(windowGlass>.5){
        float tilt=atan(R.z,R.x);
        vec2 high=vec2(fract(tilt*.80+.025),clamp(.58+R.y*.5,.025,.965));
        street=texture2D(cityPhoto,high).rgb;
        street=smoothstep(vec3(.14),vec3(.93),street);
    }
    outgoingLight+=lightPower*street*(street*5.+.62)*factor;
 }
 if(wet>.001){
    vec3 a=abs(N);
    vec2 surface=(a.y>a.x&&a.y>a.z)?bodyPos.xz:a.z>a.x?bodyPos.xy:bodyPos.zy;
    float scale=clamp(1.35-length(cameraPosition-bodyPos)*.068,.25,1.);
    vec2 rain= droplets(surface*41.) + droplets(surface*81.+8.1)*.55;
    outgoingLight*=1.-wet*rain.y*.21;
    outgoingLight+=wet*rain.x*(.52+fresnel*.92)*vec3(.78,.84,1.)*scale;
 }
`

// In a moving district a six-face linear HDR probe replaces the photo sample.
// A box projection keeps a nearby shop window in place across the side panels.
const drivenReflection = `
 vec3 cell=vec3(17.,10.,8.8);
 vec3 ray=R+vec3(.0001);
 vec3 hit=(sign(ray)*cell-bodyPos)/ray;
 float reach=max(.0,min(min(hit.x,hit.y),hit.z));
 vec3 rayLocal=bodyPos+R*reach-vec3(0.,1.06,0.);
 float specLod=mix(4.62,.35,polish)+windowGlass*.14;
 vec3 reflected=textureLod(roadProbe,normalize(rayLocal),specLod).rgb;
 float incidence=pow(1.-max(0.,dot(N,V)),5.);
 float f0=mix(.081,.20,windowGlass);
 float reflectivity=mix(f0,.57,incidence)*mix(.11,1.,polish);
 vec3 spill=textureLod(roadProbe,normalize(N+vec3(.0,.14,.0)),4.25).rgb;
 outgoingLight+=diffuseColor.rgb*(1.-windowGlass)*lightPower*
       min(vec3(.48),spill*.38+vec3(.078,.076,.095))*(.42+.58*abs(N.z));
 outgoingLight=outgoingLight*(1.-reflectivity*.64)
   +min(reflected,vec3(14.))*reflectivity*lightPower;
`

function installFinish(
  material: T.MeshPhysicalMaterial,
  prints: Prints,
  body: boolean,
  params: Record<string, T.IUniform>,
) {
  const live = !!params.roadProbe
  material.customProgramCacheKey = () =>
    (body ? 'projected-wrap-v1' : 'reflective-glass-v1') + (live ? '-pbr' : '')
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, params, { windowGlass: { value: +!body } })
    for (const [key, texture] of Object.entries(prints.textures))
      shader.uniforms[key + 'Print'] = { value: texture }
    shader.uniforms.oemPrint = { value: prints.skin }
    shader.vertexShader =
      'attribute float _region;\n' +
      vertexData +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    bodyPos=(modelMatrix*vec4(transformed,1.)).xyz;
    bodyNormal=normalize(mat3(modelMatrix)*normal);
    rawUV=uv;
    region=_region;
    #include <project_vertex>
   `,
      )
    shader.fragmentShader =
      vertexData +
      rainMaterial +
      (live ? 'uniform samplerCube roadProbe;\n' : '') +
      (body
        ? `
    uniform sampler2D leftPrint;
    uniform sampler2D rightPrint;
    uniform sampler2D hoodPrint;
    uniform sampler2D frontPrint;
    uniform sampler2D rearPrint;
    uniform sampler2D roofPrint;
    uniform sampler2D oemPrint;
    uniform float carLength;
    uniform float skinStrength;
    `
        : '') +
      shader.fragmentShader
    if (body) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', uvProjection)
    if (!body)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    if(isNeon>.5){
       vec3 baseN=normalize(bodyNormal);
       vec3 w=bodyPos;
       vec3 smoothN=abs(baseN.z)>.62
         ?vec3(.125*w.x,.39+(w.y-1.)*.84+.05*w.x,sign(w.z))
         :vec3(.39*w.x-.054,1.,w.z*.52);
       normal=normalize(mat3(viewMatrix)*normalize(smoothN));
    }
   `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      (live
        ? reflectionDetail.replace('if(isNeon>.5){', drivenReflection + '\nif(false){')
        : reflectionDetail) + '\n#include <opaque_fragment>',
    )
  }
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
  readonly meshes: T.Mesh[] = []
  readonly nodes: T.Mesh[] = []
  readonly paint = new T.MeshPhysicalMaterial({ clearcoat: 1, metalness: 0.12, roughness: 0.28, ior: 1.48 })
  readonly glass = new T.MeshPhysicalMaterial({
    color: 0x050711,
    transparent: true,
    opacity: 0.8,
    roughness: 0.147,
    metalness: 0.23,
    clearcoat: 0.25,
    clearcoatRoughness: 0.08,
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
  readonly beams?: T.Group
  readonly trims: T.MeshStandardMaterial[] = []
  readonly optics: T.MeshStandardMaterial[] = []
  readonly car: Car
  readonly points: T.Vector3[] = []
  constructor(group: T.Group, car: Car, prints: Prints, roadProbe?: T.CubeTexture) {
    this.group = group
    this.car = car
    normalizeCar(group, car)
    if (car.id === 'model3') group.add(model3Trim())
    group.updateMatrixWorld(true)
    this.params = {
      carLength: { value: car.length },
      wet: { value: 0 },
      isNeon: { value: 0 },
      polish: { value: 1 },
      cityPhoto: { value: null },
      lightPower: { value: 1 },
      skinStrength: { value: 0 },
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
      rim: car.id === 'model3' ? steel(0x424050, 0.855, 0.21) : steel(0x6c6b74, 0.86, 0.195),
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
      brake: steel(0x9757ea, 0.36, 0.32),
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
      if (car.id === 'model3' && original.name === 'standard__4__Disk') return steel(0x51525d, 0.68, 0.41)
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
      o.material = Array.isArray(o.material) ? o.material.map(replace) : replace(o.material)
      o.castShadow = true
      o.receiveShadow = true
      if (!Array.isArray(o.material) && o.geometry.hasAttribute('color')) o.material.vertexColors = true
      if (!o.geometry.hasAttribute('_region') && (o.material === this.paint || o.material === this.glass))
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
  setRoadProbe(prints: Prints, texture?: T.CubeTexture) {
    if (texture === this.params.roadProbe?.value) return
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
  update(p: Project, photo: T.Texture | null) {
    const paint = p.paint,
      scene = p.scene,
      s = sceneInfo(scene.scene, p)
    const matte = paint.finish === 'matte',
      satin = paint.finish === 'satin'
    const water = scene.weather === 'rain' ? scene.wetness : 0
    Object.assign(this.paint, {
      metalness: paint.metal,
      roughness: Math.max(0.04, (matte ? 0.82 : satin ? 0.48 : 0.25) - 0.06 * water - 0.06 * paint.coat),
      clearcoat: 0.001 + (matte ? 0.07 : satin ? 0.46 : 1) * paint.coat,
      clearcoatRoughness: matte ? 0.62 : satin ? 0.29 : 0.15 - 0.103 * paint.coat,
    })
    this.paint.color.set(paint.base)
    this.glass.envMapIntensity = this.params.roadProbe ? 0.28 : s.id === 'neon' ? 0.55 : 1
    this.params.wet.value = water
    this.params.isNeon.value = +(s.id === 'neon' && !this.params.roadProbe)
    this.params.lightPower.value = scene.intensity
    this.params.cityPhoto.value = photo
    this.params.polish.value = paint.coat * (matte ? 0.03 : satin ? 0.27 : 1)
    this.params.skinStrength.value = p.skin?.carId === p.carId ? p.skin.opacity : 0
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
    disposeObject(this.group)
  }
}
