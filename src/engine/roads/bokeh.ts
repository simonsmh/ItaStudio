import * as T from 'three'
import { subjectLayer } from './optics'
import { shutterFloats } from './shutter'
import { compositeShutter, shutterShader } from './shutterShader'

// RGB stores pre-multiplied scene radiance. A is the fraction of the
// infinity blur radius, linear in inverse eye depth. Reduce each 2×2 block
// before filtering so an in-focus railing cannot leak into a distant lamp.
const reduce = `
  uniform sampler2D frame;
  uniform highp sampler2D visibility;
  uniform vec2 coc;
  vec4 gatherPixel(ivec2 p) {
    p=min(p,textureSize(visibility,0)-1);
    float z=texelFetch(visibility,p,0).r;
    float w=clamp(coc.x-coc.y*(1.-z),0.,1.);
    return vec4(texelFetch(frame,p,0).rgb*w,w);
  }
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy)*2;
    gl_FragColor=.25*(gatherPixel(p)+gatherPixel(p+ivec2(1,0))+
                      gatherPixel(p+ivec2(0,1))+gatherPixel(p+ivec2(1)));
  }
`

// Low-discrepancy disc samples. Both quality levels cover the complete
// aperture, with no temporal jitter on small lights or in tiled exports.
function disc(samples: number) {
  return Array.from({ length: samples }, (_, i) => {
    const a = (i + 0.5) * Math.PI * (3 - Math.sqrt(5))
    const r = Math.sqrt((i + 0.5) / samples)
    return `vec2(${(r * Math.cos(a)).toFixed(7)},${(r * Math.sin(a)).toFixed(7)})`
  }).join(',\n')
}

const integrate = `
  uniform sampler2D field;
  uniform float radius;
  uniform float fast;
  const vec2 fullDisc[24]=vec2[24](${disc(24)});
  const vec2 smallDisc[10]=vec2[10](${disc(10)});
  void main(){
    vec2 px=.5/vec2(textureSize(field,0));
    vec2 uv=gl_FragCoord.xy*px;
    vec4 c=textureLod(field,uv,0.);
    float r=c.a*radius;
    if(r<=.35) discard;
    bool quick=fast>.5||r<3.0;
    float mip=max(0.,log2(r*(quick ? .29 : .18)));
    vec2 scale=px*r;
    vec4 sum=c;
    for(int i=0;i<24;i++){
      if(quick&&i>=10)break;
      vec2 tap=quick?smallDisc[i]:fullDisc[i];
      vec4 s=textureLod(field,uv+tap*scale,mip);
      // Near samples have a smaller footprint and cannot cover the back
      // plane. Limit the reciprocal case at walls and on sloping ground.
      float visible=smoothstep(-.85,.85,s.a*radius-r*length(tap));
      float match=1.-.88*smoothstep(1.,3.+.6*r,abs(s.a*radius-r));
      sum+=s*(visible*match);
    }
    gl_FragColor=vec4(sum.rgb/max(sum.a,.00001),smoothstep(.35,1.75,r));
  }
`

