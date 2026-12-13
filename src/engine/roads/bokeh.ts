import * as T from 'three'
import { subjectLayer } from './optics'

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
  private readonly saved = new Map<T.Layers, number>()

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
  ) {
    const { near, far } = eye
    const { width, height, texture } = this.target
    this.field.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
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
      renderer.render(scene, eye)
      renderer.setRenderTarget(this.field)
      renderer.render(this.extract, this.camera)
      renderer.setRenderTarget(this.target)
      renderer.autoClear = false
      renderer.render(this.disc, this.camera)
      scene.background = null
      eye.layers.set(subjectLayer)
      texture.generateMipmaps = mipmaps
      renderer.render(scene, eye)
    } finally {
      for (const [mask, value] of this.saved) mask.mask = value
      this.saved.clear()
      eye.layers.mask = layers
      scene.background = background
      renderer.autoClear = clear
      texture.generateMipmaps = mipmaps
    }
  }

  releaseTarget() {
    this.field.dispose()
  }

  dispose() {
    this.releaseTarget()
    this.extract.material.dispose()
    this.disc.material.dispose()
    this.geometry.dispose()
  }
}
