import * as T from 'three'
import { type RoadOptions } from '../../studio/drive'
import { type Dynamics } from './simulation'
import type { Tile } from '../tiles'

// All lighting, reflections and bloom remain scene-linear up to this pass.
// The centre of zoom blur is the perspective vanishing point of the road.
export class Film {
  private scene = new T.Scene()
  private eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private target: T.WebGLRenderTarget
  private pass: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private focus = new T.Vector3()
  private supportsMSAA: boolean
  private u = {
    frame: { value: null as T.Texture | null },
    depthImage: { value: null as T.Texture | null },
    lensData: { value: new T.Vector4() },
    source: { value: new T.Vector2() },
    screen: { value: new T.Vector4(0, 0, 1, 1) },
    speed: { value: 0 },
    night: { value: 0 },
    bloom: { value: 0 },
    high: { value: 1 },
  }
  constructor(float: boolean, multisample: boolean) {
    this.supportsMSAA = multisample
    this.target = new T.WebGLRenderTarget(8, 8, {
      type: float ? T.HalfFloatType : T.UnsignedByteType,
      minFilter: T.LinearMipmapLinearFilter,
      generateMipmaps: true,
      samples: multisample ? 4 : 0,
    })
    this.u.frame.value = this.target.texture
    this.target.depthTexture = new T.DepthTexture(8, 8, T.UnsignedIntType)
    this.u.depthImage.value = this.target.depthTexture
    this.pass = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: this.u,
        depthWrite: false,
        depthTest: false,
        vertexShader: `varying vec2 coord;
        void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `
        uniform sampler2D frame;
        uniform highp sampler2D depthImage;
        uniform vec4 lensData;
        uniform vec2 source;
        uniform vec4 screen;
        uniform float night, speed, bloom, high;
        varying vec2 coord;
        vec3 glow(float radius){
          vec3 c=textureLod(frame,coord,radius).rgb;
          float bright=max(max(c.r,c.g),c.b);
          return c*smoothstep(.48,1.88,bright);
        }
        // Directional subpixel filter on GPUs without a multisampled HDR buffer.
        // Compare compressed luminance so shop lights do not bleed into the wrap.
        float roadLuma(vec3 c){
          float y=max(0.,dot(c,vec3(.213,.715,.072)));
          return sqrt(y/(1.+y));
        }
        vec3 smoothEdge(vec3 center){
          vec2 px=1./vec2(textureSize(frame,0));
          float nw=roadLuma(textureLod(frame,coord+vec2(-1.,1.)*px,0.).rgb);
          float ne=roadLuma(textureLod(frame,coord+vec2(1.,1.)*px,0.).rgb);
          float sw=roadLuma(textureLod(frame,coord+vec2(-1.,-1.)*px,0.).rgb);
          float se=roadLuma(textureLod(frame,coord+vec2(1.,-1.)*px,0.).rgb);
          float m=roadLuma(center);
          float lo=min(m,min(min(nw,ne),min(sw,se)));
          float hi=max(m,max(max(nw,ne),max(sw,se)));
          if(hi-lo<max(.045,hi*.127))return center;
          vec2 tangent=vec2(sw+se-nw-ne,nw+sw-ne-se);
          vec2 span=px*clamp(tangent/(min(abs(tangent.x),abs(tangent.y))+
               max((nw+ne+sw+se)*.039,.014)),vec2(-5.),vec2(5.));
          vec3 a=.5*(textureLod(frame,coord-span/6.,0.).rgb+textureLod(frame,coord+span/6.,0.).rgb);
          vec3 b=a*.5+.25*(textureLod(frame,coord-span/2.,0.).rgb+textureLod(frame,coord+span/2.,0.).rgb);
          float y=roadLuma(b);
          return mix(center,y<lo||y>hi?a:b,.84);
        }
        // Keep the entire body and close ground plane sharp. Depth is from the
        // actual visibility pass, including trees, lamps and moving traffic.
        float defocus(){
          float z=textureLod(depthImage,coord,0.).r;
          float nf=lensData.x*lensData.y;
          float metres=nf/(lensData.y-z*(lensData.y-lensData.x));
          return lensData.w*smoothstep(lensData.z,lensData.z+6.,metres);
        }
        vec3 aperture(float size){
          float level=max(.0,log2(max(1.,size))-.55);
          vec3 b=textureLod(frame,coord,level).rgb*2.;
          for(int j=0;j<6;j++){
            float a=float(j)*1.04719755+.31;
            vec2 apertureUV=coord+vec2(cos(a),sin(a))*size*.53/vec2(textureSize(frame,0));
            b+=textureLod(frame,apertureUV,level).rgb;
          }
          return b*.125;
        }
        void main(){
          vec2 rel=screen.xy+coord*screen.zw-.5;
          float radial=dot(rel,rel);
          vec3 col=textureLod(frame,coord,0.).rgb;
          #ifdef FILTER_EDGES
            col=smoothEdge(col);
          #endif
          if(lensData.w>.1){
            float blur=defocus();
            if(blur>.35)col=mix(col,aperture(blur),smoothstep(.35,1.4,blur));
          }
          if(speed>0.){
            float edge=smoothstep(.071,.32,radial);
            vec2 drift=clamp((coord-source)*.019,vec2(-.012),vec2(.012))*speed*edge;
            if(edge>.001){
              vec3 sum=col;
              for(int i=1;i<=4;i++)sum+=textureLod(frame,coord+drift*float(i)*.25,0.).rgb;
              col=sum*.2;
            }
          }
          vec3 veil=glow(2.8)*.32+glow(4.37)*.54+glow(5.77)*.44;
          if(high>.5)veil+=glow(6.72)*.31;
          col+=veil*bloom;
          col*=1.-.45*radial;
          col*=mix(vec3(1.),vec3(1.018,1.,1.038),night);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5;
          gl_FragColor.rgb+=grain*.005;
        }`,
      }),
    )
    this.scene.add(this.pass)
  }
  render(
    renderer: T.WebGLRenderer,
    world: T.Scene,
    camera: T.PerspectiveCamera,
    env: RoadOptions,
    d: Dynamics,
    carLength: number,
    tile?: Tile,
  ) {
    const { width, height } = renderer.domElement
    if (tile)
      this.u.screen.value.set(
        tile.x / tile.fullWidth,
        1 - (tile.y + tile.height) / tile.fullHeight,
        tile.width / tile.fullWidth,
        tile.height / tile.fullHeight,
      )
    else this.u.screen.value.set(0, 0, 1, 1)
    const eye = camera.position
    const focus = Math.hypot(eye.x, eye.y - 0.72, eye.z) + carLength * 0.56
    const blur = Math.min(34, (tile?.fullHeight ?? height) * 0.014 * env.backgroundBlur)
    this.u.lensData.value.set(camera.near, camera.far, focus, blur)
    // 4× RGBA16F + depth can exceed the entire memory budget on a 4K capture.
    const count = this.supportsMSAA && env.quality !== 'low' && width * height <= 3350000 ? 4 : 0
    if (count !== this.target.samples) {
      this.target.dispose()
      this.target.samples = count
    }
    const material = this.pass.material
    if (!count !== !!material.defines.FILTER_EDGES) {
      if (count) delete material.defines.FILTER_EDGES
      else material.defines.FILTER_EDGES = 1
      material.needsUpdate = true
    }
    if (this.target.width !== width || this.target.height !== height) this.target.setSize(width, height)
    this.u.night.value = +(env.time === 'night')
    this.u.bloom.value = env.time === 'night' ? 0.158 : 0.052
    this.u.high.value = +(env.quality !== 'low')
    this.u.speed.value = env.paused ? 0 : Math.min(Math.abs(d.speed) / 30, 1.2)
    this.focus.set(-180, 1, 0).project(camera)
    this.u.source.value.set(this.focus.x * 0.5 + 0.5, this.focus.y * 0.5 + 0.5)
    renderer.setRenderTarget(this.target)
    renderer.render(world, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.eye)
  }
  dispose() {
    this.target.dispose()
    this.pass.material.dispose()
    this.pass.geometry.dispose()
  }
}

export class Showers {
  private u = {
    seconds: { value: 0 },
    travel: { value: 0 },
    speed: { value: 0 },
    rain: { value: 0 },
    night: { value: 0 },
  }
  private streaks: T.LineSegments<T.BufferGeometry, T.ShaderMaterial>
  private spray: T.Points<T.BufferGeometry, T.ShaderMaterial>
  root = new T.Group()
  constructor() {
    const u = this.u
    const lines = new T.BufferGeometry(),
      dew = new T.BufferGeometry()
    const data = [],
      dots = []
    let seed = 3414
    const rand = () => {
      seed = (1664525 * seed + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 4200; i++) {
      const x = rand() * 38,
        y = rand() * 11,
        z = rand() * 20
      data.push(x, y, z, x, y, z)
    }
    for (let i = 0; i < 370; i++) dots.push(rand(), rand(), rand())
    lines.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    dew.setAttribute('position', new T.Float32BufferAttribute(dots, 3))
    const common = {
      uniforms: u,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }
    this.streaks = new T.LineSegments(
      lines,
      new T.ShaderMaterial({
        ...common,
        vertexShader: `
        uniform float seconds,travel,speed;
        varying float fade;
        void main(){
          vec3 p=position;
          float h=fract(p.z*92.015+p.x);
          float t=float(gl_VertexID % 2);
          p.y=mod(p.y-seconds*(9.+h*5.),11.);
          p.x=mod(p.x+travel+seconds*.41,38.)-19.;
          p.z-=10.;
          p+=t*vec3(-speed*.008,.126,.009);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          fade= (.13+h*.18)*(1.-t*.77)*smoothstep(.8,2.3,-mv.z)*(1.-smoothstep(10.,21.,-mv.z));
          gl_Position=projectionMatrix*mv;
        }`,
        fragmentShader: `
        varying float fade;
        uniform float rain,night;
        void main(){gl_FragColor=vec4(vec3(.63,.73,1.),rain*fade*mix(.65,.36,night));}
      `,
      }),
    )
    this.spray = new T.Points(
      dew,
      new T.ShaderMaterial({
        ...common,
        vertexShader: `
        uniform float seconds,speed;
        varying float mist;
        void main(){
          float t=fract(seconds*1.3+position.x);
          float edge=position.y>.5?1.:-1.;
          vec3 p=vec3((1.68+t*3.8)*sign(speed),.05+sin(t*2.75)*position.z*.39,edge*(.76+position.z*t*.83));
          vec4 mv=modelViewMatrix*vec4(p,1.);
          mist=(1.-t)*smoothstep(3.,21.,abs(speed));
          gl_PointSize=min(145.,(70.+165.*t)/max(.5,-mv.z));
          gl_Position=projectionMatrix*mv;
        }`,
        fragmentShader: `
        uniform float rain,night;
        varying float mist;
        void main(){
          float w=1.-smoothstep(.0,.49,length(gl_PointCoord-.5));
          gl_FragColor=vec4(mix(vec3(.65,.76,.85),vec3(.74,.28,.35),night),rain*mist*w*.055);
        }`,
      }),
    )
    this.streaks.frustumCulled = this.spray.frustumCulled = false
    this.streaks.renderOrder = 6
    this.spray.renderOrder = 5
    this.root.add(this.streaks, this.spray)
  }
  step(d: Dynamics, env: RoadOptions) {
    this.root.visible = env.weather === 'rain'
    this.u.night.value = +(env.time === 'night')
    this.u.seconds.value = d.time
    this.u.travel.value = d.roll
    this.u.speed.value = d.speed
    this.u.rain.value = 0.47 + 0.53 * env.wetness
  }
  dispose() {
    for (const m of [this.streaks, this.spray]) {
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}
