import * as T from 'three'
import { centre, circuit, type Dynamics, naturalRoads } from './simulation'
import { type RoadOptions } from '../../studio/drive'
import type { Car } from '../../studio/types'
import axles from '../../data/axles.json'

const vertex = `
 uniform float travel;
 uniform float amplitude;
 varying vec2 lane;
 varying vec3 at;
 const float omega = 6.283185307/384.;
 float centre(float d) {
   return amplitude*(sin(omega*d)+.205*sin(2.*omega*d+.73));
 }
`
const definitions = `
 uniform sampler2D field;
 uniform sampler2D puddle;
 uniform mat4 lookingGlass;
 uniform vec4 frontTyre;
 uniform vec4 rearTyre;
 uniform float lengthM, widthM;
 uniform float lamp, rain, water, braking, urban, inside, clock, reflective, night;
 varying vec2 lane;
 varying vec3 at;
 float fillBand(float value,float a,float b) {
    float aa = min(.24,max(.001,fwidth(value)*.65));
    return smoothstep(a-aa,a+aa,value)-smoothstep(b-aa,b+aa,value);
 }
 float capsule(vec2 pt, vec2 extent) {
   vec2 d = max(abs(pt)-extent,0.);
   return length(d);
 }
 float occlusion(vec4 wheel) {
    vec2 p=vec2(at.x,abs(at.z))-wheel.xz;
    float d=length(p*vec2(.86,1.));
    return 1.-smoothstep(.08*wheel.w,.99*wheel.w,d);
 }
`
const markings = `
   vec2 p=lane;
   float edge=abs(p.y);
   vec2 s=vec2(p.x,p.y+50.);
   vec3 grains=texture2D(field,s/vec2(5.,8.)).rgb;
   float pits=texture2D(field,s/vec2(75.,201.)).r*.6
         + texture2D(field,s/vec2(287.,59.)).b*.4;
   float breakup=smoothstep(.27,.52,pits+.2*(grains.r-.5));
   float amber=fillBand(abs(edge-.115),-.44,.058);
   float stripe=fillBand(edge,6.021,6.148);
   float dashes = fillBand(edge,3.103,3.232)*fillBand(mod(p.x,8.),1.,4.8);
   float white=max(stripe,dashes);
   float xwalk=0.;
   if(urban>.5){
     float localX=mod(p.x+36.,96.);
     xwalk=fillBand(localX,0.,3.6)*fillBand(mod(p.y+.21,.75),.06,.47)*fillBand(edge,0.,5.97);
     xwalk+=fillBand(localX,5.14,5.48)*fillBand(p.y,-6.,-.24);
     xwalk+=fillBand(localX,94.1,94.46)*fillBand(p.y,.24,6.);
     white=max(white,xwalk);
     amber*=1.-fillBand(localX,0.,4.);
   }
   float reflectors=fillBand(abs(edge-.334),-.1,.063)*fillBand(mod(p.x+1.,8.),.8,1.);
   float lit=clamp(max(white,amber)+reflectors,0.,1.);
   float rubber=smoothstep(.17,.46,abs(mod(p.y+.12,1.588)-.794));
   float grain=texture2D(roughnessMap,vRoughnessMapUv).r;
   float wipe=1.-.065*rubber;
   vec3 asphalt=diffuseColor.rgb*(.41+.085*grains.b+.18*pits)*wipe;
   float erosion=mix(.72,1.,smoothstep(.08,.51,grains.b))*mix(.87,1.,grain);
   vec3 line=mix(vec3(.53,.53,.51),vec3(.94,.52,.07),clamp(amber+reflectors,0.,1.));
   diffuseColor.rgb=mix(asphalt,line,lit*erosion*(.69+.21*grain));
   if(inside>.5){
      vec2 joint=abs(fract(p*.2+.5)-.5);
      float seam=1.-smoothstep(.0003,.002,min(joint.x,joint.y));
      diffuseColor.rgb=vec3(.27,.262,.30)*(1.-.33*seam)*(.87+grain*.17);
      diffuseColor.rgb*=1.-.34*fillBand(length(at.xz),3.69,3.704);
   }
   float pool=clamp(water*(.29+.94*breakup+.07*grains.g-.12*rubber),0.,1.);
   float deep=smoothstep(.18,.95,pool);
   diffuseColor.rgb*=1.-pool*.55;
   float roadGlow=clamp(.06+deep*.36+inside*.15,.0,.6);
`
const shading = `
   vec3 toEye=normalize(cameraPosition-at);
   vec2 uvReflect=vec2(.5);
   if(reflective>.5){
     vec4 clipMirror=lookingGlass*vec4(at,1.);
     uvReflect=clipMirror.xy/max(.00001,clipMirror.w)*.5+.5;
     vec2 micro=texture2D(normalMap,vNormalMapUv).xy-.5;
     float wavelet=texture2D(field,p/22.+vec2(clock*.048,.0)).r-.5;
     vec2 jitter=micro*(.012+.03*(1.-pool))+(grains.rg-.5)*.007;
     jitter.y+=wavelet*.013*rain*pool;
     jitter.y*=2.2;
     vec2 uv=uvReflect+jitter*(1.-inside*.84);
     float fade=smoothstep(.0,.045,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
     float blur=clamp(3.85-3.25*pool+.39*micro.x-inside*1.54,0.,5.);
     vec3 image=textureLod(puddle,clamp(uv,.002,.998),blur).rgb;
     float angle=pow(clamp(1.-toEye.y,0.,1.),4.);
     float spec=fade*(roadGlow+angle*(.12+pool*.43))*(1.-.23*lit);
     if(inside<.5)spec*=smoothstep(.0,.14,water);
     outgoingLight=mix(outgoingLight,min(image,vec3(9.)),min(.94,spec));
   }
   float beam = -at.x-lengthM*.41;
   float crossOffset=abs(at.z)-.351*widthM;
   float track=abs(crossOffset)/(.51+.16*max(beam,0.));
   float falloff=1.-smoothstep(.3,1.6,track);
   float spread=1.-smoothstep(.2,3.7,track);
   float cone=smoothstep(.24,2.93,beam)*(1.-smoothstep(3.1,19.4,beam));
   vec3 lamps=lamp*cone*(.04*spread+.19*falloff)*vec3(.79,.9,1.);
   float behind=at.x-lengthM*.46;
   float tailLight=smoothstep(.0,.65,behind)*(1.-smoothstep(.3,4.6,behind));
   tailLight*=1.-smoothstep(.0,.47+max(0.,behind)*.39,abs(crossOffset));
   lamps+=tailLight*(lamp*.056+braking*.33)*vec3(1.,.007,.008);
   outgoingLight+=lamps*(.62+pool*.4+lit*1.05)*(.75+.61*grain)*(night+.16);
   outgoingLight+=vec3(1.,.71,.23)*reflectors*(lamp*cone*.94+.053);
   float shell=capsule(at.xz,vec2(lengthM*.36,widthM*.272));
   float ao=1.-smoothstep(.02,.84,shell);
   float occlude=max(occlusion(frontTyre),occlusion(rearTyre));
   outgoingLight*=1.-.86*ao;
   outgoingLight*=1.-.97*occlude;
`
type Axis = { front: number[]; rear: number[] }
export class Pavement {
  readonly material = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.018 })
  readonly surface: T.Mesh
  readonly mirror = new T.WebGLRenderTarget(4, 4, {
    type: T.HalfFloatType,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  })
  private camera = new T.PerspectiveCamera()
  private cache = new T.Vector3()
  private textures: T.Texture[] = []
  readonly ready: Promise<void>
  private u = {
    lookingGlass: { value: new T.Matrix4() },
    puddle: { value: this.mirror.texture },
    field: { value: null as T.Texture | null },
    travel: { value: 0 },
    amplitude: { value: 0 },
    frontTyre: { value: new T.Vector4() },
    rearTyre: { value: new T.Vector4() },
    lengthM: { value: 4.7 },
    widthM: { value: 2 },
    water: { value: 0 },
    rain: { value: 0 },
    lamp: { value: 0 },
    braking: { value: 0 },
    clock: { value: 0 },
    urban: { value: 1 },
    inside: { value: 0 },
    night: { value: 0 },
    reflective: { value: 0 },
  }
  private alive = true
  constructor(noise: T.Texture, anisotropy: number) {
    const u = this.u
    u.field.value = noise
    const width = circuit + 48
    const plane = new T.PlaneGeometry(width, 13.26, width * 2, 4)
    plane.rotateX(-Math.PI / 2)
    this.surface = new T.Mesh(plane, this.material)
    this.surface.receiveShadow = true
    this.surface.frustumCulled = false
    const loader = new T.TextureLoader()
    const slots = ['map', 'normalMap', 'roughnessMap'] as const
    this.ready = Promise.all(
      slots.map(async (slot, i) => {
        const texture = await loader.loadAsync('./roads/surface/' + ['diff', 'nor_gl', 'rough'][i] + '.jpg')
        if (!this.alive) {
          texture.dispose()
          return
        }
        texture.wrapS = texture.wrapT = T.RepeatWrapping
        texture.anisotropy = Math.min(8, anisotropy)
        if (i === 0) texture.colorSpace = T.SRGBColorSpace
        this.material[slot] = texture
        this.textures.push(texture)
      }),
    ).then(() => {
      this.material.needsUpdate = true
    })
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u)
      shader.vertexShader =
        vertex +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       lane=vec2(position.x-travel,position.z);
       transformed.z+=centre(-lane.x);
       at=(modelMatrix*vec4(transformed,1.)).xyz;
       vMapUv=lane*vec2(.5,-.5);
       vNormalMapUv=vMapUv;
       vRoughnessMapUv=vMapUv;
      `,
        )
      shader.fragmentShader =
        definitions +
        shader.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\n' + markings)
          .replace(
            '#include <roughnessmap_fragment>',
            `
          float roughnessFactor=mix(.61+.32*grain,.11+.14*grain,deep);
          roughnessFactor=mix(roughnessFactor,.36,inside);
        `,
          )
          .replace('#include <opaque_fragment>', shading + '\n#include <opaque_fragment>')
    }
  }
  car(car: Car) {
    const measured = (axles as Record<string, Axis>)[car.id]
    const base = [0, car.height * 0.21, car.width * 0.394, car.height * 0.22]
    const v = this.u
    v.frontTyre.value.fromArray(measured?.front ?? [-car.length * 0.32, ...base.slice(1)])
    v.rearTyre.value.fromArray(measured?.rear ?? [car.length * 0.312, ...base.slice(1)])
    v.lengthM.value = car.length
    v.widthM.value = car.width
  }
  configure(p: RoadOptions) {
    this.u.amplitude.value = centre(p.route, circuit * 0.25) / (1 + 0.205 * Math.sin(Math.PI + 0.73))
    this.u.urban.value = +!naturalRoads.has(p.route)
    this.u.inside.value = +(p.route === 'studio')
    this.u.night.value = p.time === 'night' ? 1 : p.time === 'dawn' ? 0.54 : 0.071
    this.u.rain.value = +(p.weather === 'rain')
    this.u.water.value = p.wetness
    this.u.lamp.value = +p.lights
    this.material.normalScale.setScalar(p.route === 'studio' ? 0.041 : 0.44 - p.wetness * 0.26)
    this.u.reflective.value = +(p.wetness > 0.025 || p.route === 'studio')
  }
  step(d: Dynamics) {
    this.u.clock.value = d.time
    this.u.travel.value = d.s % circuit
    this.u.braking.value = +d.brake
  }
  get visible() {
    return this.surface.visible
  }
  set visible(flag: boolean) {
    this.surface.visible = flag
  }
  reflect(renderer: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera, ratio: number) {
    if (!this.u.reflective.value) return
    const mirror = this.camera,
      v = this.cache
    const w = Math.max(16, Math.round(renderer.domElement.width * ratio)),
      h = Math.max(16, Math.round(renderer.domElement.height * ratio))
    if (w !== this.mirror.width || h !== this.mirror.height) this.mirror.setSize(w, h)
    eye.updateMatrixWorld()
    const pos = eye.position
    mirror.position.set(pos.x, -pos.y, pos.z)
    eye.getWorldDirection(v)
    v.y = -v.y
    mirror.up.set(0, 1, 0).applyQuaternion(eye.quaternion)
    mirror.up.y *= -1
    mirror.lookAt(v.add(mirror.position))
    mirror.projectionMatrix.copy(eye.projectionMatrix)
    mirror.projectionMatrixInverse.copy(eye.projectionMatrixInverse)
    mirror.updateMatrixWorld()
    this.u.lookingGlass.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const before = renderer.getRenderTarget()
    this.visible = false
    try {
      renderer.setRenderTarget(this.mirror)
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(before)
      this.visible = true
    }
  }
  dispose() {
    this.alive = false
    this.surface.geometry.dispose()
    this.material.dispose()
    this.textures.forEach((t) => t.dispose())
    this.mirror.dispose()
  }
}
