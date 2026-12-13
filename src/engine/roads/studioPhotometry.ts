import type { RoadOptions } from '../../studio/drive'
import { resolveStudio } from './studioRig'

type Settings = Pick<RoadOptions, 'time' | 'studio'>

// Layer 0 is the photographic sweep; 1 is reserved for subject isolation.
// Only the paint probe can see the physical lamp housings on this layer.
export const studioProbeLayer = 2

// All light sources, including the visible silks sampled by the paint probe,
// use the same centres. The local point lights are in cd, before scene gain.
// The key and edge also drive the shadow caster and distant rim respectively.
export function studioPhotometry({ time, studio }: Settings) {
  const { preset, angle, width, fill } = resolveStudio(studio)
  const night = time === 'night'
  const dawn = time === 'dawn'
  const split = preset === 'split'
  const pearl = preset === 'pearl'
  const noir = preset === 'noir'
  const yaw = (angle * Math.PI) / 180
  const keyColor = split ? 0xffcca1 : night ? 0xc2d3ff : dawn ? 0xffd6b5 : 0xffffff
  const fillColor = night ? 0xd5e1ff : dawn ? 0xffebd1 : 0xffffff
  const edgeColor = split ? 0x85dcff : night ? 0x98adff : dawn ? 0xffecd5 : noir ? 0xc5daff : 0xe9edff
  const dim = night ? 0.65 : 1

  const panel = (
    azimuth: number,
    radius: number,
    y: number,
    span: number,
    breadth: number,
    color: number,
    power: number,
    radiance: number,
  ) => ({
    azimuth,
    pitch: -Math.atan2(y - 1, radius),
    span,
    breadth,
    radiance: dim * radiance,
    source: {
      x: radius * Math.sin(azimuth),
      y,
      z: radius * Math.cos(azimuth),
      radius: 20,
      color,
      power: dim * power,
    },
  })

  // A broad silk spreads similar flux over a larger area. The far reflector
  // goes all the way down to a matte black flag for sculpting dark paint.
  const key = panel(
    yaw,
    6.45,
    10.1,
    5 + 4.8 * width,
    1 + 3.8 * width,
    keyColor,
    43 - 9 * width,
    4.5 - 1.5 * width,
  )
  const board = panel(yaw + Math.PI, 6.45, 10.3, 8.7, 3.45, fillColor, 39 * fill, 0.043 + 3.1 * fill)
  const edge = panel(
    yaw + Math.PI * 0.7,
    11.55,
    7.54,
    7.7,
    0.49 + 0.48 * width,
    edgeColor,
    noir || split ? 49 : 31,
    noir ? 4.2 : split ? 3.6 : 3.1,
  )
  const strip = panel(
    yaw - Math.PI * 0.46,
    11.65,
    8.11,
    6.7,
    0.44 + 0.61 * width,
    keyColor,
    14 + 15 * fill,
    1.7 + fill,
  )

  return {
    yaw,
    panels: [key, board, edge, strip] as const,
    key: key.source,
    rim: edge.source,
    fillColor,
    groundColor: night ? 0x60657a : dawn ? 0xc9ae91 : pearl ? 0xd3d4d5 : noir ? 0x808693 : 0xb2b4b9,
    hemisphere: ((noir ? 1.18 : 1.5) + 0.9 * fill) * (night ? 0.55 : 1),
    sunlight: (1.38 - 0.31 * width) * (night ? 0.55 : 1),
    rimLight: (noir ? 0.92 : split ? 0.78 : 0.39) + (night ? 0.31 : 0),
    shadowRadius: 1.5 + 2.85 * width,
    environment: (0.36 + 0.08 * fill) * (night ? 0.68 : 1),
    ceiling: dim * (pearl ? 1.54 : noir ? 0.66 : 1) * (0.8 + 0.32 * fill),
  }
}
