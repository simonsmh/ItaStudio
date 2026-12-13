import { mix } from '../../studio/colors'
import type { Paint } from '../../studio/types'
type Ink = string | CanvasGradient
export const turn = Math.PI / 180
export const polar = (angle: number, r: number, x = 0, y = 0) =>
  [x + r * Math.cos(angle * turn), y + r * Math.sin(angle * turn)].map((n) => +n.toFixed(3)).join(' ')

// Only fixed design paths are accepted. The same geometry appears in the
// gallery, left and right decals and each export tile, independent of colour.
const paths = new Map<string, Path2D>()
function path(d: string) {
  let item = paths.get(d)
  if (!item) {
    item = new Path2D(d)
    paths.set(d, item)
  }
  return item
}

/** The same geometry must land on both sides of a tiled 32K export. No blur,
 * device-pixel measurements or randomness in this print space. */
export function brush(c: CanvasRenderingContext2D, p: Paint) {
  const { primary: P, accent: A, line: G } = p
  const black = mix(P, '#050715', 0.89),
    shadow = mix(P, '#0c071d', 0.61),
    shade = mix(A, '#150a22', 0.52)
  const light = mix(P, '#fcf6ff', 0.62),
    flash = mix(A, '#fff6ff', 0.72),
    white = '#ffffff'
  const grade = (x: number, y: number, u: number, v: number, ...colors: string[]) => {
    const g = c.createLinearGradient(x, y, u, v)
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }
  const haze = (x: number, y: number, r: number, tint: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, tint)
    g.addColorStop(1, tint + '00')
    return g
  }
  const foil = grade(0, 0, 240, 250, G, flash, G, light, G, white, G)
  const arc = (x: number, y: number, r: number, ink: Ink, width: number, start = 0, end = 360) => {
    c.beginPath()
    c.arc(x, y, r, start * turn, end * turn)
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke()
  }
  const disk = (x: number, y: number, r: number, ink: Ink) => {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = ink
    c.fill()
  }
  const rect = (x: number, y: number, width: number, height: number, ink: Ink) => {
    c.fillStyle = ink
    c.fillRect(x, y, width, height)
  }
  const stroke = (d: string, ink: Ink, width = 1) => {
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke(path(d))
  }
  const fill = (d: string, ink: Ink) => {
    c.fillStyle = ink
    c.fill(path(d))
  }
  const outlined = (d: string, ink: Ink, width: number, edge: Ink = black) => {
    stroke(d, edge, width + 2)
    stroke(d, ink, width)
  }
  const within = (d: string, paint: () => void) => {
    c.save()
    c.clip(path(d))
    paint()
    c.restore()
  }
  const fade = (opacity: number, paint: () => void) => {
    const alpha = c.globalAlpha
    c.globalAlpha *= opacity
    paint()
    c.globalAlpha = alpha
  }
  const at = (x: number, y: number, paint: () => void, angle = 0, s = 1, sy = s) => {
    c.save()
    c.translate(x, y)
    if (angle) c.rotate(angle * turn)
    if (s !== 1 || sy !== 1) c.scale(s, sy)
    paint()
    c.restore()
  }
  const repeat = (count: number, paint: (i: number) => void, offset = 0) => {
    for (let i = 0; i < count; i++) at(0, 0, () => paint(i), (i * 360) / count + offset)
  }
  const sparkle = (x: number, y: number, s: number, col: Ink = white, angle = 0) => {
    at(x, y, () => fill('M0 -1Q.03 -.04 .76 0Q.03 .04 0 1Q-.03 .04 -.76 0Q-.03 -.04 0 -1', col), angle, s)
  }
  function particles(count: number, seed = 0) {
    for (let i = 0; i < count; i++) {
      const x = (i * 133.61 + seed * 47) % 1000
      const y = (i * i * 17.39 + seed * 11) % 250
      if (x > 297 && x < 765 && y > 59 && y < 209) continue
      if (i % 6 === 0) sparkle(x, y, 4 + (i % 5), i % 4 ? white : G)
      else disk(x, y, 0.5 + (i % 5) * 0.275, i % 2 ? G : white)
    }
  }
  return {
    P,
    A,
    G,
    black,
    shadow,
    shade,
    light,
    flash,
    white,
    grade,
    haze,
    foil,
    arc,
    disk,
    rect,
    stroke,
    fill,
    outlined,
    within,
    fade,
    at,
    repeat,
    sparkle,
    particles,
  }
}
export type Brush = ReturnType<typeof brush>
export type Design = (ink: Brush) => void
