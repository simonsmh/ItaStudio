import * as T from 'three'
import { centre, circuit, type Dynamics, naturalRoads } from './simulation'
import { dropSampling, tyreGeometry } from './showers'
import { studioFloor } from './studioRig'
import { surfaceId } from './venueFloor'
import { waterField } from './roadWater'
import type { RoadOptions } from '../../studio/drive'
import type { Car } from '../../studio/types'

// Coprime repeats close the rotated pavement texture only after a full lap.
const asphaltBasis = 'const mat2 stoneAxes=mat2(191.,19.,19.,-191.);'

const vertex = `
 ${asphaltBasis}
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
  waterField +
  `
 ${asphaltBasis}
 uniform float lamp, rain, braking, urban, quality, speed, turn, venue;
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
    vec2 local=fract(cell);
    vec2 d=local-hit.xy;
    float r=length(d);
    float age=hit.z;
    float radius=(.252+.171*hit.w)*sqrt(age);
    float narrow=.021+.008*hit.w;
    float width=narrow+min(.067,footprint*1.13);
    float phase=(r-radius)/width;
    float crest=1.-smoothstep(0.,1.,abs(phase));
    float back=1.-smoothstep(0.,1.14,abs(phase+1.42));
    float echo=1.-smoothstep(0.,1.21,abs(phase+2.95));
    float life=smoothstep(.002,.031,age)*(1.-smoothstep(.11,.38+.19*hit.w,age));
    vec2 margin=min(local,1.-local);
    life*=smoothstep(.0,.066,min(margin.x,margin.y))*(.54+.46*hit.w);
    // Opposite slopes deflect the reflected light in opposite directions.
    // Their small catchlights survive even where those slopes cancel out.
    float energy=life*sqrt(narrow/width);
    float rise=(crest-.72*back+.26*echo)*energy;
    return vec3(d*rise/max(.009,r),(crest+.29*back+.1*echo)*energy);
 }
`

const markings = `
   vec2 p=lane;
   float edge=abs(p.y);
   // All longitudinal wavelengths divide 384 m exactly.
   vec3 bed,depressions;
   float rubber;
   float pool=pooling(p,bed,depressions,rubber);
   vec3 grains=texture2D(field,p/vec2(6.,8.)+vec2(0.,p.x*5./384.)).rgb;
   // Move the three PBR maps together so individual stones don't recur in
   // a conspicuous ladder every two metres down a straight stretch.
   vec2 roadUv=vMapUv+(bed.rg-.5)*.112;
   diffuseColor*=texture2D(map,roadUv);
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
   bool sealed=venue>.5&&venue<2.5;
   bool stone=venue>1.5&&sealed;
   float lit=venue>.5?0.:clamp(max(white,amber)+reflectors,0.,1.);
   float grain=texture2D(roughnessMap,roadUv).r;
   vec3 asphalt=diffuseColor.rgb*(.415+.14*grains.b+.18*pits)*(1.-.072*rubber);
   float erosion=mix(.76,1.,smoothstep(.08,.51,grains.b))*mix(.87,1.,grain);
   vec3 line=mix(vec3(.53,.53,.51),vec3(.94,.52,.07),clamp(amber+reflectors,0.,1.));
   diffuseColor.rgb=mix(asphalt,line,lit*erosion*(.67+.24*grain));
   if(sealed){
     // Stone slabs meet under the display cars. Garage epoxy has only
     // narrow expansion cuts. World units keep the joints still at speed.
     vec2 tileSize=stone?vec2(2.4,1.2):vec2(8.,6.);
     vec2 cell=p/tileSize+vec2(.5);
     vec2 seam=(.5-abs(fract(cell)-.5))*tileSize;
     float aa=max(.0005,max(fwidth(p.x),fwidth(p.y))*.6);
     float joint=(1.-smoothstep(.003-aa,.003+aa,min(seam.x,seam.y)))*min(1.,.011/aa);
     float vein=sin(3.14159*(p.x/4.+p.y*.71)+bed.b*8.+grains.x*.21+.45*depressions.b);
     float stratum=.955+.12*(bed.r-.5)+.086*grain-.052*smoothstep(.84,.999,vein);
     vec3 terrazzo=vec3(.492,.470,.436)*stratum;
     vec3 epoxy=vec3(.158,.179,.215)*(.83+.17*bed.b+.18*grain+.094*grains.r);
     diffuseColor.rgb=(stone?terrazzo:epoxy)*(1.-joint*.34);
   }

   // Separate the dark capillary film from deeper pools. A passing tyre
   // displaces the film and leaves two short tracks that gradually refill.
   float rush=smoothstep(1.,32.,abs(speed));
   vec4 axle=speed>=0.?rearTyre:frontTyre;
   float trail=sign(speed)*(at.x-axle.x);
   float wake=smoothstep(.0,.21,trail)*(1.-smoothstep(.25,3.4+4.8*rush,trail));
   wake*=smoothstep(1.,13.,abs(speed));
   float pathZ=at.z-.5*turn*(at.x*at.x-axle.x*axle.x);
   float channel=abs(pathZ)-axle.z;
   float track=abs(channel)+.018*(grains.r-.5);
   float drain=(1.-smoothstep(.057,.157,track))*wake;
   float bank=(1.-smoothstep(.0,.054,abs(track-.146)))*wake*pool;
   float rim=4.*pool*(1.-pool);
   float fill=clamp(pool+rim*(grains.g-.5)*.13,0.,1.);
   float deep=water*(.095+.905*fill)*(1.-drain*.63);
   float damp=water*(.735+.22*grains.g-.24*drain);
   diffuseColor.rgb*=1.-.37*damp-.25*deep-.042*water*rim;

   vec3 toEye=normalize(cameraPosition-at);
   float footprint=max(fwidth(road.x),fwidth(road.y));
   float fine=1.-smoothstep(.016,.093,footprint);
   vec3 ripple=vec3(0.);
   if(rain>.5&&fine>.001&&water>.001) {
     ripple=wave(road,footprint);
     if(quality>.5&&footprint<.037&&rush<.92){
       vec3 fineDrop=wave(2.*vec2(-road.y,road.x)+vec2(2.73,11.1),2.*footprint);
       float weight=.46*(1.-smoothstep(.005,.037,footprint))*(1.-smoothstep(.42,.92,rush));
       ripple+=vec3(fineDrop.y,-fineDrop.x,fineDrop.z)*weight;
     }
     vec2 cover=abs(at.xz)-vec2(lengthM,widthM)*.46;
     ripple*=fine*smoothstep(.01,.25,water)*smoothstep(-.035,.14,max(cover.x,cover.y));
     ripple*=(.31+.69*pool)*(1.-.72*drain)*(1.-.60*rush);
   }
