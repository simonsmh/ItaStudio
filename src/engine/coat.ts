import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

// One tile spans 72 cm of panel. RG stores capillary slopes of the pinned
// beads, BA the slopes of the moving menisci and their narrow wakes. There
// is no colour or baked highlight. Mips converge to the flat normal, so that
// water beyond the camera's resolving power becomes a continuous film.
function createWater() {
  const size = 1024
  const mask = size - 1
  const pixels = new Uint8Array(size * size * 4)
  new Uint32Array(pixels.buffer).fill(0x80808080)
  let seed = 1358169
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function drop(x: number, y: number, radius: number, stream: number) {
    const stretch = stream ? 1.18 + random() * 0.9 : 0.89 + random() * 0.41
    const height = radius * stretch
    const skew = (random() - 0.5) * 0.3
    for (let j = Math.ceil(y - height); j <= y + height; j++) {
      const v = (j - y) / height
      const cx = x + skew * radius * v
      const width = radius * (1 - v * stream * 0.09)
      for (let i = Math.ceil(cx - width); i < cx + width; i++) {
        const u = (i - cx) / width
        const r2 = u * u + v * v
        if (r2 >= 1) continue
        const k = (((j & mask) * size + (i & mask)) << 2) + stream
        const strength = 218 * Math.sqrt(1 - r2)
        pixels[k] = 128 + strength * u
        pixels[k + 1] = 128 + (strength * v) / Math.max(1, stretch)
      }
    }
  }
  for (let i = 0; i < 4200; i++) {
    const sizeFactor = random()
    drop(random() * size, random() * size, 0.84 + sizeFactor ** 3.7 * 6.7, 0)
  }

  for (let i = 0; i < 136; i++) {
    const x = random() * size
    const y = random() * size
    const radius = 2.3 + random() * 5.8
    // A drop clears a thin, wavering trail and leaves tiny daughter drops
    // when the retreating edge breaks up. Wrap each splat across tile edges.
    const reach = random() ** 1.6 * 236 + 12
    let centre = x
    let slope = (random() - 0.5) * 0.09
    for (let j = 0; j < reach; j++) {
      const t = 1 - j / reach
      slope = 0.96 * slope + (random() - 0.5) * 0.034
      centre += slope
      const width = 1.08 + t * radius * 0.52
      for (let col = Math.ceil(centre - width); col <= centre + width; col++) {
        const k = (((Math.floor(y + j) & mask) * size + (col & mask)) << 2) + 2
        const u = (col - centre) / width
        const bend = 125 * t * u * (1 - u * u)
        pixels[k] = 128 + bend
        pixels[k + 1] = 128 - slope * bend
      }
      if (t < 0.66 && random() < 0.036) drop(centre, y + j, radius * 0.37, 2)
    }
    drop(x, y, radius, 2)
  }
  const texture = new DataTexture(pixels, size, size)
  texture.name = 'Water film slopes'
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

let shared: DataTexture | undefined
let users = 0

// Lazily resolve the sampler on the first *wet* WebGL draw. Studio views,
// software rendering and vehicle imports do not allocate the texture.
export class WaterSampler {
  enabled = false
  private map?: DataTexture
  get value() {
    if (!this.enabled) return null
    if (!this.map) {
      this.map = shared ??= createWater()
      users++
    }
    return this.map
  }
  dispose() {
    if (this.map && --users === 0) {
      this.map.dispose()
      shared = undefined
    }
    this.map = undefined
  }
}

export const filmUniforms = /* glsl */ `
  uniform sampler2D panelWater;
  uniform vec4 runoff;
  uniform float wet;
  uniform float polish;
  uniform float lightPower;

  // Blend projected slopes in the rest-pose panel coordinates so the beads
  // and runoff stay attached at the shoulders and windscreen pillars.
  vec3 waterSlope(vec3 p, vec3 N) {
    float footprint = length(fwidth(p)) * .64;
    if (footprint > .010 || N.y < -.55) return vec3(0.);
    float mip = max(.05, log2(max(.0001, footprint) * (1024. / .72)) + .09);
    vec3 a = abs(N);
    vec3 weights = a * a;
    weights *= weights;
    weights *= weights;
    weights /= dot(weights, vec3(1.));
    vec3 tile = p * (1. / .72);
    const vec2 neutral = vec2(128. / 255.);
    vec3 beads = vec3(0.);
    if (weights.x > .025) beads.zy += weights.x * (textureLod(panelWater, tile.zy + .347, mip).rg - neutral);
    if (weights.y > .025) beads.xz += weights.y * (textureLod(panelWater, tile.xz + .181, mip).rg - neutral);
    if (weights.z > .025) beads.xy += weights.z * (textureLod(panelWater, tile.xy, mip).rg - neutral);

    // Gravity on near-vertical panels. On a sloping bonnet the streams move
    // towards its lower edge. On the roof pinned droplets stay put at rest.
    bool door = a.z > max(a.x, a.y);
    vec3 gravity = vec3(0.);
    if (runoff.z < .998 && a.y < .995) {
      float grade = sign(p.x) * .5;
      vec2 fallUV = door ? tile.xy : vec2(tile.z, tile.y - abs(tile.x) * .5);
      // Pinning varies across the surface, so adjacent tracks periodically
      // slow and release at different times instead of moving as one sheet.
      float slip = abs(fract(fallUV.x * 1.73 + runoff.w * 9.) * 2. - 1.);
      fallUV.y += .042 * slip * slip * (3. - 2. * slip);
      vec2 fall = textureLod(panelWater, fallUV + vec2(.18, runoff.x), mip).ba - neutral;
      gravity = door ? vec3(fall, 0.) : vec3(-grade * fall.y, fall.y, fall.x);
      gravity *= 1. - smoothstep(.78, .995, a.y);
    }

    // At speed air flows rearwards (+X). Integrating the travel on the CPU
    // keeps a change of throttle from teleporting streams across the glass.
    vec3 wind = vec3(0.);
    if (runoff.z > .002) {
      vec2 crossUV = door ? vec2(.28 * tile.x + tile.y, .28 * tile.y - tile.x) : vec2(tile.z, -tile.x);
      vec2 moving = textureLod(panelWater, crossUV + vec2(.47, runoff.y), max(mip, runoff.z * .74)).ba - neutral;
      wind = door ? vec3(.28 * moving.x - moving.y, moving.x + .28 * moving.y, 0.)
                  : vec3(-moving.y, 0., moving.x);
    }
    vec3 flow = mix(gravity, wind, runoff.z);
    float cleared = min(.86, dot(flow, flow) * 6.);
    vec3 slope = beads * (.34 - .14 * runoff.z) * (1. - cleared)
             + flow * (.53 + .15 * runoff.z);
    // Remove the normal component of the field on curved panels. The
    // footprint filter also suppresses sparkle on foreshortened surfaces.
    return (slope - N * dot(slope, N)) *
        ((1. - smoothstep(.0024, .010, footprint)) * wet * smoothstep(-.22, .32, N.y + .34));
  }
`

// Refraction affects the view of the surface under the water much less than
// reflection at the air/water boundary. Leave artwork UVs completely intact.
export const filmNormal = /* glsl */ `
  vec3 panelN = normalize(bodyNormal);
  #ifndef WINDOW_GLASS
    // The clear layer bends reflected light, never the UV projection below.
    if (pigment.x == 5.) {
      panelN = normalize(panelN + microSlope);
      #if defined(USE_CLEARCOAT) && !defined(LIVE_COAT_PROBE)
        clearcoatNormal = normalize(clearcoatNormal + mat3(viewMatrix) * microSlope * .18);
      #endif
    }
  #endif
  vec3 filmN = panelN;
  float ripple = 0.;
  if (wet > .001) {
    vec3 beadPos = (panelInverse * vec4(bodyPos, 1.)).xyz;
    mat3 beadFrame = mat3(panelInverse);
    vec3 beadNormal = beadFrame * panelN;
    vec3 slope = waterSlope(beadPos, beadNormal) * beadFrame;
    #ifdef WINDOW_GLASS
      // A shallow, slowly draining sheet under the individual beads bends
      // long reflections across the panes. A coarse mip removes pinpoints.
      bool sidePane = abs(beadNormal.z) > .6;
      vec2 glassUV = sidePane ? beadPos.xy : vec2(beadPos.z, beadPos.y - .45 * abs(beadPos.x));
      vec2 sheet = textureLod(panelWater, glassUV * vec2(.49, .205) + vec2(.07, runoff.w), 2.6).ba
                 - vec2(128. / 255.);
      vec3 film = sidePane ? vec3(sheet, 0.) : vec3(0., sheet.yx);
      panelN = normalize(panelN + (film * beadFrame) * (.044 * wet));
    #endif
    ripple = min(1., length(slope) * 7.);
    filmN = normalize(panelN + slope);
    // Steer the finite-width secondary lobe only. Perturbing the narrow
    // direct GGX lobe with each tiny bead turns point lights into white
    // pinpricks, especially on dark glass. A probe-less preview gets a
    // small change in the broader base layer instead.
    #ifndef LIVE_COAT_PROBE
      normal = normalize(normal + mat3(viewMatrix) * slope * .035);
    #endif
  }
`

export const probeUniforms = /* glsl */ `
  #define LIVE_COAT_PROBE
  uniform samplerCube roadProbe;
  uniform vec4 probeDrift[6];
  uniform float probeMoving;
  uniform float probeBias;

  vec3 projectedRay(vec3 ray) {
    // Parallax-correct the urban probe. The cube camera is 1.06m above the
    // ground. Clamp the denominator without changing the side of the box.
    vec3 cell = vec3(17., 10., 8.8);
    vec3 hit = (cell - sign(ray) * bodyPos) / max(abs(ray), vec3(.0001));
    vec3 pos = bodyPos + ray * min(min(hit.x, hit.y), hit.z) - vec3(0., 1.06, 0.);
    if (probeMoving > .5) {
      // Rotating face updates have different capture times. Fade between
      // their local poses across a narrow band around the cube edges.
      vec3 dist = abs(pos);
      float high = max(dist.x, max(dist.y, dist.z));
      vec3 w = smoothstep(vec3(high * .79), vec3(high), dist);
      vec4 offset = w.x * (pos.x > 0. ? probeDrift[0] : probeDrift[1])
                  + w.y * (pos.y > 0. ? probeDrift[2] : probeDrift[3])
                  + w.z * (pos.z > 0. ? probeDrift[4] : probeDrift[5]);
      offset /= dot(w, vec3(1.));
      pos.xz += pos.xz * offset.w + vec2(pos.z, -pos.x) * offset.z
               + offset.xy * (1. - .88 * w.y);
    }
    return pos;
  }
`

export const probeReflection = /* glsl */ `
  vec3 eye = normalize(cameraPosition - bodyPos);
  vec3 ray = reflect(-eye, panelN);
  vec3 reflectedRay = projectedRay(ray);
  float nv = saturate(dot(panelN, eye));
  float edge = 1. - nv;
  edge *= edge * edge * edge * edge;
  // Larger angles on subpixel beads integrate a wider solid angle. Use a
  // broader mip instead of letting tiny light sources turn into white dots.
  float sheen = polish + (1. - polish) * (.22 * wet);
  float lobes = mix(4.65, .48, sheen) + .2 * pane;
  float lod = max(.35, lobes + probeBias * .36);
  vec3 reflected = textureLod(roadProbe, reflectedRay, lod).rgb;
  if (ripple > .006) {
    // Thin dielectric film retains most of the substrate reflection. The
    // second lobe is steered by the meniscus and spans several light sources.
    vec3 lensRay = reflectedRay + length(reflectedRay) * (reflect(-eye, filmN) - ray);
    float lensLod = max(1.85, lod + .63) + ripple * 2.32 + probeBias * .18;
    vec3 lens = textureLod(roadProbe, lensRay, lensLod).rgb;
    // A drop subtends only part of the footprint. Compress only excess
    // radiance over the undisturbed surroundings, preserving neon hue.
    float surroundings = max(reflected.r, max(reflected.g, reflected.b));
    float peak = max(lens.r, max(lens.g, lens.b));
    float headroom = .23 + .31 * surroundings;
    lens *= (headroom + min(surroundings, peak)) / (headroom + peak);
    float blend = smoothstep(.013, .46, ripple) * (.29 + .10 * pane);
    reflected = mix(reflected, lens, blend);
    // The illuminated edge of each cap shades the print, with a caustic
    // on the opposite side. The scene lighting supplies direction and colour.
    #if NUM_DIR_LIGHTS > 0
      float bend = dot(mat3(viewMatrix) * (filmN - panelN), directionalLights[0].direction);
    #else
      float bend = filmN.y - panelN.y;
    #endif
    outgoingLight *= 1. - .12 * ripple - bend * .51;
    vec3 glint = irradiance * .073 + lens * .63;
    glint /= 1. + max(glint.r, max(glint.g, glint.b));
    reflected += max(.0, -bend) * glint;
  }
  float f0 = mix(.078 + .053 * wet, .19 + .085 * wet, pane);
  float gain = mix(f0, .54, edge) * mix(.11, 1., sheen);
  #ifndef WINDOW_GLASS
    vec3 scatter = textureLod(roadProbe, panelN + vec3(.0, .14, .0), 4.38 + probeBias).rgb;
    vec3 bounce = min(vec3(.52), scatter * .46 + vec3(.093, .088, .11));
    outgoingLight += diffuseColor.rgb * lightPower * bounce * (.42 + .58 * abs(panelN.z));
  #endif
  outgoingLight = outgoingLight * (1. - gain * .68)
    + min(reflected, vec3(13.)) * gain * lightPower;
`
