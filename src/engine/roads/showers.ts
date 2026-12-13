import * as T from 'three'
import type { Car } from '../../studio/types'
import type { RoadOptions } from '../../studio/drive'
import axles from '../../data/axles.json'
import { noiseField } from './atmosphere'
import { circuit, type Dynamics } from './simulation'

// One 37.5 cm patch owns one impact at a time. The pavement samples this
// same function. The 256-cell texture repeats exactly four times per circuit,
// so drops, small rebounds and wave fronts keep their positions at the join.
export const dropSampling = `
  uniform sampler2D field;
  uniform float clock;
  const float cellsPerMetre = 8./3.;
  vec4 impact(vec2 cell,bool airborne){
    vec4 seed = texelFetch(field,ivec2(cell)&ivec2(255),0);
    float age = clock*(1.15+.54*seed.w)+seed.z;
    float cycle=floor(age)+(airborne && fract(age)>=.103?1.:0.);
    vec2 target = .26+.48*fract(seed.xy+cycle*vec2(.618034,.414214));
    return vec4(target,fract(age),seed.w);
  }
`

// Point lights are already in camera space. A drop catches a highlight near
// a street lamp or inside a headlight cone, and is much dimmer between lamps.
const atmosphere =
  dropSampling +
  `
  uniform vec3 ambientRain;
  uniform vec3 bodySize;
  uniform vec2 lamp;
  uniform float speed, intensity, quality;
  varying vec2 corner;
  varying vec4 tint;
  #if NUM_POINT_LIGHTS > 0
  struct PointLight {
    vec3 position;
    vec3 color;
    float distance;
    float decay;
  };
  uniform PointLight pointLights[NUM_POINT_LIGHTS];
  #endif
  vec3 scattering(vec3 p,vec3 mv) {
    vec3 lit = ambientRain;
    #if NUM_POINT_LIGHTS > 0
    for(int k=0; k<NUM_POINT_LIGHTS; k++) {
      if(k>=4)break;
      vec3 fromLamp=pointLights[k].position-mv;
      float d=dot(fromLamp,fromLamp);
      lit+=pointLights[k].color*max(0.,1./(d+3.)-.013)*.53;
    }
    #endif
    vec2 offset=vec2(abs(p.z)-bodySize.z*.35,p.y-bodySize.y*.415);
    float front=-p.x-bodySize.x*.405;
    float beam=max(.08,.26+.225*front);
    float head=lamp.x*smoothstep(.0,.4,front)/(1.+front*front*.047);
    float tail=lamp.y*smoothstep(0.,.47,p.x-bodySize.x*.37);
    lit+=vec3(.96,1.21,1.52)*head*max(0.,1.-dot(offset,offset)/(beam*beam));
    float rear=p.x-bodySize.x*.477;
    lit+=vec3(.71,.024,.012)*tail/(1.+rear*rear*1.66+dot(offset,offset)*5.);
    return min(lit,vec3(2.7));
  }

  // A thin ribbon aligned with the projected velocity. Expansion in view
  // space keeps the width stable for portrait, large and tiled photographs.
  vec4 ribbon(vec3 viewPos,vec3 velocity,float halfWidth){
    vec2 tangent=velocity.xy+viewPos.xy*velocity.z/max(.5,-viewPos.z);
    vec2 across=normalize(vec2(tangent.y,-tangent.x)+vec2(.00001,.0));
    vec3 q=viewPos+velocity*position.y;
    q.xy+=across*halfWidth*position.x;
    return projectionMatrix*vec4(q,1.);
  }
`

