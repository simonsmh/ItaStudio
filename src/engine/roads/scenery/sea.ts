import * as T from 'three'
import { surface } from './land'
import { ease } from './geometry'
import { loopFade, type Palette, type Segment } from './materials'

// A displaced near surface moves with the route; a second, lower shelf closes
// the horizon. Surface coordinates repeat at exactly the length of the drive.
export function ocean(style: Palette, horizon: T.Group) {
  if (!style.waves) return
  const warm = style.id === 'beach'
  const depth = warm ? -1.18 : -3.08
  const material = new T.ShaderMaterial({
    name: 'wind-sea',
    defines: warm ? { BEACON: 0 } : { COASTAL_REEF: 1, BEACON: +style.night },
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
      #ifdef COASTAL_REEF
        attribute vec2 shoal;
        varying vec2 vShoal;
      #endif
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
        #ifdef COASTAL_REEF
          // Wave shoaling and a short impulse against the submerged rock skirt.
          float pulse=.5+.5*sin(1.63*uv.y+.7*sin(s*9.)+1.98*t);
          float shoaling=1.-smoothstep(.35,2.8,shoal.x);
          float runup=1.-smoothstep(.18,1.68,abs(shoal.y));
          vLift+=((pulse*pulse-.35)*.173*shoaling+runup*.27*pow(pulse,3.))*(.88+.74*uCloud);
          vShoal=shoal+vec2(vLift,0.);
        #endif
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
      #ifdef COASTAL_REEF
        varying vec2 vShoal;
      #endif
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
        #ifdef COASTAL_REEF
          // Resolve a separate incoming crest and receding veil. The measured
          // bottom and exposed boulders drive both: whitewater follows each
          // cove and pier, even behind the lighthouse, instead of a straight stripe.
          float reef=vShoal.y+dot(slope,vec2(.31,.46));
          float shallow=vShoal.x+.37*(a.b-b.b);
          float shoreDistance=min(shallow,reef);
          float lace=c.b*.53+b.b*.32+a.b*.39+dot(slope,vec2(-.12,.18));
          float breaker=.5+.5*sin(1.63*vWave.y+.7*sin(vWave.x*.14726216)+1.98*time+1.7*a.r);
          float shoaling=1.-smoothstep(.09,2.51,shoreDistance);
          float pressure=(1.-smoothstep(.09,.94,abs(reef)))*(.44+breaker*.95);
          float rim=1.-smoothstep(.05,.78,abs(shoreDistance-.08));
          float eddy=.5+.5*sin(4.7*reef-3.46*time+4.7*b.g);
          float bubbles=lace+.51*shoaling+.29*breaker+.21*eddy*shoaling;
          float wet=smoothstep(.77,1.13,bubbles)*shoaling;
          float splash=pressure*smoothstep(.44,.83,lace+.52*breaker);
          float wisps=smoothstep(.52,.92,lace)*shoaling*(.28+.38*eddy);
          float distant=smoothstep(12.,26.,fromEdge);
          foam=mix(foam*.53+wet*.54+splash*.61+rim*.31+wisps,foam,distant);
          color=mix(color,color*vec3(.68,1.23,1.11),shoaling*.76);
          color*=.57+.43*smoothstep(-.19,.92,reef);
        #endif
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
            #if BEACON
              if(island) {
                float pulse=pow(max(0.,cos(time*1.32)),18.);
                float reflected=(1.-smoothstep(.26,2.04,abs(p.x)))*
                  (1.-smoothstep(.46,2.68,abs(p.y-9.87)));
                color+=vec3(1.,.63,.28)*reflected*(.11+1.75*pulse)*(.38+.62*c.b);
              }
            #endif
          }
        }
        vec3 aerated=uSky*1.18;
        #if BEACON
          aerated=max(aerated,vec3(.047,.089,.144));
        #endif
        color = mix(color,aerated,min(1.,foam));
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
  if (!warm) far.setAttribute('shoal', new T.BufferAttribute(new Float32Array(uv.count * 2).fill(8), 2))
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
    const shoal = warm ? null : new Float32Array(position.count * 2)
    const nearRocks = seg.tidalRocks.filter(([, r]) => r < 34)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const r = profile[profile.length - 1 - Math.floor(i / 49)]
      position.setXYZ(i, x, depth, -r)
      uv.setXY(i, seg.global(x), r)
      if (shoal) {
        let reef = 5
        if (r < 34)
          for (const [cx, cz, rx, rz] of nearRocks) {
            if (Math.abs(x - cx) > rx + 5 || Math.abs(r - cz) > rz + 5) continue
            const radial = Math.sqrt(((x - cx) / rx) ** 2 + ((r - cz) / rz) ** 2)
            reef = Math.min(reef, (radial - 0.93) * Math.min(rx, rz))
          }
        // Clip local boulder influence at either tile edge. Bathymetry is
        // continuous across tiles, including the closure of the whole circuit.
        shoal[2 * i] = r <= 28.5 ? depth - surface(seg, x, -r) : 8
        shoal[2 * i + 1] = reef + (5 - reef) * ease(22.57, 24, Math.abs(x))
      }
      if (seg.waterFeature) features.set(seg.waterFeature, i * 4)
    }
    if (shoal) {
      grid.setAttribute('shoal', new T.BufferAttribute(shoal, 2))
      // The CPU renderer has a spare per-vertex region channel. Collapse
      // bathymetry to one scalar so its inner loop needs no extra noise calls.
      const exposure = new Float32Array(position.count)
      for (let i = 0; i < position.count; i++)
        exposure[i] = 1 - ease(0.05, 2.4, Math.min(shoal[2 * i], shoal[2 * i + 1]))
      grid.setAttribute('_region', new T.BufferAttribute(exposure, 1))
    }
    grid.setAttribute('feature', new T.BufferAttribute(features, 4))
    grid.computeVertexNormals()
    const mesh = new T.Mesh(grid, material)
    mesh.name = material.name
    seg.group.add(mesh)
  }
  return { tile, material }
}
