import type { Vector4 } from 'three'
import { centre, circuit, type Dynamics } from './simulation'

// Both the road shader and the spray at the wheels read the same two noise
// samples. The oblique axes wrap a whole number of times per lap. A warped
// finer layer gives the puddles irregular banks without an extra texture.
export const waterField = `
  uniform float water;
  float pooling(vec2 lanePos,out vec3 bed,out vec3 basins,out float wheelPath){
    vec2 uv=vec2(lanePos.x/384.,lanePos.y);
    bed=texture2D(field,vec2(uv.x+.0017*uv.y,uv.x+uv.y/148.)).rgb;
    vec2 detail=vec2(uv.x*4.-.0028*uv.y,uv.x+uv.y/63.);
    basins=texture2D(field,detail+(bed.rg-.5)*.0047).rgb;
    float rut=abs(mod(lanePos.y+.16*(bed.r-.5),1.588)-.794);
    wheelPath=1.-smoothstep(.07,.40,rut);
    float hollow=bed.b*.58+basins.r*.42+.105*(bed.g-.5);
    hollow+=.044*wheelPath-.058+.08*smoothstep(5.47,6.6,abs(lanePos.y));
    return smoothstep(.574,.827,hollow+.282*water);
  }
`

// Lane coordinates of the two tyre contact patches. Undo the district's
// yaw and centreline shear just once per axle, rather than once per vertex.
export function contactPoints(
  d: Dynamics,
  tyre: Vector4,
  rotation: { x: number; y: number },
  out: Vector4,
) {
  const { x: cos, y: sin } = rotation
  const left = tyre.x * cos + tyre.z * sin
  const right = tyre.x * cos - tyre.z * sin
  const z = d.offset - tyre.x * sin
  const travel = d.s % circuit
  return out.set(
    left - travel,
    z + tyre.z * cos - centre(d.route, d.s - left),
    right - travel,
    z - tyre.z * cos - centre(d.route, d.s - right),
  )
}
