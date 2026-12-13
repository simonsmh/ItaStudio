import * as T from 'three'
import { detailed } from '../../studio/graphics'
import { type RoadOptions } from '../../studio/drive'
import { type Dynamics } from './simulation'
import type { Tile } from '../tiles'
import { isMultiSample } from '../photoFrame'
import type { Vehicle } from '../surfaces'
import { gradeFloats, writeGrade } from './grading'
import { gradeShader } from './gradeShader'
import { BackgroundLens } from './bokeh'
import { shutterFloats, writeShutter } from './shutter'
import { aperturePixels, focusDistance } from './optics'
import { opticalBlur, effectiveFocal } from './exposure'

// All lighting, reflections and bloom remain scene-linear up to this pass.
// Motion is exposed before the subject and weather pass in BackgroundLens.
export class Film {
  private scene = new T.Scene()
  private eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private target: T.WebGLRenderTarget
  private pass: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private readonly shutter = new Float32Array(shutterFloats)
  private supportsMSAA: boolean
  private lens: BackgroundLens
  private u = {
    frame: { value: null as T.Texture | null },
    screen: { value: new T.Vector4(0, 0, 1, 1) },
    gradeBlock: { value: new Float32Array(gradeFloats) },
    gradeFrame: { value: new T.Vector4() },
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
    this.lens = new BackgroundLens(this.target)
    this.pass = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: this.u,
        depthWrite: false,
        depthTest: false,
        vertexShader: `varying vec2 coord;
        void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `
        ${gradeShader}
        uniform sampler2D frame;
        uniform vec4 screen;
        uniform float night, bloom, high, edgeMix;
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
        void main(){
          vec2 rel=screen.xy+coord*screen.zw-.5;
          float radial=dot(rel,rel);
          vec3 col=textureLod(frame,coord,0.).rgb;
          #ifdef FILTER_EDGES
            col=smoothEdge(col);
          #endif
          vec3 veil=glow(2.8)*.32+glow(4.37)*.54+glow(5.77)*.44;
          if(high>.5)veil+=glow(6.72)*.31;
          col+=veil*bloom;
          col*=1.-.45*radial;
          col*=mix(vec3(1.),vec3(1.018,1.,1.038),night);
          if(gradeBlock[0].x>0.) col=negativeResponse(col);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          if(gradeBlock[4].z>0.) gl_FragColor.rgb=positiveResponse(gl_FragColor.rgb);
          else if(gradeBlock[4].w==0.) {
            float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5;
            gl_FragColor.rgb+=grain*.005;
          }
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
    vehicle: Vehicle,
    weather: T.Object3D,
    tile?: Tile,
    economical = false,
    editingDecal = false,
  ) {
    const { width, height } = renderer.domElement
    writeGrade(this.u.gradeBlock.value, env.grade)
    // The first pixel in a tile includes its bleed. Flip the GL origin once.
    // Use integer tile offsets even when the projection is shifted by ±7/16 px.
    this.u.gradeFrame.value.set(
      tile?.x ?? 0,
      tile ? tile.y + tile.height : height,
      1 / (tile?.fullWidth ?? width),
      1 / (tile?.fullHeight ?? height),
    )
    const accumulated = isMultiSample(camera)
    const view = accumulated && camera.view ? camera.view : undefined
    if (tile)
      this.u.screen.value.set(
        (view?.offsetX ?? tile.x) / tile.fullWidth,
        1 - ((view?.offsetY ?? tile.y) + tile.height) / tile.fullHeight,
        tile.width / tile.fullWidth,
        tile.height / tile.fullHeight,
      )
    else this.u.screen.value.set(0, 0, 1, 1)
    const focus = focusDistance(camera, vehicle.car)
    const blur = env.clarity
      ? 0
      : aperturePixels(
          tile?.fullWidth ?? width,
          tile?.fullHeight ?? height,
          opticalBlur(env.backgroundBlur, env.lens, focus, effectiveFocal(camera)),
        )
    const motion = writeShutter(
      this.shutter,
      0,
      env,
      d,
      camera,
      Math.max(tile?.fullWidth ?? width, tile?.fullHeight ?? height),
      economical || env.quality === 'low',
    )
    // Keep multisampled depth out of the split exposure. Some GPUs resolve
    // depth to an arbitrary sample at a silhouette rather than the closest.
    // Jittered exposures already integrate both geometry and texture edges.
    // Extra MSAA and post-filtering would blur lettering a second time.
    const count =
      !accumulated &&
      this.supportsMSAA &&
      !economical &&
      env.quality !== 'low' &&
      width * height <= 3350000 &&
      !motion &&
      blur <= 0.1
        ? 4
        : 0
    if (count !== this.target.samples) {
      this.target.dispose()
      this.target.samples = count
    }
    const material = this.pass.material
    const filter = !accumulated && !count
    if (filter !== !!material.defines.FILTER_EDGES) {
      if (!filter) delete material.defines.FILTER_EDGES
      else material.defines.FILTER_EDGES = 1
      material.needsUpdate = true
    }
    if (this.target.width !== width || this.target.height !== height) this.target.setSize(width, height)
    this.u.night.value = +(env.time === 'night')
    this.u.bloom.value = env.route === 'studio' ? 0.022 : env.time === 'night' ? 0.136 : 0.044
    this.u.high.value = +(!economical && env.quality !== 'low')
    this.u.edgeMix.value = detailed(env.quality) && !economical ? 0.52 : 0.84
    renderer.setRenderTarget(this.target)
    // Keep transient storage bounded to 54 MiB (RGBA16F + depth24).
    // Only a parked, stationary drag may share the background.
    const cache = editingDecal && env.paused && !tile && !count && width * height <= 4_700_000
    if (!cache) this.lens.endGesture()
    if (blur || motion || cache)
      this.lens.render(
        renderer,
        world,
        camera,
        vehicle.group,
        weather,
        focus,
        blur,
        economical || env.quality === 'low',
        cache ? env : undefined,
        motion ? this.shutter : undefined,
      )
    else renderer.render(world, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.scene, this.eye)
  }
  releaseTarget() {
    this.lens.releaseTarget()
    this.target.dispose()
  }
  dispose() {
    this.target.dispose()
    this.lens.dispose()
    this.pass.material.dispose()
    this.pass.geometry.dispose()
  }
}
