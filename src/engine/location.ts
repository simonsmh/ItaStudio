import type { Tile } from './tiles'
import * as T from 'three'
import { SunShadow } from './shadows'
import type { Vehicle } from './surfaces'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { sceneInfo } from '../data/scenes'
import type { Project } from '../studio/types'

const vtx = `
uniform vec4 frameRegion;
varying vec2 vUv;
void main() {
 vUv=frameRegion.xy+uv*frameRegion.zw;
 gl_Position=vec4(position.xy,1.,1.);
}
`
const frag = `
#include <common>
varying vec2 vUv;
uniform sampler2D photo;
uniform sampler2D mirrorImage;
uniform mat4 fromClip;
uniform vec3 eye;
uniform vec4 dims;
uniform float yaw;
uniform float lightSwitch;
uniform float climate;
uniform float urban;
uniform float wetness;
uniform float elevation;
uniform float panoLift;
uniform float environmentLight;
uniform vec2 size;
uniform float autoExposure;
uniform float focusZoom;
uniform vec2 frameShift;
uniform vec3 shadows;
uniform vec4 sunFrame;
uniform sampler2D sunMask;
uniform float skyTwist;
uniform float horizon;
uniform float lensBlur;
uniform vec4 tires;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float sdRoundBox(vec2 p,vec2 b,float r){
 vec2 d=abs(p)-b+r;
 return min(max(d.x,d.y),0.)+length(max(d,vec2(0)))-r;
}
vec2 pano(vec3 d){
 vec2 uv=equirectUv(normalize(d));
 uv.x=fract(uv.x+yaw);
 return uv;
}
float sat(float x){return clamp(x,0.,1.);}
void main() {
 vec4 wp=fromClip*vec4(vUv*2.-1.,.95,1.);
 vec3 ray=normalize(wp.xyz/wp.w-eye);
 float t=eye.y/max(-ray.y,.0001);
 vec3 ground=eye+ray*t;
 vec2 surface=ground.xz;
 float dist=length(surface);
 float asphalt=smoothstep(.0,.025,-ray.y);
 vec3 rgb;
 if(urban>.5) {
   // Keep the street at optical infinity while the camera inspects the car.
   float gate=1.-frameShift.x;
   vec2 uv=vec2(vUv.x/gate,vUv.y)-.5;
   float aspect=size.x*gate/size.y;
   uv*=vec2(min(1.,aspect/1.31)*(1.-.075*abs(sin(skyTwist))),min(1.,1.58/aspect));
   uv/=clamp(1.+(focusZoom-1.)*.09,1.,1.42);
   uv+=vec2(.5+.035*sin(skyTwist),.5);
   float f=sat((elevation-.05)*.96);
   uv.y-=.76*f;
   vec2 tiles=vec2(1.-abs(mod(uv.x,2.)-1.),abs(uv.y));
   float depthBlur=lensBlur*(1.-smoothstep(.22,.48,.76-uv.y))*(1.-smoothstep(.40,1.,elevation));
   depthBlur=max(depthBlur,.945*smoothstep(1.,1.077,uv.x)*(1.-smoothstep(.42,.69,.76-uv.y)));
   rgb=depthBlur>.001?textureLod(photo,tiles,depthBlur*4.1).rgb:texture2D(photo,tiles).rgb;
   rgb*=1.+.12*wetness+.28*wetness*smoothstep(.07,.31,.52-uv.y);
   float dry=smoothstep(.03,.32,.55-uv.y)*(1.-wetness);
   float grain=hash(floor(surface*170.));
   rgb=mix(rgb,rgb*.15+vec3(.025,.022,.037)*(.6+grain),dry*.94);
   if(climate>1.5)rgb*=vec3(.97,.99,1.);
   else if(climate>.5)rgb=mix(rgb,vec3(dot(rgb,vec3(.25,.6,.15))),.22);
   rgb=mix(rgb,vec3(.046,.04,.065)*(.87+.24*grain)*(.95+.25*noise2(surface*3.)),smoothstep(.51,1.1,elevation)*.86);
 }else{
   // Project a real panoramic photo onto a ground plane and a distant sphere.
   // Stop ground projection where it meets the local environment sphere.
   // Buildings and parked cars above the intersection keep straight edges.
   vec3 origin=eye-vec3(0.,panoLift,0.);
   float along=dot(origin,ray);
   float wall=sqrt(max(0.,along*along+horizon*horizon-dot(origin,origin)))-along;
   vec3 samplePoint=origin+ray*min(t,wall);
   asphalt*=1.-smoothstep(.73,1.,t/max(.001,wall));
   vec2 uv=pano(samplePoint);
   float blur=.2+(.55+5.2*lensBlur)*smoothstep(3.8,13.,min(dist,50.));
   rgb=textureLod(photo,uv,blur).rgb;
   float cloud=climate>.5?.2:0.;
   float lum=dot(rgb,vec3(.2126,.7152,.0722));
   rgb=mix(rgb,vec3(lum),cloud);
   if(climate>1.5)rgb=rgb*vec3(.49,.56,.69)+vec3(.014,.019,.028);
   if(asphalt>.0&&wetness>.01){
     vec2 noiseUV=vec2(ground.x*41.,ground.z*41.);
     float perturb=noise2(noiseUV)*.041;
     vec2 reflected=pano(vec3(ray.x,-ray.y+perturb,ray.z));
     vec3 glare=textureLod(photo,reflected,2.5).rgb;
     rgb=mix(rgb,rgb*.35+glare*.46,wetness*asphalt);
   }
 }
 rgb*=autoExposure;
 if(asphalt>.0&&shadows.z>.0){
    vec2 uv=surface*sunFrame.xy+sunFrame.zw;
    if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))){
       float cover=texture2D(sunMask,uv).r;
       rgb*=1.-cover*shadows.z*vec3(1.,.972,.89);
    }
 }
 if(asphalt>.0&&dist<8.){
   float shadow=1.;
   vec2 scale=vec2(dims.x,dims.y);
   vec2 p=surface;
   float body=sdRoundBox(p,scale*vec2(.47,.42),.39);
   float soft=sdRoundBox(p-shadows.xy,scale*vec2(.493,.505),.58);
   shadow*=mix(.15,1.,smoothstep(-.18,.56,soft));
   shadow*=mix(.065,1.,smoothstep(-.12,.35,body));
   vec2 wheel=vec2(min(abs(p.x-tires.x),abs(p.x-tires.y)),abs(abs(p.y)-tires.z));
   float tread=sdRoundBox(wheel,vec2(.155,tires.w),.04);
   shadow*=mix(.02,1.,smoothstep(-.04,.095,tread));
   shadow*=mix(.27,1.,smoothstep(-.11,.315,tread));
   rgb*=shadow;
   if(lightSwitch>.5){
     float head=length((vec2(p.x+dims.x*.619,abs(p.y)-dims.y*.34))*vec2(1.25,3.9));
     float tail=length((vec2(p.x-dims.x*.51,abs(p.y)-dims.y*.34))*vec2(2.,3.));
     rgb+=vec3(.37,.61,1.)*exp(-head*2.9)*.26+vec3(.65,.024,.05)*exp(-tail*2.8)*.2;
   }
   if(wetness>.0){
     vec2 st=vec2(vUv.x,1.-vUv.y);
     float rip=noise2(surface*9.);
     float jitter=hash(floor(surface*150.));
     vec2 diffuse=vec2(rip-.5,jitter-.5)*vec2(.007,.023)*min(1.,max(0.,body)+.1);
     vec4 reflected=texture2D(mirrorImage,st+diffuse);
     float coherence=.60+.25*rip+.15*jitter;
     float water=coherence*wetness*(.53+.4*pow(1.-abs(ray.y),3.));
     float cut=smoothstep(-.55,.19,body);
     rgb=rgb*(1.-reflected.a*water*1.03)+reflected.rgb*water*.42*cut*(.53+.47*shadow);
   }
 }
 rgb*=1.-.31*smoothstep(.24,.78,length(vUv-.5));
 gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
 #include <colorspace_fragment>
}
`
// Expand the neon backplate into an illumination probe, recovering emissive signage from
// highlights. The remaining locations use actual RGBE environment maps from Poly Haven.
function neonProbe(img: HTMLImageElement) {
  const c = document.createElement('canvas')
  const w = 1024,
    h = 512
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const src = ctx.getImageData(0, 0, w, h).data
  const array = new Uint16Array(w * h * 4)
  const lut = Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const u = Math.abs((((x / w) * 3 + 0.75) % 2) - 1)
      const v = 1 - y / h
      const j =
        (Math.min(h - 1, Math.max(0, Math.floor((v * 1.21 - 0.154) * h))) * w +
          Math.min(w - 1, Math.floor(u * w))) *
        4
      const intensity = Math.max(src[j], src[j + 1], src[j + 2]) / 255
      const gain =
        T.MathUtils.smoothstep(Math.min(v, 1 - v), 0.01, 0.2) *
        (v > 0.59 ? 0.29 : 1) *
        (0.44 + Math.pow(intensity, 6) * 5.1)
      for (let k = 0; k < 3; k++) array[i + k] = T.DataUtils.toHalfFloat(lut[src[j + k]] * gain + 0.008)
      array[i + 3] = 15360
    }
  const tex = new T.DataTexture(array, w, h, T.RGBAFormat, T.HalfFloatType)
  tex.needsUpdate = true
  return tex
}
export interface EnvironmentMap {
  photo: T.Texture
  probe: T.Texture
}
export async function loadEnvironment(id: string): Promise<EnvironmentMap> {
  const src = './scenes/' + id
  const [photo, hdr] = await Promise.all([
    new T.TextureLoader().loadAsync(src + '.webp'),
    id === 'neon' ? null : new HDRLoader().loadAsync(src + '.hdr'),
  ])
  photo.colorSpace = T.SRGBColorSpace
  photo.wrapS = T.RepeatWrapping
  photo.needsUpdate = true
  const probe = hdr ?? neonProbe(photo.image)
  probe.mapping = T.EquirectangularReflectionMapping
  return { photo, probe }
}
export function freeEnvironment(media: EnvironmentMap) {
  media.photo.dispose()
  media.probe.dispose()
}

