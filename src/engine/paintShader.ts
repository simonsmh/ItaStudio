// Coefficients, grain hash and weave pitch match roads/cpu/pigment.h.
// No texture reads for microstructure, no per-frame random seed, no extra
// sampler, and no shader recompilation on a finish or quality change.
export const pigmentFunctions = /* glsl */ `
  uniform vec4 pigment;
  uniform vec3 pigmentMid, pigmentEdge;

  float pigmentHash(uvec3 p) {
    uint h = p.x * 0x1f123bb5u + p.y * 0x54dd5251u + p.z * 0x73aa312du;
    h ^= h >> 15u;
    h *= 0x85ebca6bu;
    h ^= h >> 13u;
    return float(h & 0xffffffu) * (1. / 16777216.);
  }

  // Value and analytic gradient of the same smooth field. A 3D lattice
  // remains continuous across doors, fenders, UV seams and wheel arches.
  vec4 pigmentField(vec3 p) {
    uvec3 c = uvec3(ivec3(floor(p)));
    vec3 t = fract(p);
    vec3 w = t * t * (3. - 2. * t);
    vec4 a = vec4(pigmentHash(c), pigmentHash(c + uvec3(0,1,0)),
                  pigmentHash(c + uvec3(0,0,1)), pigmentHash(c + uvec3(0,1,1)));
    c.x += 1u;
    vec4 b = vec4(pigmentHash(c), pigmentHash(c + uvec3(0,1,0)),
                  pigmentHash(c + uvec3(0,0,1)), pigmentHash(c + uvec3(0,1,1)));
    vec4 x = mix(a, b, w.x);
    vec2 y = mix(x.xz, x.yw, w.y);
    vec2 dx = mix((b-a).xz, (b-a).yw, w.y);
    vec3 slope = vec3(mix(dx.x, dx.y, w.z), mix(x.y-x.x, x.w-x.z, w.z), y.y-y.x);
    return vec4(slope * (6. * t * (1. - t)), mix(y.x, y.y, w.z));
  }

  // Two-over/two-under twill. As the bundle narrows to a pixel, average
  // first its fine fibres, then the steps, then the whole diagonal rib.
  float pigmentTwill(vec2 uv, vec2 r, float footprint) {
    vec2 cord = uv * 164.;
    vec2 thread = fract(cord);
    float stepWeight = 1. - smoothstep(.12, .68, footprint);
    float phase = cord.x + cord.y + stepWeight * (1. - thread.x - thread.y);
    float crest = 4. * abs(fract(phase * .25 + .125) - .5) - 1.;
    float warp = clamp(crest / (.065 + .74 * footprint), -1., 1.);
    float across = mix(thread.x, thread.y, .5 + .5 * warp);
    float d = 2. * across - 1.;
    float ridge = (.33 - d * d) * .67;
    if (pigment.w > .5 && footprint < .15) {
      float fibre = 2. * abs(fract(across * 6.) - .5) - .5;
      ridge += fibre * .23 * (1. - smoothstep(.028, .15, footprint));
    }
    return warp * (.38 + .26 * (r.x*r.x - r.y*r.y)) + ridge * stepWeight;
  }

  vec3 paintBounce(vec3 ray) {
    #ifdef LIVE_COAT_PROBE
      // A soft, tinted lobe beneath the sharp dielectric reflection in
      // coat.ts. Share its live, motion-corrected, parallax-corrected probe.
      vec3 light = textureLod(roadProbe, projectedRay(ray), 3.65 + probeBias * .68).rgb;
      return light / (1. + light);
    #else
      return vec3(.17 + ray.y * .14);
    #endif
  }

  void finishPigment(inout vec3 base, vec3 p, vec3 n, vec3 v, float pixel, out vec3 slope) {
    slope = vec3(0.);
    float kind = pigment.x;
    float metal = pigment.y;
    float gloss = pigment.z;
    float nv = clamp(dot(n,v), 0., 1.);
    vec3 r = reflect(-v, n);
    float incidence = sqrt(max(0., 1. - nv * nv));

    if (kind == 5.) {
      // Two bands of long and short clear-coat waviness. Integrate the
      // roughness into the mean as it drops below the pixel footprint.
      float coarse = 1. - smoothstep(.25, 1.12, pixel * 78.);
      if (coarse <= 0.) return;
      vec3 wave = pigmentField(p * 78.).xyz * (.72 * coarse);
      float fine = 1. - smoothstep(.24, .98, pixel * 232.);
      if (pigment.w > .5 && fine > 0.) wave += pigmentField(p * 232.).xyz * fine;
      slope = (wave - n * dot(n, wave)) * (.008 + .016 * gloss);
      base *= 1. + .032 * dot(wave, r);
      return;
    }

    // The probe is in world space. Right multiplication undoes the
    // orthonormal world-to-panel rotation without a full matrix inverse.
    vec3 light = paintBounce(r * mat3(panelInverse));
    if (kind == 4.) {
      float footprint = pixel * 164.;
      float fade = 1. - smoothstep(.41, 1.19, footprint);
      float pattern = 0.;
      if (fade > 0.) {
        vec3 w = n * n;
        w *= w;
        w *= w;
        w /= dot(w, vec3(1.));
        if (w.x > .01) pattern += w.x * pigmentTwill(p.zy, r.zy, footprint);
        if (w.y > .01) pattern += w.y * pigmentTwill(p.xz, r.xz, footprint);
        if (w.z > .01) pattern += w.z * pigmentTwill(p.xy, r.xy, footprint);
      }
      float peak = max(max(base.r, base.g), base.b);
      vec3 graphite = vec3(.022, .026, .033) + base * (.085 / (.28 + peak));
      base = (graphite * (.85 + .28*nv) + light * (.052 + .046*metal))
           * (1. + pattern * fade);
    } else if (kind == 3.) {
      float shift = smoothstep(.038, .63, incidence);
      float edgeTint = smoothstep(.49, .99, incidence);
      vec3 flakes = mix(pigmentMid, pigmentEdge, edgeTint);
      base = mix(base, flakes, shift * (.83 + .16 * metal));
      base *= .83 + (.39 + .27*gloss) * light;
    } else if (kind == 2.) {
      // Warm face, cool interference edge, and a narrow opalescent band
      // that follows the reflected softbox rather than the screen.
      vec3 tint = mix(vec3(1., .62, .77), vec3(.34, .72, 1.), smoothstep(.24, .95, incidence));
      float peak = max(max(base.r, base.g), base.b);
      float shell = .29 + .17 * incidence;
      base = mix(base, tint * (.27 + .72 * peak), shell);
      base += tint * light * (.16 + .17*metal + .13*gloss);
    } else {
      // Face-to-flop colour and the integrated response of distant flakes.
      float load = .62 + .61 * metal;
      base *= 1. + load * (nv * nv * .32 - .38 + .43 * light);
      base += (.016 + light * (.13 + .085*gloss)) * load;
      float visible = 1. - smoothstep(.23, 1.06, pixel * 248.);
      if (visible > 0.) {
        vec4 grain = pigmentField(p * 248.);
        float fine = 1. - smoothstep(.16, 1.25, pixel * 1104.);
        if (pigment.w > .5 && fine > 0.) {
          // Rotate the finer lattice to avoid aligned sparkles on flat panels.
          vec4 micro = pigmentField((2.*p + 2.*p.yzx - p.zxy) * 368.);
          micro.xyz = (2.*micro.xyz + 2.*micro.zxy - micro.yzx) / 3.;
          grain = mix(grain, micro, fine * .84);
        }
        float glint = smoothstep(.67, .95, grain.w + .16 * dot(grain.xyz, r));
        base *= 1. + visible * (.27 * grain.w - .135);
        base += (vec3(.044) + light * .35) * (glint * visible * load);
      }
    }
  }
`

// Always composite native UV and projected vinyl on top of the pigment.
// Keep the projection normal undeformed even under orange peel and water.
export const pigmentLayer = /* glsl */ `
  vec3 microSlope = vec3(0.);
  if (pigment.x > .5) {
    vec3 pixelX = dFdx(bodyPos), pixelY = dFdy(bodyPos);
    float pixel = sqrt(.5 * (dot(pixelX, pixelX) + dot(pixelY, pixelY)));
    vec3 pigmentPos = (panelInverse * vec4(bodyPos, 1.)).xyz;
    mat3 toPanel = mat3(panelInverse);
    finishPigment(diffuseColor.rgb, pigmentPos, normalize(toPanel * bodyNormal),
                  normalize(toPanel * (cameraPosition - bodyPos)), pixel, microSlope);
    microSlope = microSlope * toPanel;
  }
`
