import * as T from 'three'
import { centre, circuit, type Dynamics, naturalRoads } from './simulation'
import { dropSampling, tyreGeometry } from './showers'
import type { RoadOptions } from '../../studio/drive'
import type { Car } from '../../studio/types'

const vertex = `
 uniform float travel, amplitude;
 varying vec2 lane;
 varying vec2 road;
 varying vec3 at;
 const float omega = 6.283185307/384.;
 float centre(float d) {
   return amplitude*(sin(omega*d)+.205*sin(2.*omega*d+.73));
 }
`

const shared = `
 uniform sampler2D puddle;
 uniform mat4 lookingGlass;
 uniform vec4 frontTyre, rearTyre;
 uniform float lengthM, widthM;
 uniform float night, reflective, scaleLod;
 varying vec3 at;
 float occlusion(vec4 wheel) {
    vec2 p=vec2(at.x,abs(at.z))-wheel.xz;
    float d=length(p*vec2(.79,1.));
    return 1.-smoothstep(.08*wheel.w,.86*wheel.w,d);
 }
 float shadow() {
   float d=length(max(abs(at.xz)-vec2(lengthM*.36,widthM*.29),0.));
   float shell=1.-smoothstep(.04,.82,d);
   float tyres=max(occlusion(frontTyre),occlusion(rearTyre));
   return (1.-.84*shell)*(1.-.97*tyres);
 }
 vec2 reflectUV() {
    vec4 q=lookingGlass*vec4(at,1.);
    return q.xy/max(.00001,q.w)*.5+.5;
 }
`

const definitions =
  shared +
  dropSampling +
  `
 uniform float lamp, rain, water, braking, urban, quality, speed;
 uniform vec2 rotation;
 varying vec2 lane;
 varying vec2 road;
 float fillBand(float value,float a,float b) {
    float aa = min(.24,max(.001,fwidth(value)*.65));
    return smoothstep(a-aa,a+aa,value)-smoothstep(b-aa,b+aa,value);
 }

 // A damped capillary wave. Filter by the footprint in metres so subpixel
 // rings blend back into a smooth wet specular lobe at shallow angles.
 vec3 wave(vec2 p,float footprint) {
    vec2 cell=p*cellsPerMetre;
    vec4 hit=impact(floor(cell),false);
    vec2 d=fract(cell)-hit.xy;
    float r=length(d);
    float age=hit.z;
    float radius=.243*sqrt(min(1.,age*2.3));
    float width=.024+min(.085,footprint*.82);
    float phase=(r-radius)/width;
    float crest=max(0.,1.-phase*phase);
    float back=max(0.,1.-(phase+1.4)*(phase+1.4));
    float life=(1.-smoothstep(.048,.428,age))*(.42+hit.w*.58);
    float rise=(crest-.64*back)*life;
    return vec3(d*rise/max(.006,r),abs(rise));
 }
`

