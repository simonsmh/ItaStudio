import * as T from 'three'
import { type RoadOptions } from '../../studio/drive'
import { naturalRoads } from './simulation'
import { subjectLayer } from './optics'
import { studioPhotometry } from './studioPhotometry'

// A small, repeatable, spatial noise field drives clouds, puddles and rain.
// Sampling a filtered mip chain also avoids shimmering at the horizon.
export function noiseField() {
  const pixels = new Uint8Array(256 * 256 * 4)
  let seed = 736713
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    pixels[i] = seed >>> 24
  }
  const noise = new T.DataTexture(pixels, 256, 256)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  return noise
}

const skyShader = `
  uniform vec3 highSky, horizon, keyLight, sunPos;
  uniform float cover, night, seconds, dusk;
  uniform sampler2D field;
  varying vec3 vDir;
  float noise(vec2 p){return texture2D(field,p/256.).r;}
  float clouds(vec2 p) {
    mat2 r=mat2(.893,.45,-.45,.893);
    float a=.47*noise(p);
    p=r*p*2.07; a+=.265*noise(p);
    p=r*p*2.08; a+=.149*noise(p);
    p=r*p*2.02; a+=.082*noise(p);
    p=r*p*2.03; a+=.06*noise(p);
    return a;
  }
  void main(){
    vec3 d=normalize(vDir);
    float y=max(0.,d.y);
    float altitude=pow(smoothstep(-.02,.81,y),.44);
    float sun=max(0., dot(d,sunPos));
    float halo=pow(sun,14.);
    vec3 sky=mix(horizon,highSky,altitude);
    sky+=keyLight*(.16*pow(sun,4.)+.41*halo)*(1.-cover*.83);
    float radius=length(d-sunPos);
    float disk=1.-smoothstep(.012,.015,radius);
    if(night>.5){
      vec2 s=d.xz/(y+.21)*520.;
      float star=step(.993,texture2D(field,(floor(s)+.5)/256.).g);
      sky+=star*(1.-smoothstep(0.,.28,length(fract(s)-.5)))*.57*altitude*(1.-cover);
    }
    sky+=keyLight*(pow(sun,155.)*1.63+pow(sun,5100.)*3.+disk*27.)*(1.-cover*.93);
    vec2 p=d.xz/max(y+.07,.001)*5.2+vec2(seconds*.032,-seconds*.009);
    float layer=clouds(p);
    float density=smoothstep(.61-.46*cover,.85-.41*cover,layer);
    vec3 lightCloud=mix(vec3(1.56,1.58,1.63),vec3(1.59,.806,.59),dusk);
    vec3 shadeCloud=mix(vec3(.46,.53,.66),vec3(.42,.245,.38),dusk);
    float rim=clamp((1.-layer)*2.-.44 + (clouds(p+sunPos.xz*.24)-layer)*1.75,0.,1.);
    vec3 billow=mix(shadeCloud,lightCloud,rim)*(1.-cover*.42);
    billow=mix(billow,billow*vec3(.038,.051,.113),night);
    billow+=keyLight*halo*(1.-density)*.5;
    sky=mix(sky,billow,density*smoothstep(.012,.21,y));
    sky=mix(horizon*.24,sky,smoothstep(-.22,.06,d.y));
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class Atmosphere {
  fog = new T.FogExp2(0x131a35, 0.015)
  fill = new T.HemisphereLight()
  sun = new T.DirectionalLight()
  rim = new T.DirectionalLight()
  u = {
    highSky: { value: new T.Color() },
    horizon: { value: new T.Color() },
    keyLight: { value: new T.Color() },
    // The dome is authored in the road frame. Only the lighting vectors
    // need transforming into the vehicle frame for shading and shadows.
    sunPos: { value: new T.Vector3() },
    seconds: { value: 0 },
    night: { value: 0 },
    dusk: { value: 0 },
    cover: { value: 0 },
    field: { value: null as T.Texture | null },
  }
  dome = new T.Mesh(
    new T.SphereGeometry(710, 40, 24),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 vDir;
        void main(){
          vDir=position;
          // Match the district's yaw, while discarding camera translation.
          vec3 ray = mat3(modelMatrix) * position;
          vec4 clip = projectionMatrix * vec4(mat3(viewMatrix)*ray,1.);
          gl_Position=clip.xyww;
        }`,
      fragmentShader: skyShader,
      uniforms: this.u,
      depthWrite: false,
      side: T.BackSide,
    }),
  )
  private baseSun = this.u.sunPos.value
  private baseRim = new T.Vector3()
  readonly sunDirection = new T.Vector3()
  private up = new T.Vector3(0, 1, 0)
  constructor(
    private scene: T.Scene,
    noise: T.Texture,
    quality: boolean,
  ) {
    this.u.field.value = noise
    this.dome.renderOrder = -100
    this.dome.frustumCulled = false
    const shadow = this.sun.shadow
    shadow.mapSize.setScalar(quality ? 2048 : 1024)
    Object.assign(shadow.camera, { left: -17, right: 17, top: 16, bottom: -16, near: 1, far: 86 })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = 0.018
    shadow.bias = -0.00015
    shadow.radius = 1.55
    this.sun.castShadow = true
    shadow.camera.layers.enable(subjectLayer)
    for (const light of [this.sun, this.fill, this.rim]) light.layers.enable(subjectLayer)
    scene.add(this.dome, this.fill, this.sun, this.rim)
    scene.fog = this.fog
  }
  set(p: RoadOptions) {
    const { time, weather, route } = p
    const night = time === 'night',
      dusk = time === 'dawn',
      nature = naturalRoads.has(route)
    const rain = weather === 'rain'
    const cover = rain ? 0.9 : weather === 'cloud' ? 0.57 : 0.15
    const studio = route === 'studio'
    const u = this.u
    const hall = route === 'garage' || route === 'showroom'
    this.dome.visible = !studio && !hall
    this.fog.color.set(
      studio ? 0x777585 : night ? 0x151631 : dusk ? 0xffd0a5 : nature ? 0xc7ddec : 0xa4bacf,
    )
    if (rain) this.fog.color.lerp(new T.Color(night ? 0x292541 : 0x8894a9), 0.36)
    this.fog.density = studio
      ? 0.002
      : (night ? 0.014 : nature ? (dusk ? 0.0048 : 0.0036) : 0.0108) * (rain ? 1.22 : 1)
    u.horizon.value.copy(this.fog.color).multiplyScalar(night ? 1.5 : 1.16)
    u.highSky.value.set(night ? 0x050925 : dusk ? 0x465281 : 0x2064b0)
    u.keyLight.value.set(night ? 0x45517c : dusk ? 0xffad6a : 0xfff2db).multiplyScalar(night ? 0.23 : 1)
    u.night.value = +night
    u.dusk.value = +dusk
    u.cover.value = cover
    this.baseSun
      .set(
        ...((night
          ? [-6, 8, 3]
          : dusk
            ? route === 'beach'
              ? [-7, 1.12, -4]
              : [-6, 1.63, -5.8]
            : [-4.8, 7, 3.6]) as [number, number, number]),
      )
      .normalize()
    this.fill.color.set(night ? 0xc2d1ff : dusk ? 0xffe5de : 0xddeeff)
    this.fill.groundColor.set(night ? 0x665181 : dusk ? 0x97718c : 0xaa9988)
    this.fill.intensity = (night ? 1.12 : dusk ? 1.19 : 1.4) * p.intensity
    this.sun.color.set(night ? 0xb2caff : dusk ? 0xffbb74 : 0xffefc9)
    this.sun.intensity = (night ? 0.83 : (dusk ? 2.18 : 2.55) * (1 - cover * 0.75)) * p.intensity
    this.baseRim.set(1.4, 1.8, night ? 4.2 : -4)
    this.rim.color.set(night ? 0xffd8fc : 0xcee4ff)
    this.rim.intensity = (night ? 0.79 : 0.32) * p.intensity
    this.scene.environmentIntensity = (night ? 0.16 : 0.32) * p.intensity
    const rig = studio ? studioPhotometry(p) : undefined
    if (rig) {
      // Aim the two distant sources through the centres of the physical
      // key and strip at the vehicle's belt line, one metre above the floor.
      this.baseSun.set(rig.key.x, rig.key.y - 1, rig.key.z).normalize()
      this.baseRim.set(rig.rim.x, rig.rim.y - 1, rig.rim.z).normalize()
      this.fill.color.setHex(rig.fillColor)
      this.fill.groundColor.setHex(rig.groundColor)
      this.fill.intensity = rig.hemisphere * p.intensity
      this.sun.color.setHex(rig.key.color)
      this.sun.intensity = rig.sunlight * p.intensity
      this.rim.color.setHex(rig.rim.color)
      this.rim.intensity = rig.rimLight * p.intensity
      this.scene.environmentIntensity = rig.environment * p.intensity
    }
    if (hall) {
      // Use a broad artificial key above the lane. No sunlight, cloud
      // texture or outdoor fog should appear through the fixtures.
      const display = route === 'showroom'
      this.baseSun.set(-0.17, 1, 0.21).normalize()
      this.baseRim.set(0.3, 0.86, -0.63).normalize()
      const tone = dusk ? 0xffdbb0 : night ? 0xbbd6fa : 0xf6f8ff
      this.fill.color.setHex(tone)
      this.fill.groundColor.setHex(display ? 0xc4b7ae : 0x6c7685)
      this.fill.intensity = (display ? 1.56 : 1.29) * p.intensity
      this.sun.color.setHex(tone)
      this.sun.intensity = (display ? 0.86 : 0.55) * p.intensity
      this.rim.color.setHex(display ? 0xfde7cc : 0x96cfff)
      this.rim.intensity = (display ? 0.61 : 0.46) * p.intensity
      this.fog.density = display ? 0.009 : 0.014
      this.fog.color.setHex(display ? (night ? 0x243047 : 0xb2b3b0) : night ? 0x101922 : 0x526173)
      u.horizon.value.copy(this.fog.color)
      u.highSky.value.copy(this.fog.color)
      u.keyLight.value.setScalar(0)
      this.scene.background = this.fog.color
      this.scene.environmentIntensity = (display ? 0.3 : 0.14) * p.intensity
    }
    const span = studio ? 4.75 : 17
    const shadow = this.sun.shadow
    Object.assign(shadow.camera, { left: -span, right: span, top: span, bottom: -span })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = studio ? 0.006 : 0.018
    shadow.radius = rig?.shadowRadius ?? 1.55
    this.turn(0, 0)
  }
  turn(heading: number, t: number) {
    this.dome.rotation.y = -heading
    this.sunDirection.copy(this.baseSun).applyAxisAngle(this.up, -heading)
    this.sun.position.copy(this.sunDirection).multiplyScalar(43)
    this.rim.position.copy(this.baseRim).applyAxisAngle(this.up, -heading)
    this.u.seconds.value = t
  }
  dispose() {
    this.scene.remove(this.dome, this.fill, this.sun, this.rim)
    this.sun.shadow.dispose()
    this.dome.material.dispose()
    this.dome.geometry.dispose()
  }
}
