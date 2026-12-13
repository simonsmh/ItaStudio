import { brush } from '../src/data/motifs/ink'
import { series, type Series } from '../src/data/motifs/atelier/series'
import type { Pen, Print, Pigment } from '../src/data/motifs/atelier/paper'
const f = (value: number) => String(+value.toFixed(5))
function polar(r: number, a: number) {
  return [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)]
}
export function engraving(
  style: Series,
  art: Print,
  prefix = 'i',
  palette: readonly string[] = series[style].palette,
) {
  let body = '',
    defs = '',
    serial = 0
  const key = () => prefix + '-' + ++serial
  const add = (s: string) => {
    body += s
  }
  const path = (d: string, ink: Pigment, width = 0) =>
    add(
      `<path d="${d}" ${width ? 'fill="none" stroke="' + ink + '" stroke-width="' + f(width) + '"' : 'fill="' + ink + '"'}/>`,
    )
  const circle = (x: number, y: number, r: number, ink: Pigment, width = 0) => {
    add(
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${width ? 'none' : ink}"${width ? ' stroke="' + ink + '" stroke-width="' + f(width) + '"' : ''}/>`,
    )
  }
  const group = (attrs: string, paint: () => void) => {
    add('<g ' + attrs + '>')
    paint()
    add('</g>')
  }
  const grade: Pen['grade'] = (x, y, u, v, ...colors) => {
    const id = key()
    const stops = colors
      .map(
        (col, i) =>
          `<stop offset="${f(i / (colors.length - 1))}" stop-color="${col.slice(0, 7)}"${col.length === 9 ? ' stop-opacity="' + f(parseInt(col.slice(7), 16) / 255) + '"' : ''}/>`,
      )
      .join('')
    defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" x2="${u}" y1="${y}" y2="${v}">${stops}</linearGradient>`
    return ('url(#' + id + ')') as unknown as CanvasGradient
  }
  // Take the same palette derivations that the runtime uses. Every geometric
  // primitive is re-emitted as real SVG rather than sampled from a canvas.
  const [primary, accent, line] = palette
  const colors = brush(
    { createLinearGradient: () => ({ addColorStop() {} }) } as unknown as CanvasRenderingContext2D,
    { primary, accent, line, base: '#fdfbfa', coat: 1, finish: 'gloss', metal: 0 },
  )
  const pen: Pen = {
    ...colors,
    grade,
    fill: (d, ink) => path(d, ink),
    stroke: (d, ink, w = 1) => path(d, ink, w),
    disk: (x, y, r, ink) => circle(x, y, r, ink),
    rect: (x, y, w, h, ink) =>
      add(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${ink}"/>`),
    arc(x, y, r, ink, width, start = 0, end = 360) {
      if (Math.abs(end - start) >= 360) return circle(x, y, r, ink, width)
      const [a, b] = polar(r, start),
        [u, v] = polar(r, end)
      path(
        `M${f(a + x)} ${f(b + y)}A${f(r)} ${f(r)} 0 ${(end - start + 360) % 360 > 180 ? 1 : 0} 1 ${f(u + x)} ${f(v + y)}`,
        ink,
        width,
      )
    },
    at(x, y, draw, angle = 0, s = 1, sy = s) {
      group(
        `transform="translate(${f(x)} ${f(y)})${angle ? ' rotate(' + f(angle) + ')' : ''}${s !== 1 || sy !== 1 ? ' scale(' + f(s) + ' ' + f(sy) + ')' : ''}"`,
        draw,
      )
    },
    repeat(count, draw, off = 0) {
      for (let i = 0; i < count; i++) pen.at(0, 0, () => draw(i), (i * 360) / count + off)
    },
    within(d, draw) {
      const id = key()
      defs += `<clipPath id="${id}"><path d="${d}"/></clipPath>`
      group(`clip-path="url(#${id})"`, draw)
    },
    fade: (opacity, draw) => group(`opacity="${f(opacity)}"`, draw),
  }
  art(pen)
  const result =
    '<defs>' + defs + '</defs><g stroke-linejoin="round" stroke-linecap="round">' + body + '</g>'
  if (/NaN|Infinity|undefined|<text |<image |<script|foreignObject|href=/.test(result))
    throw Error(style + ' contains an invalid drawing')
  return result
}
export const svg = (body: string, box: number[], w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box.join(' ')}">${body}</svg>`
