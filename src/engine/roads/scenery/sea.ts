import * as T from 'three'
import { loopFade, type Palette, type Segment } from './materials'

// A displaced near surface moves with the route; a second, lower shelf closes
// the horizon. Surface coordinates repeat at exactly the length of the drive.
export function ocean(style: Palette, horizon: T.Group) {
  if (!style.waves) return
  const warm = style.id === 'beach'
  const depth = warm ? -1.18 : -3.08
  const material = new T.ShaderMaterial({
    name: 'wind-sea',
    side: T.DoubleSide,
    uniforms: {
      uClock: style.clock,
      uCloud: { value: 0.18 },
      uWave: { value: style.waves },
      uSky: { value: new T.Color(style.night ? 0x344470 : warm ? 0xffdfba : 0xc9e4f6) },
      uLight: { value: new T.Vector3(...(warm ? [0.48, 0.102, -0.87] : [-0.62, 0.56, -0.55])).normalize() },
      uLightColor: { value: new T.Color(style.night ? 0x243365 : warm ? 0xffbf7b : 0xfff2dc) },
      uFill: { value: new T.Color(style.night ? 0x081725 : warm ? 0x365568 : 0x104963) },
      uShoal: { value: new T.Color(style.night ? 0x0b2431 : warm ? 0x6b9894 : 0x287c82) },
      uEdge: { value: warm ? 22.25 : 12.35 },
    },
    vertexShader: `
      uniform float uClock,uCloud;
      attribute vec4 feature;
      ${loopFade}
      varying vec4 vAsset;
      varying vec3 vIncident;
      varying vec2 vWave;
      varying vec3 vPos;
      varying float vLift;
      void main() {
        vWave = uv;
        vec3 p = position;
        float t = uClock;
        float s = .01636246174*uv.x;
        float wave = .075*sin(13.*s+uv.y*1.1+t*1.38)
                   + .038*sin(41.*s-uv.y*1.84-t*1.73)
                   + .026*sin(27.*s+uv.y*2.63+t*2.3);
        vLift = wave*(.79+.69*uCloud)*(1.-smoothstep(48.,98.,uv.y));
        p.y += vLift;
        if(feature.w>=0.) p.y -= .46*loopFade(p);
        vAsset = feature;
        vec3 localEye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        vIncident = vec3(p.x-localEye.x,localEye.y-p.y,localEye.z-p.z);
        vec4 world = modelMatrix*vec4(p,1.);
        vPos = world.xyz;
        gl_Position = projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      uniform float uClock,uEdge,uCloud;
      uniform vec3 uSky,uLight,uLightColor,uFill,uShoal;
      uniform sampler2D uWave;
      varying vec4 vAsset;
      varying vec3 vIncident;
      varying vec2 vWave;
      varying vec3 vPos;
      varying float vLift;
      void main() {
        float time = uClock;
        vec3 eye = cameraPosition - vPos;
        float distanceM = length(eye);
        // Wave normals and the sun glint are in shore coordinates.
        vec3 V = normalize(vIncident * vec3(-1.,1.,1.));
        vec3 a = texture2D(uWave,vWave*vec2(.03125,.049) + vec2(.005,.038)*time).rgb;
        vec3 b = texture2D(uWave,vWave*vec2(.08333333,.083) + vec2(-.016,.054)*time).rgb;
        vec3 c = texture2D(uWave,vWave*vec2(.25,.32) + vec2(.027,.097)*time).rgb;
        vec2 slope = (a.rg + b.rg*.64 + c.rg*.47 - 1.055)*(.83+.49*uCloud);
        vec3 N = normalize(vec3(slope.x*.42,1.,slope.y*.52));
        vec3 R = reflect(-V,N);
        float fresnel = .027 + .973*pow(1.-clamp(dot(V,N),0.,1.),5.);
        float fromEdge = vWave.y-uEdge + .59*sin(.13089969*vWave.x)+1.08*(b.b-.5);
        vec3 water = mix(uShoal,uFill,smoothstep(-2.,21.,fromEdge));
        vec3 sky = mix(uSky, uFill, pow(max(.0, R.y),.44)*.94);
        vec3 color = mix(water, sky, .78*fresnel);
        float glint = max(.0,dot(R,uLight));
        color += uLightColor*(1.-.84*uCloud)*(.33*pow(glint,16.) + 2.2*pow(glint,218.) + 6.*pow(glint,1600.));
        // A noisy, receding swash plus two soft surf lines further offshore.
        float breakWave = .5+.5*sin(fromEdge*1.32+time*1.64+2.*a.b);
        float surf = (1.-smoothstep(-1.,6.,fromEdge)) * (.46+.62*breakWave)
                   + (1.-smoothstep(0.,20.,fromEdge))*smoothstep(.83,1.,breakWave)*.54;
        float foam = smoothstep(.8,1.15,surf*.62+c.b*.65+a.b*.4+vLift);
        // Analytic reflection silhouettes and wave run-up local to the island
        // or hull. This avoids rendering a third scene for the sea every frame.
        if(vAsset.w>.5) {
          bool island = vAsset.w>1.5;
          vec2 offset = (vWave-vAsset.xy)/vAsset.z;
          float edge = length(offset * (island?vec2(.155):vec2(.235,.84)));
          float rim = edge + .29*(b.b-a.b) + .13*sin(2.*edge+time);
          float shore = 1.-smoothstep(.035,.56,abs(rim-1.1));
          foam += shore*smoothstep(.21,.61,c.b);
          color *= .64+.36*smoothstep(.75,1.41,edge);
          if(offset.y<0. && vIncident.z>.01) {
            vec3 ray = normalize(vIncident);
            ray.xy += vec2(slope.x*.14,slope.y*.39);
            vec2 p = vec2(offset.x,0.)-offset.y*ray.xy/max(.01,ray.z);
            float height = island?14.63:10.24;
            float width = island?(p.y<3.?5.:2.4-.083*p.y):(p.y<1.?4.:.427*(10.24-p.y));
            float strength = (1.-smoothstep(width-.36,width+.16,abs(p.x)))
              * smoothstep(.0,.46,p.y) * (1.-smoothstep(height-.4,height,p.y))
              * (1.-smoothstep(5.,46.,-offset.y));
            vec3 silhouette = uSky*.73;
            if(island && p.y<3.)silhouette=uFill*.61;
            if(island && ((p.y>6.7 && p.y<8.37) || p.y>13.6))silhouette=vec3(.4,.081,.037);
            color = mix(color,silhouette,strength*.77*fresnel);
          }
        }
        color = mix(color,uSky*1.18,min(1.,foam));
        color = mix(color,uSky,.74*smoothstep(60.,520.,distanceM));
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

  const far = new T.PlaneGeometry(1440, 720)
  far.rotateX(-Math.PI / 2)
  far.translate(0, depth - 0.18, -378)
  const uv = far.getAttribute('uv')
  far.setAttribute('feature', new T.BufferAttribute(new Float32Array(uv.count * 4).fill(-1), 4))
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * 1440, 18 + 720 * uv.getY(i))
  horizon.add(new T.Mesh(far, material))

  function tile(seg: Segment) {
    const start = warm ? 15 : 8
    const profile = [
      ...Array.from({ length: 22 }, (_, i) => i * 0.76 + start),
      36,
      40,
      45,
      51,
      59,
      69,
      82,
      99,
      120,
      148,
    ]
    const grid = new T.PlaneGeometry(48, 1, 48, profile.length - 1)
    const position = grid.getAttribute('position')
    const uv = grid.getAttribute('uv')
    const features = new Float32Array(position.count * 4)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const r = profile[profile.length - 1 - Math.floor(i / 49)]
      position.setXYZ(i, x, depth, -r)
      uv.setXY(i, seg.global(x), r)
      if (seg.waterFeature) features.set(seg.waterFeature, i * 4)
    }
    grid.setAttribute('feature', new T.BufferAttribute(features, 4))
    grid.computeVertexNormals()
    const mesh = new T.Mesh(grid, material)
    mesh.name = material.name
    seg.group.add(mesh)
  }
  return { tile, material }
}