const rainfall =
  atmosphere +
  `
  uniform vec2 centre,rotation;
  uniform vec2 grid;
  uniform vec2 wind;
  void main(){
    corner=position.xy;
    mat2 yaw=mat2(rotation, -rotation.y, rotation.x);
    // Select a window of world-space cells in front of the lens. A shorter
    // draw range on small GPUs keeps the same near-camera rain density.
    vec2 forward=-vec2(viewMatrix[0].z,viewMatrix[2].z);
    vec2 focus=transpose(yaw)*(cameraPosition.xz+forward*grid.y);
    float id=float(gl_VertexID>>2);
    vec2 index=vec2(mod(id,grid.x),floor(id/grid.x));
    vec2 cell=floor((centre+focus)*cellsPerMetre)+(index-grid.x*.5);
    vec4 drop=impact(cell,true);
    vec2 ground=(cell+drop.xy)/cellsPerMetre-centre;
    float terminal=6.55*(1.15+.54*drop.w);
    float above=6.55*(1.-drop.z);
    vec2 drift=-above*wind/terminal;
    float density=1.;
    // A short splash replaces the drop on contact. Once it settles, the
    // next drop starts above the camera at a new position inside this patch.
    bool splash=drop.z<.103;
    if(splash){
      float age=drop.z*9.70874;
      vec2 scatter=(drop.xy-.5)*.45;
      drift=age*scatter;
      above=(.014+.051*drop.w)*4.*age*(1.-age);
      density=1.-age*age;
      terminal=(age-.5)*2.2;
    }
    vec2 plane=yaw*(ground+drift);
    vec3 p=vec3(plane.x,above,plane.y);
    vec3 mv=(modelViewMatrix*vec4(p,1.)).xyz;
    float depth=-mv.z;
    float roof=mix(.58,.95,1.-smoothstep(.2,.4,abs(p.x)/bodySize.x));
    bool under=abs(p.x)<bodySize.x*.49 && abs(p.z)<bodySize.z*.49 && p.y<bodySize.y*roof;
    vec2 lens=vec2(projectionMatrix[0].x,projectionMatrix[1].y);
    vec2 ndc=mv.xy*lens+mv.z*projectionMatrix[2].xy;
    bool outside=any(greaterThan(abs(ndc),vec2(depth+.2)+.24*lens));
    if(under||depth<.54||depth>22.||outside){
      gl_Position=vec4(0.,0.,-2.,1.);
      tint=vec4(0.);
      return;
    }
    float distance=length(ground-focus);
    float radiusM=(.5*grid.x-1.)/cellsPerMetre;
    float edge=1.-smoothstep(radiusM-2.5,radiusM,distance);
    float fade=smoothstep(.54,2.1,depth)*(1.-smoothstep(8.,22.,depth))*edge;
    float alpha=(.25+.30*drop.w)*fade*density*intensity;
    float radius=(.0016+.00084*depth)*(.73+.45*drop.w);
    vec2 air=yaw*wind;
    float shutter=.0082/(1.+abs(speed)*.029);
    if(splash){
      shutter=.004;
      radius*=1.42;
      alpha*=1.31;
    }
    vec3 trail=vec3(air.x+speed,-terminal,air.y)*shutter;
    vec3 velocity=mat3(modelViewMatrix)*trail;
    gl_Position=ribbon(mv,velocity,radius*(1.13-.13*quality));
    tint=vec4(scattering(p,mv),alpha*(1.06-.06*quality));
  }
`
const streak = `
  varying vec2 corner;
  varying vec4 tint;
  void main(){
    float x=1.-corner.x*corner.x;
    float fade=(1.-corner.y*corner.y)*(.83+.17*corner.y);
    gl_FragColor=vec4(tint.rgb,tint.a*x*x*fade);
  }
`

