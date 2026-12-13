import * as T from 'three'
import { detailed } from '../../studio/graphics'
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
    edgeMix: { value: 0.84 },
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
        uniform float night, speed, bloom, high, edgeMix;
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
          return mix(center,y<lo||y>hi?a:b,edgeMix);
        }
        // Keep the entire body and close ground plane sharp. Depth is from the
        // actual visibility pass, including trees, lamps and moving traffic.
        // Use the visibility depth at the centre of a real framebuffer
        // pixel. Linear depth filtering can put an imaginary surface a few
        // metres behind an otherwise sharp windscreen.
        float metresAt(vec2 uv){
          ivec2 dims=textureSize(depthImage,0);
          float z=texelFetch(depthImage,clamp(ivec2(uv*vec2(dims)),ivec2(0),dims-1),0).r;
          return (lensData.x*lensData.y)/(lensData.y-z*(lensData.y-lensData.x));
        }
        float defocus(vec2 uv){
          // Circle of confusion is linear in reciprocal depth. Ease the
          // in-focus region and reach a stable radius for the skyline.
          float coc=1.-lensData.z/max(.01,metresAt(uv));
          return lensData.w*smoothstep(.0,.78,coc);
        }
        vec3 aperture(float size, vec3 center){
          float level=max(.0,log2(max(1.,size))-.65);
          vec2 r=size*.57/vec2(textureSize(frame,0));
          vec3 b=vec3(0.);
          float total=0.;
          for(int j=0;j<8;j++){
            float a=float(j)*.78539816+.31;
            vec2 dir=vec2(cos(a),sin(a))*r;
            // Reject samples on the in-focus car, including a margin for
            // the mip footprint. Only gather light on the background side.
            float w=smoothstep(.05,.69,defocus(coord+dir*1.45)/size);
            b+=w*textureLod(frame,coord+dir,level).rgb;
            total+=w;
          }
          float level0=level*smoothstep(5.,8.,total);
          return (b+2.*(level0>.0?textureLod(frame,coord,level0).rgb:center))/(total+2.);
        }
        void main(){
          vec2 rel=screen.xy+coord*screen.zw-.5;
          float radial=dot(rel,rel);
          vec3 col=textureLod(frame,coord,0.).rgb;
          #ifdef FILTER_EDGES
            col=smoothEdge(col);
          #endif
          if(lensData.w>.1){
            float blur=defocus(coord);
            if(blur>.35)col=mix(col,aperture(blur,col),smoothstep(.35,1.4,blur));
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
    economical = false,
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
    const blur = env.clarity ? 0 : Math.min(34, (tile?.fullHeight ?? height) * 0.011 * env.backgroundBlur)
    this.u.lensData.value.set(camera.near, camera.far, focus, blur)
    // A resolved multisample depth attachment represents an implementation-
    // selected sample. Use per-pixel depth and directional AA for the lens
    // pass. Also avoid the 4x HDR allocation on large capture buffers.
    const count =
      this.supportsMSAA && !economical && env.quality !== 'low' && width * height <= 3350000 && blur <= 0.1
        ? 4
        : 0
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
    this.u.bloom.value = env.route === 'studio' ? 0.022 : env.time === 'night' ? 0.136 : 0.044
    this.u.high.value = +(!economical && env.quality !== 'low')
    this.u.edgeMix.value = detailed(env.quality) && !economical ? 0.52 : 0.84
    this.u.speed.value = env.paused || env.clarity ? 0 : Math.min(Math.abs(d.speed) / 30, 1.2)
    this.focus.set(-180, 1, 0).project(camera)
    this.u.source.value.set(this.focus.x * 0.5 + 0.5, this.focus.y * 0.5 + 0.5)
    renderer.setRenderTarget(this.target)
    renderer.render(world, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.eye)
  }
  releaseTarget() {
    this.target.dispose()
  }
  dispose() {
    this.releaseTarget()
    this.pass.material.dispose()
    this.pass.geometry.dispose()
  }
}