export class Location {
  sunMask = new SunShadow()
  scene = new T.Scene()
  camera = new T.Camera()
  mirror = new T.WebGLRenderTarget(640, 400, { depthBuffer: true })
  uniforms: Record<string, T.IUniform>
  quad: T.Mesh
  media?: EnvironmentMap
  primary = new T.DirectionalLight(0xffffff, 1.15)
  fill = new T.DirectionalLight(0xebeaff, 0.67)
  rim = new T.DirectionalLight(0xafbcff, 2.7)
  hemi = new T.HemisphereLight(0xf6f3ff, 0x97869f, 0.8)
  constructor(private world: T.Scene) {
    world.add(this.primary, this.fill, this.rim, this.hemi)
    const u = (this.uniforms = {
      sunMask: { value: this.sunMask.texture },
      sunFrame: { value: this.sunMask.transform },
      frameRegion: { value: new T.Vector4(0, 0, 1, 1) },
      photo: { value: null },
      mirrorImage: { value: this.mirror.texture },
      fromClip: { value: new T.Matrix4() },
      eye: { value: new T.Vector3() },
      dims: { value: new T.Vector4() },
      size: { value: new T.Vector2() },
      yaw: { value: 0 },
      lightSwitch: { value: 1 },
      climate: { value: 0 },
      urban: { value: 1 },
      lensBlur: { value: 0 },
      wetness: { value: 1 },
      elevation: { value: 0 },
      panoLift: { value: 1 },
      environmentLight: { value: 1 },
      autoExposure: { value: 1 },
      focusZoom: { value: 1 },
      frameShift: { value: new T.Vector2() },
      shadows: { value: new T.Vector3() },
      skyTwist: { value: 0 },
      horizon: { value: 0 },
      tires: { value: new T.Vector4() },
    })
    this.quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: vtx,
        fragmentShader: frag,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      }),
    )
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }
  setMedia(media: EnvironmentMap) {
    if (this.media && this.media !== media) freeEnvironment(this.media)
    this.media = media
    this.uniforms.photo.value = media.photo
    this.world.environment = media.probe
  }
  configure(p: Project, vehicle: Vehicle) {
    const { length, width } = vehicle.car
    const settings = p.scene,
      s = sceneInfo(settings.scene, p),
      night = s.time === 'night',
      neon = s.id === 'neon',
      day = s.time === 'day'
    const sun = settings.weather === 'sun',
      rain = settings.weather === 'rain'
    const u = this.uniforms
    u.lensBlur.value = settings.backgroundBlur ?? 0
    u.urban.value = +neon
    u.wetness.value = settings.wetness
    u.lightSwitch.value = +settings.lights
    u.climate.value = sun ? 0 : rain ? 2 : 1
    u.autoExposure.value = Math.pow(2, settings.exposure * 0.68)
    u.dims.value.set(length, Math.min(width, length * 0.404), 0, 0)
    u.tires.value.set(-length * 0.332, length * 0.278, length * 0.174, 0.125)
    const key = settings.intensity
    const rotation = neon ? 0 : (settings.rotation ?? 0)
    this.primary.position
      .fromArray(s.key)
      .applyAxisAngle(new T.Vector3(0, 1, 0), T.MathUtils.degToRad(rotation))
    const amount = sun && !night && s.time !== 'studio' ? (s.time === 'dawn' ? 0.49 : 0.61) : 0
    u.shadows.value.set(
      sun ? -this.primary.position.x * 0.026 : 0.01,
      sun ? -this.primary.position.z * 0.026 : 0.01,
      amount,
    )
    if (amount) this.sunMask.update(vehicle, this.primary.position)
    u.panoLift.value = settings.cameraHeight ?? s.height
    u.horizon.value = Math.max(s.radius ?? 52, 1.68 * length + 1)
    u.yaw.value = s.yaw - 0.338 + rotation / 360
    // Three inverts the scene rotation when preparing envMapRotation.
    this.world.environmentRotation.set(0, neon ? -0.15 : u.yaw.value * Math.PI * 2, 0)
    this.world.environmentIntensity = key * s.env * (night ? 1.05 : rain ? 0.54 : 0.85)
    this.primary.color.set(s.color)
    this.primary.intensity = key * (sun ? 2.08 : night ? 1.05 : 0.97)
    this.fill.position.set(-3, 1, 5)
    this.fill.color.set(neon ? 0xc6c3ff : day ? 0xe7edff : 0xf2e7ff)
    this.fill.intensity = key * (neon ? 1.08 : night ? 0.96 : 0.6)
    this.rim.color.set(neon ? 0xd184ff : 0xb4d6ff)
    this.rim.position.set(4, 3, -4)
    this.rim.intensity = key * (night ? 2.7 : 1.1)
    this.hemi.color.set(night ? 0xe7ddff : 0xf6faff)
    this.hemi.groundColor.set(night ? 0xafa2da : 0xd9ccd0)
    this.hemi.intensity = key * (neon ? 1.16 : night ? 1.1 : rain ? 0.84 : 1.01)
  }
  reflect(
    renderer: T.WebGLRenderer,
    cam: T.PerspectiveCamera,
    target: T.Vector3,
    width: number,
    height: number,
  ) {
    const u = this.uniforms
    if (u.wetness.value < 0.005) return
    const mul = Math.min(0.68, 1280 / width)
    this.mirror.setSize(Math.max(1, Math.round(width * mul)), Math.max(1, Math.round(height * mul)))
    const virtual = cam.clone()
    virtual.position.y *= -1
    virtual.lookAt(target.x, -target.y, target.z)
    virtual.projectionMatrix.elements[9] *= -1
    virtual.updateMatrixWorld()
    renderer.setRenderTarget(this.mirror)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(this.world, virtual)
    renderer.setRenderTarget(null)
  }
  draw(
    renderer: T.WebGLRenderer,
    cam: T.PerspectiveCamera,
    pitch: number,
    angle: number,
    zoom: number,
    tile?: Tile,
  ) {
    const u = this.uniforms
    cam.updateMatrixWorld()
    u.fromClip.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse)
    u.eye.value.copy(cam.position)
    if (tile) {
      const { x, y, width: w, height: h, fullWidth: W, fullHeight: H } = tile
      u.size.value.set(W, H)
      u.frameRegion.value.set(x / W, 1 - (y + h) / H, w / W, h / H)
    } else {
      renderer.getDrawingBufferSize(u.size.value)
      u.frameRegion.value.set(0, 0, 1, 1)
    }
    u.elevation.value = pitch
    u.skyTwist.value = angle - 0.704
    u.focusZoom.value = zoom
    renderer.render(this.scene, this.camera)
  }
  dispose() {
    if (this.media) freeEnvironment(this.media)
    this.sunMask.dispose()
    this.mirror.dispose()
    this.quad.geometry.dispose()
    ;(this.quad.material as T.Material).dispose()
  }
}