const tyreSpray =
  atmosphere +
  `
  uniform vec4 frontTyre,rearTyre;
  uniform float steer, lateral;
  uniform float film;
  varying vec4 mist;
  void main(){
    corner=position.xy;
    int i=gl_VertexID>>2;
    vec4 seed=texelFetch(field,ivec2(i&255,16+(i>>8)),0);
    float side=(i&1)==0?1.:-1.;
    bool front=(i&2)==0;
    bool trailing=front==(speed<.0);
    vec4 wheel=front?frontTyre:rearTyre;
    float power=smoothstep(1.2,25.,abs(speed));
    float fling=sign(speed);
    bool aerosol=(i&12)==0;
    float lifetime=(.172+.224*seed.z)*(trailing?1.12:.7);
    float t=fract(clock/lifetime+seed.x);
    float radius=wheel.w;
    float plume=(.095+.73*power)*(.31+seed.w);
    if(aerosol){
      // Stagger the plumes on each wheel. Even a small draw range has
      // particles at the contact point and throughout the wake.
      lifetime=trailing?.334:.211;
      float birth=float(i>>4)*.618034+float(i&3)*.253+.033*seed.x;
      t=fract(clock/lifetime+birth);
    }
    float drift=aerosol?.56+.132*seed.y:.31+.54*seed.y;
    float run=t*abs(speed)*lifetime*drift;
    float spread=(.108+.87*t*seed.z)*side+.141*(seed.y-.5);
    float z=side*wheel.z+spread*plume+side*.083;
    z+=run*(front?-.66*steer:-.079*lateral);
    float lift=.016+.023*seed.z+.43*t*(2.-t)*plume;
    float height=aerosol?lift:lift*1.55*(1.-t);
    vec3 p=vec3(wheel.x+fling*(radius*.66+run),height,z);
    vec3 mv=(modelViewMatrix*vec4(p,1.)).xyz;
    float alpha=film*(trailing?1.:.64)*(1.-t)*(1.-t);
    alpha*=smoothstep(.5,1.5,-mv.z)*smoothstep(1.,10.,abs(speed));
    vec3 lit=scattering(p,mv);
    float coverage=1.68-.68*quality;
    if(aerosol){
      float size=(.042+.45*t)*(.75+.75*seed.y)*(.51+power*.82)*(1.19-.19*quality);
      size=min(size,.136*max(.01,-mv.z));
      vec2 axis=modelViewMatrix[0].xy;
      vec2 offset=(corner*vec2(1.16,.88)+axis*dot(axis,corner)*.72)*size;
      // Height above the road at each billboard corner. The aerosol
      // thins out at the asphalt instead of being cut off by a hard edge.
      height+=dot(viewMatrix[1].xy,offset);
      mv.xy+=offset;
      gl_Position=projectionMatrix*vec4(mv,1.);
      tint=vec4(lit,alpha*.102*coverage);
    }else{
      vec3 streak=vec3(fling*.031*power,.014*(.37-t),side*.005*seed.z);
      float w=.0011+.00044*max(0.,-mv.z);
      gl_Position=ribbon(mv,mat3(modelViewMatrix)*streak,w*(.7+seed.w));
      tint=vec4(lit*1.28,alpha*.37*coverage);
    }
    mist=vec4(seed.xy,aerosol?1.:0.,height);
  }
`

const spray = `
  uniform sampler2D field;
  varying vec2 corner;
  varying vec4 mist;
  varying vec4 tint;
  void main(){
    float weight=max(0.,1.-dot(corner,corner));
    if(mist.z>.5){
      float noise=textureLod(field,mist.xy+corner*.034,0.).x;
      weight*=weight*(.25+noise*1.4)*smoothstep(.0,.048,mist.w);
    }
    gl_FragColor=vec4(tint.rgb,tint.a*weight);
  }
`

function particles(
  vertexShader: string,
  fragmentShader: string,
  u: Record<string, T.IUniform>,
  order: number,
  count: number,
) {
  // One static indexed batch keeps the GPU busy even on drivers that
  // internally turn each tiny instance into a separate submission.
  const geometry = new T.BufferGeometry()
  const quad = new Int8Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0])
  const positions = new Int8Array(count * 12)
  const indices = new Uint16Array(count * 6)
  for (let i = 0; i < count; i++) {
    positions.set(quad, i * 12)
    const n = 4 * i
    indices.set([n, n + 1, n + 2, n + 2, n + 1, n + 3], i * 6)
  }
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  const material = new T.ShaderMaterial({
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...u },
    vertexShader,
    fragmentShader,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    lights: true,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.renderOrder = order
  mesh.frustumCulled = false
  return mesh
}