const markings = `
   vec2 p=lane;
   float edge=abs(p.y);
   // All longitudinal wavelengths divide 384 m exactly.
   vec3 grains=texture2D(field,p/vec2(6.,8.)).rgb;
   vec3 depressions=texture2D(field,p/vec2(96.,184.)).rgb;
   vec3 bed=texture2D(field,p/vec2(384.,87.)).rgb;
   float pits=depressions.r*.41 + bed.b*.59;
   float amber=fillBand(abs(edge-.115),-.44,.058);
   float stripe=fillBand(edge,6.021,6.148);
   float dashes=fillBand(edge,3.103,3.232)*fillBand(mod(p.x,8.),1.,4.8);
   float white=max(stripe,dashes);
   if(urban>.5){
     float localX=mod(p.x+36.,96.);
     float xwalk=fillBand(localX,0.,3.6)*fillBand(mod(p.y+.21,.75),.06,.47)*fillBand(edge,0.,5.97);
     xwalk+=fillBand(localX,5.14,5.48)*fillBand(p.y,-6.,-.24);
     xwalk+=fillBand(localX,94.1,94.46)*fillBand(p.y,.24,6.);
     white=max(white,xwalk);
     amber*=1.-fillBand(localX,0.,4.);
   }
   float reflectors=fillBand(abs(edge-.334),-.1,.063)*fillBand(mod(p.x+1.,8.),.8,1.);
   float lit=clamp(max(white,amber)+reflectors,0.,1.);
   float rubber=smoothstep(.17,.46,abs(mod(p.y+.12,1.588)-.794));
   float grain=texture2D(roughnessMap,vRoughnessMapUv).r;
   vec3 asphalt=diffuseColor.rgb*(.415+.14*grains.b+.18*pits)*(1.-.072*rubber);
   float erosion=mix(.76,1.,smoothstep(.08,.51,grains.b))*mix(.87,1.,grain);
   vec3 line=mix(vec3(.53,.53,.51),vec3(.94,.52,.07),clamp(amber+reflectors,0.,1.));
   diffuseColor.rgb=mix(asphalt,line,lit*erosion*(.67+.24*grain));

   // Separate the dark capillary film from deeper pools. A passing tyre
   // displaces the film and leaves two short tracks that gradually refill.
   float hollow=pits+.17*(grains.r-.5)+.11*(bed.g-.5)-.073*rubber;
   float pool=smoothstep(.595,.848,hollow+.285*water);
   float trail=sign(speed)*(at.x-(speed>=0.?rearTyre.x:frontTyre.x));
   float track=abs(abs(at.z)-(speed>=0.?rearTyre.z:frontTyre.z));
   float drain=(1.-smoothstep(.052,.16,track))*smoothstep(.01,.21,trail);
   drain*=smoothstep(1.,15.,abs(speed))*(1.-smoothstep(.21,6.4,trail));
   float deep=water*(.18+.82*pool)*(1.-drain*.5);
   float damp=water*(.76+.19*grains.g-.21*drain);
   diffuseColor.rgb*=1.-.38*damp-.24*deep;

   vec3 toEye=normalize(cameraPosition-at);
   float footprint=max(fwidth(road.x),fwidth(road.y));
   float fine=1.-smoothstep(.016,.093,footprint);
   vec3 ripple=vec3(0.);
   if(rain>.5&&fine>.001&&water>.001) {
     ripple=wave(road,footprint)*fine;
     if(quality>.5&&footprint<.041)
       ripple+=wave(1.5*road.yx+vec2(2.73,11.1),1.5*footprint)*(.51-12.4*footprint);
   }
`

const surfaceNormal = `
   vec2 relief=texture2D(normalMap,vNormalMapUv).xy*2.-1.;
   vec2 micro=relief*vec2(1.,-1.)*(.52-.144*damp-.215*deep);
   vec2 swell=(depressions.gb-.5)*.027+(grains.rg-.5)*(.127-.081*deep);
   vec2 offset=micro+swell*damp + ripple.xy*(.043+.089*deep);
   vec2 slope=mat2(rotation,-rotation.y,rotation.x)*offset;
   vec3 viewSlope=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
   normal=normalize(normal+viewSlope);
`

const shading = `
   if(reflective>.5){
     // Grazing reflections become stronger but also stretch vertically.
     // Use the sampled normal for both direct lights and the reflected view.
     float grazing=pow(clamp(1.-toEye.y,0.,1.),4.);
     vec2 jitter=vec2(-viewSlope.x*.087,(viewSlope.y-viewSlope.z)*.243);
     jitter*=.76+.51*grazing;
     vec2 uv=reflectUV()+jitter;
     float blur=clamp(scaleLod+(.95-deep)*2.79+.64*grain,.0,5.2);
     vec3 image=textureLod(puddle,uv,blur).rgb;
     if(quality>.5&&fine>.002){
        vec2 stepY=vec2(.0,.002+.009*(1.-deep));
        vec3 extra=textureLod(puddle,uv-stepY,blur).rgb+textureLod(puddle,uv+stepY,blur).rgb;
        image=mix(image,.5*extra,.39*fine);
     }
     float spec=(.061*damp+.277*deep+grazing*(.36*damp+.41*deep))*(1.-.35*lit);
     outgoingLight=mix(outgoingLight,min(image,vec3(9.)),min(.91,spec));
     outgoingLight+=ripple.z*water*(.038+.063*deep)*(min(image,vec3(1.6))+.61);
   }
   float beam=-at.x-lengthM*.43;
   float crossOffset=abs(at.z)-.351*widthM;
   float lateral=abs(crossOffset)/(.35+.232*max(beam,0.));
   float focus=1.-smoothstep(.23,1.42,lateral);
   float spread=1.-smoothstep(.27,3.1,lateral);
   float cone=smoothstep(.055,1.27,beam)/(1.+beam*beam*.029);
   vec3 lamps=lamp*cone*(.034*spread+.135*focus)*vec3(.72,.86,1.);
   float behind=at.x-lengthM*.443;
   float tailLight=smoothstep(.0,.52,behind)/(1.+behind*behind*.62);
   tailLight*=1.-smoothstep(.025,.43+max(0.,behind)*.26,abs(crossOffset));
   lamps+=tailLight*(lamp*.075+braking*.44)*vec3(1.,.019,.008);
   outgoingLight+=lamps*(.53+deep*.35+lit*1.05)*(.71+.56*grain)*(night+.16);
   outgoingLight+=vec3(1.,.71,.23)*reflectors*(lamp*cone*.94+.053);
   outgoingLight*=shadow();
`