// Keep the original depth buffer for both the blur composite and all
// opaque / transparent vehicle materials. No vehicle pixel participates
// in the background filter, even through tinted glass.
export class BackgroundLens {
  private readonly field: T.WebGLRenderTarget
  private readonly geometry = new T.PlaneGeometry(2, 2)
  private readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly extract: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private readonly disc: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private readonly sweep: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private readonly composite: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private readonly saved = new Map<T.Layers, number>()
  // A gesture changes a projected image, not the lights or the depth of
  // the street. Keep the existing colour *and* depth occluders, including
  // the prefiltered background visible through glass. Never read them back.
  private plate?: T.WebGLRenderTarget
  private plateKey?: object
  private plateFrame = new T.Matrix4()
  private plateView = new T.Matrix4()
  private restore = new T.Mesh(
    this.geometry,
    new T.ShaderMaterial({
      uniforms: {
        image: { value: null as T.Texture | null },
        occlusion: { value: null as T.DepthTexture | null },
      },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
      uniform sampler2D image;
      uniform highp sampler2D occlusion;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        gl_FragColor=texelFetch(image,p,0);
        gl_FragDepth=texelFetch(occlusion,p,0).x;
      }`,
      depthFunc: T.AlwaysDepth,
      depthWrite: true,
      blending: T.NoBlending,
    }),
  )
  endGesture() {
    if (!this.plate) return
    this.plate.dispose()
    this.plate = this.plateKey = undefined
    this.sweep.material.uniforms.image.value = this.target.texture
    this.sweep.material.uniforms.visibility.value = this.target.depthTexture
    this.extract.material.uniforms.frame.value = this.target.texture
    this.extract.material.uniforms.visibility.value = this.target.depthTexture
    this.restore.material.uniforms.image.value = null
    this.restore.material.uniforms.occlusion.value = null
  }

  constructor(private readonly target: T.WebGLRenderTarget) {
    this.field = new T.WebGLRenderTarget(4, 4, {
      type: target.texture.type,
      minFilter: T.LinearMipmapLinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    })
    this.extract = new T.Mesh(
      this.geometry,
      new T.ShaderMaterial({
        uniforms: {
          frame: { value: target.texture },
          visibility: { value: target.depthTexture },
          coc: { value: new T.Vector2() },
        },
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: reduce,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.disc = new T.Mesh(
      this.geometry,
      new T.ShaderMaterial({
        uniforms: {
          field: { value: this.field.texture },
          radius: { value: 0 },
          fast: { value: 0 },
          plane: { value: 0 },
        },
        vertexShader: 'uniform float plane; void main(){gl_Position=vec4(position.xy,plane,1.);}',
        fragmentShader: integrate,
        transparent: true,
        depthWrite: false,
      }),
    )
    const vertexShader = 'void main(){gl_Position=vec4(position.xy,0.,1.);}'
    this.sweep = new T.Mesh(
      this.geometry,
      new T.ShaderMaterial({
        uniforms: {
          image: { value: target.texture },
          visibility: { value: target.depthTexture },
          shutter: { value: new Float32Array(shutterFloats) },
          optics: { value: new T.Vector4() },
          invRange: { value: new T.Vector2() },
        },
        vertexShader,
        fragmentShader: shutterShader,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.composite = new T.Mesh(
      this.geometry,
      new T.ShaderMaterial({
        uniforms: { field: { value: this.field.texture } },
        vertexShader,
        fragmentShader: compositeShutter,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.sweep.frustumCulled = this.composite.frustumCulled = false
    this.extract.frustumCulled = this.disc.frustumCulled = false
  }

  private isolate = (o: T.Object3D) => {
    this.saved.set(o.layers, o.layers.mask)
    o.layers.set(subjectLayer)
  }

  render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    eye: T.PerspectiveCamera,
    vehicle: T.Object3D,
    weather: T.Object3D,
    focus: number,
    radius: number,
    economical: boolean,
    gesture?: object,
    shutter?: Float32Array,
  ) {
    const { near, far } = eye
    const { width, height, texture } = this.target
    if (!gesture) this.endGesture()
    if (gesture && !this.plate) {
      this.plate = new T.WebGLRenderTarget(width, height, {
        type: texture.type,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        depthTexture: new T.DepthTexture(width, height, T.UnsignedIntType),
        generateMipmaps: false,
      })
    }
    const backgroundTarget = this.plate ?? this.target
    const cached =
      !!gesture &&
      this.plateKey === gesture &&
      width === backgroundTarget.width &&
      height === backgroundTarget.height &&
      this.plateView.equals(eye.matrixWorldInverse) &&
      this.plateFrame.equals(eye.projectionMatrix)
    if (!cached && (radius > 0 || shutter)) this.field.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
    this.extract.material.uniforms.coc.value.set(1 - focus / far, focus * (1 / near - 1 / far))
    const u = this.disc.material.uniforms
    u.plane.value = 1 - (2 * near * (far - focus)) / (focus * (far - near))
    u.fast.value = +economical
    u.radius.value = radius

    const layers = eye.layers.mask,
      mipmaps = texture.generateMipmaps,
      background = scene.background,
      clear = renderer.autoClear
    try {
      eye.layers.disable(subjectLayer)
      vehicle.traverse(this.isolate)
      if (weather.visible) weather.traverse(this.isolate)
      // Only the finished frame needs a full mip chain for bloom.
      texture.generateMipmaps = false
      if (!cached) {
        this.plateKey = undefined
        if (this.plate) {
          this.plate.setSize(width, height)
          renderer.setRenderTarget(this.plate)
        }
        renderer.render(scene, eye)
        if (radius > 0) {
          this.extract.material.uniforms.frame.value = backgroundTarget.texture
          this.extract.material.uniforms.visibility.value = backgroundTarget.depthTexture
          renderer.setRenderTarget(this.field)
          renderer.render(this.extract, this.camera)
          renderer.setRenderTarget(backgroundTarget)
          renderer.autoClear = false
          renderer.render(this.disc, this.camera)
        }
        if (shutter) {
          // Defocus has already been integrated. Reuse its half-rate target
          // for the exposure integral instead of keeping another HDR frame.
          const m = eye.projectionMatrix.elements
          const v = this.sweep.material.uniforms
          v.image.value = backgroundTarget.texture
          v.visibility.value = backgroundTarget.depthTexture
          v.shutter.value.set(shutter)
          v.optics.value.set(1 / m[0], 1 / m[5], m[8], m[9])
          v.invRange.value.set(1 / far, 1 / near - 1 / far)
          renderer.setRenderTarget(this.field)
          // Allocate the mip chain first in case a later frame needs bokeh.
          // This integral is reconstructed only at LOD 0.
          this.field.texture.generateMipmaps = false
          renderer.render(this.sweep, this.camera)
          renderer.setRenderTarget(backgroundTarget)
          renderer.autoClear = false
          renderer.render(this.composite, this.camera)
        }
        if (this.plate) {
          this.plateKey = gesture
          this.plateFrame.copy(eye.projectionMatrix)
          this.plateView.copy(eye.matrixWorldInverse)
        }
      }
      renderer.autoClear = false
      if (this.plate) {
        renderer.setRenderTarget(this.target)
        this.restore.material.uniforms.image.value = this.plate.texture
        this.restore.material.uniforms.occlusion.value = this.plate.depthTexture
        renderer.render(this.restore, this.camera)
      }
      scene.background = null
      eye.layers.set(subjectLayer)
      texture.generateMipmaps = mipmaps
      renderer.render(scene, eye)
    } finally {
      this.field.texture.generateMipmaps = true
      for (const [mask, value] of this.saved) mask.mask = value
      this.saved.clear()
      eye.layers.mask = layers
      scene.background = background
      renderer.autoClear = clear
      texture.generateMipmaps = mipmaps
    }
  }

  releaseTarget() {
    this.endGesture()
    this.field.dispose()
  }

  dispose() {
    this.releaseTarget()
    this.restore.material.dispose()
    this.extract.material.dispose()
    this.disc.material.dispose()
    this.sweep.material.dispose()
    this.composite.material.dispose()
    this.geometry.dispose()
  }
}
