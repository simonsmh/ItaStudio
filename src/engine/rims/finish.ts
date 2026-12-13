import { MeshStandardMaterial } from 'three'
import type { Vehicle } from '../surfaces'
import type { WheelFinish } from '../../studio/types'
import { probeUniforms } from '../coat'

// Keep a standard PBR surface for the software renderer. In WebGL the curved
// spoke bevels also reflect the same moving, parallax-corrected environment
// as the paint. A single mip sample suffices for the small polished facets.
export function wheelMetal(car: Vehicle, name: string, hardware = false) {
  const material = new MeshStandardMaterial({
    name,
    vertexColors: hardware,
    roughness: hardware ? 0.34 : 0.255,
    metalness: hardware ? 0.56 : 0.71,
  })
  const live = !!car.params.roadProbe
  if (live) {
    material.customProgramCacheKey = () => 'wheel-metal-1'
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, car.params)
      shader.vertexShader =
        'varying vec3 bodyPos;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          'bodyPos=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>',
        )
      shader.fragmentShader =
        'varying vec3 bodyPos; uniform float lightPower;\n' +
        probeUniforms +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 n = normalize((vec4(normal, 0.) * viewMatrix).xyz);
        vec3 eye = normalize(cameraPosition - bodyPos);
        vec3 ray = projectedRay(reflect(-eye, n));
        vec3 alloyRadiance = min(vec3(5.), textureLod(roadProbe, ray, .25 + 5.4 * roughnessFactor + .36 * probeBias).rgb);
        float fresnel = pow(1. - saturate(dot(n, eye)), 4.);
        vec3 tint = mix(vec3(.044), diffuseColor.rgb, metalnessFactor);
        float weight = (.28 + .72 * metalnessFactor) * (1. - .81 * roughnessFactor);
        outgoingLight += lightPower * weight * mix(tint, vec3(.83), fresnel) * (alloyRadiance + .145);
        #include <opaque_fragment>
        `,
        )
    }
  }
  return material
}

export function finishMetal(material: MeshStandardMaterial, color: string, finish: WheelFinish) {
  material.color.set(color)
  material.roughness = finish === 'matte' ? 0.66 : finish === 'polished' ? 0.112 : 0.302
  material.metalness = finish === 'matte' ? 0.36 : finish === 'polished' ? 0.86 : 0.64
}