const satin = `
   float radius=length(at.xz);
   float centreLight=1.-smoothstep(1.,7.,radius);
   vec2 fibre=texture2D(field,at.xz/5.4).xy-.5;
   vec3 base=outgoingLight*(.89+.21*centreLight+.043*fibre.x);
   if(reflective>.5){
     float cosV=normalize(cameraPosition-at).y;
     vec2 uv=reflectUV()+fibre*.0015;
     vec3 gloss=textureLod(puddle,uv,clamp(scaleLod+3.09,.6,5.)).rgb;
     base=mix(base,min(gloss,vec3(1.38)),.057+.084*pow(1.-clamp(cosV,0.,1.),4.));
   }
   // The curved wall starts tangent to the floor at radius 11 m.
   vec3 cove=mix(vec3(.09286,.09951,.10848),vec3(.0480,.0504,.0567),night);
   outgoingLight=mix(base,cove,smoothstep(6.3,11.,radius))*shadow();
`

export class Pavement {
  readonly material = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.018 })
  readonly surface: T.Mesh
  readonly mirror = new T.WebGLRenderTarget(4, 4, {
    type: T.UnsignedByteType,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  })
  private ground = new T.PlaneGeometry(circuit + 48, 13.26, circuit + 48, 1).rotateX(-Math.PI / 2)
  private studio = new T.PlaneGeometry(42, 42).rotateX(-Math.PI / 2)
  private floor = new T.MeshStandardMaterial({ roughness: 0.336, metalness: 0.036 })
  private camera = new T.PerspectiveCamera()
  private cache = new T.Vector3()
  private cut = new T.Plane()
  private clip = new T.Vector4()
  private corner = new T.Vector4()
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
    rotation: { value: new T.Vector2(1, 0) },
    speed: { value: 0 },
    quality: { value: 1 },
    scaleLod: { value: 0 },
    night: { value: 0 },
    reflective: { value: 0 },
  }
  private alive = true
  constructor(noise: T.Texture, anisotropy: number) {
    const u = this.u
    u.field.value = noise
    this.surface = new T.Mesh(this.ground, this.material)
    this.surface.receiveShadow = true
    this.surface.frustumCulled = false
    this.material.name = 'Wet asphalt'
    this.floor.name = 'Satin cyclorama floor'
    this.floor.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u)
      shader.vertexShader =
        'varying vec3 at;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        at=(modelMatrix*vec4(transformed,1.)).xyz;
      `,
        )
      shader.fragmentShader =
        shared +
        'uniform sampler2D field;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', satin + '\n#include <opaque_fragment>')
    }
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
        texture.anisotropy = Math.min(i === 0 ? 8 : 4, anisotropy)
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
       road=vec2(lane.x,transformed.z);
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
            float roughnessFactor=mix(.61+.32*grain,.155+.165*grain,damp);
            roughnessFactor=mix(roughnessFactor,.102+.06*grain,deep);
          `,
          )
          .replace('#include <normal_fragment_maps>', surfaceNormal)
          .replace('#include <opaque_fragment>', shading + '\n#include <opaque_fragment>')
    }
  }
  car(car: Car) {
    const v = this.u
    tyreGeometry(car, v.frontTyre.value, v.rearTyre.value)
    v.lengthM.value = car.length
    v.widthM.value = car.width
  }
  configure(p: RoadOptions) {
    const studio = p.route === 'studio'
    this.surface.geometry = studio ? this.studio : this.ground
    this.surface.material = studio ? this.floor : this.material
    this.floor.color.set(p.time === 'night' ? 0x393c43 : 0x55595f)
    this.u.amplitude.value = centre(p.route, circuit * 0.25) / (1 + 0.205 * Math.sin(Math.PI + 0.73))
    this.u.urban.value = +!naturalRoads.has(p.route)
    this.u.night.value = p.time === 'night' ? 1 : studio ? 0 : p.time === 'dawn' ? 0.54 : 0.071
    this.u.rain.value = +(p.weather === 'rain')
    this.u.water.value = p.wetness
    this.u.lamp.value = +p.lights
    this.u.reflective.value = +(p.wetness > 0.025 || studio)
  }
  step(d: Dynamics, low = false) {
    this.u.clock.value = d.time
    this.u.travel.value = d.s % circuit
    this.u.braking.value = +d.brake
    this.u.speed.value = d.speed
    this.u.quality.value = +!low
    this.u.rotation.value.set(Math.cos(d.heading), Math.sin(d.heading))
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
    const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
    if (type !== this.mirror.texture.type) {
      this.mirror.dispose()
      this.mirror.texture.type = type
    }
    // Supersampling one cropped tile must not exceed the device texture
    // limit. Keep the reflection aspect ratio intact if a cap is needed.
    const { width, height } = renderer.domElement
    const scale = Math.min(ratio, renderer.capabilities.maxTextureSize / Math.max(width, height, 1))
    const w = Math.max(16, Math.round(width * scale)),
      h = Math.max(16, Math.round(height * scale))
    if (w !== this.mirror.width || h !== this.mirror.height) this.mirror.setSize(w, h)
    this.u.scaleLod.value = Math.log2(h / 480)
    eye.updateMatrixWorld()
    const pos = eye.position
    mirror.position.set(pos.x, -pos.y, pos.z)
    eye.getWorldDirection(v)
    v.y = -v.y
    mirror.up.set(0, 1, 0).applyQuaternion(eye.quaternion)
    mirror.up.y *= -1
    mirror.lookAt(v.add(mirror.position))
    mirror.projectionMatrix.copy(eye.projectionMatrix)
    mirror.updateMatrixWorld()

    // Small overscan allows distorted reflections to reach the frame edges.
    // Clip against the ground to exclude basements and submerged terrain.
    const e = mirror.projectionMatrix.elements
    e[0] *= 0.94
    e[5] *= 0.94
    const plane = this.cut.setComponents(0, 1, 0, 0.002).applyMatrix4(mirror.matrixWorldInverse)
    const clip = this.clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const q = this.corner.set(
      (Math.sign(clip.x) + e[8]) / e[0],
      (Math.sign(clip.y) + e[9]) / e[5],
      -1,
      (1 + e[10]) / e[14],
    )
    const divisor = clip.dot(q)
    if (divisor > 1e-5) {
      clip.multiplyScalar(2 / divisor)
      e[2] = clip.x
      e[6] = clip.y
      e[10] = clip.z + 1
      e[14] = clip.w
    }
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    this.u.lookingGlass.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const before = renderer.getRenderTarget()
    const visible = this.visible
    this.visible = false
    try {
      renderer.setRenderTarget(this.mirror)
      renderer.render(scene, mirror)
    } finally {
      renderer.setRenderTarget(before)
      this.visible = visible
    }
  }
  releaseTarget() {
    this.mirror.dispose()
  }
  dispose() {
    this.alive = false
    this.ground.dispose()
    this.studio.dispose()
    this.material.dispose()
    this.floor.dispose()
    this.textures.forEach((t) => t.dispose())
    this.mirror.dispose()
  }
}