`

const surfaceNormal = `
   vec2 relief=texture2D(normalMap,roadUv).xy*2.-1.;
   // Match the oblique UV basis used for the PBR maps.
   vec2 micro=stoneAxes*relief*(.52-.168*damp-.281*deep)/length(stoneAxes[0]);
   vec2 swell=(depressions.gb-.5)*.019+(grains.rg-.5)*(.094-.063*deep);
   vec2 offset=micro+swell*damp+ripple.xy*(.052+.116*deep);
   if(sealed)offset=micro*(stone?.017:.079)+.0017*(bed.rg-.5);
   vec2 slope=mat2(rotation,-rotation.y,rotation.x)*offset;
   slope.y+=sign(channel*pathZ)*bank*water*.047;
   vec3 viewSlope=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
   normal=normalize(normal+viewSlope);
`

const shading = `
   if(reflective>.5){
     // Grazing reflections become stronger but also stretch vertically.
     // Use the sampled normal for both direct lights and the reflected view.
     float grazing=pow(clamp(1.-toEye.y,0.,1.),5.);
     // Deflect the mirror ray in world space, including its vertical
     // component. This keeps ripples aligned when orbiting or changing FOV.
     vec2 tilt=slope*(.061-.039*rush)*(.67+.33*fine);
     vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
     vec3 eyeRay=cameraPosition-at;
     vec3 delta=2.*(n*dot(n,eyeRay)-vec3(0.,eyeRay.y,0.));
     vec4 samplePos=lookingGlass*vec4(at+delta,1.);
     vec2 uv=samplePos.xy/max(.0001,samplePos.w)*.5+.5;
     vec2 margin=min(uv,1.-uv);
     float inFrame=smoothstep(.0,.023,min(margin.x,margin.y));
     // At speed the fast-moving edge between shallow and deep water
     // sweeps through the shutter. Soften only this reflection, not the car.
     float film=mix(deep,water*(.51-.21*drain),.21*rush);
     float blur=clamp(scaleLod+(1.-film)*3.07+.39*grain+.77*(1.-fine)+1.16*rush,.0,5.2);
     if(sealed)blur=clamp(scaleLod+(stone?.72:2.41)+.38*grain+.34*rush,.0,4.1);
     vec3 image=textureLod(puddle,uv,blur).rgb;
     if(quality>.5&&fine>.002&&!sealed){
        vec2 stepY=vec2(.0,.0013+(.009+.008*grazing)*(1.-deep));
        vec3 extra=textureLod(puddle,uv-stepY,blur).rgb+textureLod(puddle,uv+stepY,blur).rgb;
        image=mix(image,.5*extra,.39*fine);
     }
     float spec=(.058*damp+.308*film+grazing*(.44*damp+.44*film))*(1.-.31*lit);
     if(sealed)spec=(stone?.147:.074)+(stone?.45:.295)*grazing;
     float peak=max(image.x,max(image.y,image.z));
     image/=1.+.116*max(0.,peak-4.);
     outgoingLight=mix(outgoingLight,image,inFrame*min(.93,spec));
     outgoingLight+=ripple.z*water*inFrame*(.07+.096*deep)*(min(image,vec3(1.1))+vec3(.17,.24,.32));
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
   float pool=1.-smoothstep(.65,5.9,radius);
   vec2 fibre=texture2D(field,at.xz/5.4).xy-.5;
   // Retain the received shadows and coloured spill. Specular light is
   // already in the planar mirror, so do not add a second point highlight.
   vec3 floorDiffuse=clamp(totalDiffuse,studioBase*.24,studioBase*1.71);
   vec3 pigment=mix(studioBase,floorDiffuse,.54)*(1.+.118*pool+.022*fibre.x);
   if(reflective>.5 && radius<8.1){
     float grazing=1.-clamp(normalize(cameraPosition-at).y,0.,1.);
     float spread=(.002+.009*smoothstep(1.2,5.9,radius))*roughness/.38;
     vec2 uv=reflectUV()+fibre*spread*.21;
     // A narrow contact reflection spreads out away from the wheels.
     // The mip footprint scales with capture resolution, including exports.
     float lod=clamp(scaleLod+log2(400.*spread),0.,7.);
     vec2 d=vec2(0.,spread*.7);
     vec3 bounce=textureLod(puddle,uv,lod).rgb*.5;
     bounce+=(textureLod(puddle,uv+d,lod).rgb+textureLod(puddle,uv-d,lod).rgb)*.25;
     float weight=polish*(.105+.065*polish+(.34+.18*polish)*pow4(grazing));
     pigment=mix(pigment,bounce/(1.+.6*bounce),weight*(1.-smoothstep(3.2,8.1,radius)));
   }
   // The curved wall starts tangent to the floor at radius 11 m.
   outgoingLight=mix(pigment*shadow(),studioCove,smoothstep(6.3,11.,radius));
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
  private floor = new T.MeshStandardMaterial({ roughness: 0.39, metalness: 0 })
  private floorControls = {
    studioBase: { value: new T.Vector3() },
    studioCove: { value: new T.Vector3() },
    polish: { value: 0 },
  }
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
    venue: { value: 0 },
    rotation: { value: new T.Vector2(1, 0) },
    speed: { value: 0 },
    turn: { value: 0 },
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
      Object.assign(shader.uniforms, u, this.floorControls)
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
        'uniform sampler2D field; uniform vec3 studioCove, studioBase; uniform float polish;\n' +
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
       vMapUv=stoneAxes*(lane/384.);
       vNormalMapUv=vMapUv;
       vRoughnessMapUv=vMapUv;
      `,
        )
      shader.fragmentShader =
        definitions +
        shader.fragmentShader
          .replace('#include <map_fragment>', markings)
          .replace(
            '#include <roughnessmap_fragment>',
            `
            float roughnessFactor=mix(.61+.32*grain,.207+.172*grain,damp);
            roughnessFactor=mix(roughnessFactor,.082+.059*grain,deep);
            roughnessFactor+=water*(.038*rim+.035*ripple.z+.044*bank+.035*rush);
            if(sealed)roughnessFactor=(stone?.176:.296)+grain*.051;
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
    if (studio) {
      const { reflect, roughness, cove, base } = studioFloor(p.studio, p.time === 'night')
      this.floor.color.fromArray(base).multiplyScalar(p.time === 'night' ? 1.35 : 0.78)
      this.floor.roughness = roughness
      this.floorControls.studioCove.value.fromArray(cove)
      this.floorControls.studioBase.value.fromArray(base)
      this.floorControls.polish.value = reflect
    }
    this.u.amplitude.value = centre(p.route, circuit * 0.25) / (1 + 0.205 * Math.sin(Math.PI + 0.73))
    this.u.venue.value = surfaceId(p.route)
    this.u.urban.value = +(!naturalRoads.has(p.route) && !this.u.venue.value)
    this.u.night.value = p.time === 'night' ? 1 : studio ? 0 : p.time === 'dawn' ? 0.54 : 0.071
    this.u.rain.value = +(p.weather === 'rain')
    this.u.water.value = p.wetness
    this.u.lamp.value = +p.lights
    this.u.reflective.value = +(studio
      ? this.floorControls.polish.value > 0
      : p.wetness > 0.025 || p.route === 'garage' || p.route === 'showroom')
  }
  step(d: Dynamics, low = false) {
    this.u.clock.value = d.time
    this.u.travel.value = d.s % circuit
    this.u.braking.value = +d.brake
    this.u.speed.value = d.speed
    this.u.turn.value = Math.tan(d.steer) / d.wheelbase
    this.u.quality.value = +!low
    const heading = d.heading
    this.u.rotation.value.set(Math.cos(heading), Math.sin(heading))
  }
  get reflective() {
    return !!this.u.reflective.value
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