type Axis = { front: number[]; rear: number[] }
// Both the contact shadow and the wheel wake use these measured axles.
// Uploaded cars without measurements use their bounding dimensions.
export function tyreGeometry(car: Car, front: T.Vector4, rear: T.Vector4) {
  const tyre = (axles as Record<string, Axis>)[car.id]
  if (tyre?.front && tyre.rear) {
    front.fromArray(tyre.front)
    rear.fromArray(tyre.rear)
  } else {
    front.set(-0.32 * car.length, car.height * 0.21, car.width * 0.394, car.height * 0.22)
    rear.copy(front).setX(0.312 * car.length)
  }
}

const rainColumns = 72
const tyreDrops = 928

export class Showers {
  readonly root = new T.Group()
  private u = {
    clock: { value: 0 },
    field: { value: null as T.Texture | null },
    centre: { value: new T.Vector2() },
    rotation: { value: new T.Vector2(1, 0) },
    wind: { value: new T.Vector2() },
    quality: { value: 1 },
    grid: { value: new T.Vector2() },
    ambientRain: { value: new T.Color() },
    lamp: { value: new T.Vector2() },
    bodySize: { value: new T.Vector3(4.69, 1.46, 1.92) },
    frontTyre: { value: new T.Vector4(-1.56, 0.333, 0.78, 0.333) },
    rearTyre: { value: new T.Vector4(1.305, 0.333, 0.807, 0.333) },
    speed: { value: 0 },
    steer: { value: 0 },
    lateral: { value: 0 },
    intensity: { value: 0 },
    film: { value: 0 },
  }
  private streaks = particles(rainfall, streak, this.u, 6, rainColumns * rainColumns)
  private spray = particles(tyreSpray, spray, this.u, 5, tyreDrops)
  private ownNoise: boolean
  private car?: Car

  constructor(noise?: T.Texture) {
    this.ownNoise = !noise
    this.u.field.value = noise ?? noiseField()
    this.root.name = 'showers'
    this.streaks.name = 'rainfall'
    this.spray.name = 'wheel-spray'
    this.root.visible = false
    this.root.add(this.streaks, this.spray)
  }

  step(d: Dynamics, p: RoadOptions, car?: Car, low = p.quality === 'low') {
    const wet = p.wetness
    const rain = p.weather === 'rain'
    this.spray.visible = wet > 0.18 && Math.abs(d.speed) > 1
    this.streaks.visible = rain
    this.root.visible = p.route !== 'studio' && (rain || this.spray.visible)
    if (!this.root.visible) return
    const u = this.u
    if (car && car !== this.car) {
      this.car = car
      u.bodySize.value.set(car.length, car.height, car.width)
      tyreGeometry(car, u.frontTyre.value, u.rearTyre.value)
    }
    const grid = u.grid.value
    if (low) grid.set(48, 6.74)
    else grid.set(rainColumns, 10.64)
    this.streaks.geometry.setDrawRange(0, grid.x * grid.x * 6)
    this.spray.geometry.setDrawRange(0, (low ? 320 : tyreDrops) * 6)
    u.quality.value = +!low
    u.clock.value = d.time
    u.speed.value = d.speed
    u.steer.value = d.steer
    u.lateral.value = d.lateralG
    u.centre.value.set(-(d.s % circuit), d.offset)
    u.rotation.value.set(Math.cos(d.heading), Math.sin(d.heading))
    u.wind.value.set(0.65 + 0.34 * Math.sin(0.55 * d.time), -0.29 + 0.24 * Math.cos(0.77 * d.time))
    u.intensity.value = 0.46 + 0.54 * wet
    u.film.value = T.MathUtils.smoothstep(wet, 0.16, 0.9)
    u.lamp.value.set(+p.lights, d.brake ? 2 : +p.lights)
    const night = p.time === 'night'
    u.ambientRain.value.set(night ? 0x889fcd : p.time === 'dawn' ? 0xe6c7ae : 0xd3dee8)
    u.ambientRain.value.multiplyScalar(0.73 + 0.27 * p.intensity)
  }

  dispose() {
    if (this.ownNoise) this.u.field.value?.dispose()
    for (const effect of [this.streaks, this.spray]) {
      effect.geometry.dispose()
      effect.material.dispose()
    }
    this.root.clear()
  }
}
