/** Original vector artwork for ItaStudio. Coordinates are millimetre-like design
 * units, centred at (0,0). No fonts, external images, filters or scripts. */
const deg = Math.PI / 180
export const n = (v: number) => +v.toFixed(3)
export const sin = (a: number) => Math.sin(a * deg)
export const cos = (a: number) => Math.cos(a * deg)
export const pt = (x: number, y: number) => `${n(x)} ${n(y)}`
export const pol = (a: number, r: number, x = 0, y = 0) => pt(x + r * cos(a), y + r * sin(a))
export const row = (qty: number, fn: (i: number, angle: number) => string) =>
  Array.from({ length: qty }, (_, i) => fn(i, (i * 360) / qty)).join('')
const colors: Record<string, string> = {
  k: '#100f27',
  k2: '#24203b',
  k3: '#3c3357',
  black: '#070714',
  w: '#fff',
  claim: '#fff8d9',
  pale: '#faf4ff',
  butter: '#ffda69',
  neon: '#83feff',
  deep: '#401a43',
  indigo: '#432477',
  plum: '#901756',
  copper: '#8b4622',
}
const gradients: Record<string, string> = {
  gold: 'fffad7 ffe580 c27a2d ffda64 fff5bc f5bc55 a35b33 fffbd4',
  palegold: 'fffdf2 ffffff fcbf54 fff1aa a46a40',
  silver: 'ffffff b2dae2 8195bc dcebff ffffff d1d0e8 ffffff',
  chrome: '7993cc c7e4f4 ffffff 7a8fb8 24243d 7775b1 e5faff ffffff',
  wine: '9d2669 5e1446 370c30 310b42 7a1652',
  rose: 'ffffff ffaed3 ff699a bd2863 671448',
  blush: 'ffffff fff6fb ffe2f5 ffb6de f770b9 ad4272',
  ice: 'ffffff e2fbff adf6ff 7196e3 3c469b',
  teal: 'd9fffb 5effe9 20c7bc 097da1 13285f',
  forest: '62eed6 229e9e 0c5a74 033854 1b1842',
  jade: 'feffcc c4fc85 4cda9a 159695 0b5564',
  leaf: 'dbfdb2 78ca78 289664 105040 15323b',
  flame: 'fff7a0 ffd93a ff7834 ff323d 9c174b',
  scarlet: 'ffe080 ff6734 e51634 95122c 520d2d',
  amber: 'fff8ba ffc443 f07913 b63116 621c2d',
  ivory: 'ffffff fffbf2 f6ecdb f9d7a6 ae6681',
  snow: 'ffffff fffaff fff6fe e5d9ff aa85d5 704583',
  purple: 'ffe0ff dc93fe aa52f4 6230c2 351478',
  lilac: 'fff0ff e9d8ff d39ffd 9970de 5d3da2',
  deepviolet: '846aff 562ea9 33145e 1b0c3f 34235d',
  indigoink: '6788ff 483eb4 21216d 131134 2c1759',
  sapphire: 'c6ffff 3ce2ff 3582ed 3948c6 23156f',
  night: '566282 282449 171332 0d0c1b 262045',
  graphite: '4f5973 303648 151b2d 0b0817',
  oil: '73ffd5 76e6ff 7286ff c88cff ff87b6 ffdf89',
  ochre: 'c2916c a66d3f 653a30 462235 332241',
  foam: 'ffffff e4fffc adfceb 42bdd5 2583c2',
  cyan: 'c2fcff 3efffd 3db5ee 4060eb 4931ac',
  periwinkle: 'ffffff e9ebff bcdeff abc0ff 7178d8',
  cherry: 'ffe0cc ff91a7 ff4571 e02558 861539',
}
const paint = (ink: string) => colors[ink] || (ink in gradients ? 'url(#' + ink + ')' : ink)
function style(fill: string, stroke: string, width: number, opacity: number) {
  return (
    `fill="${paint(fill)}"` +
    (stroke === 'none' || width <= 0 ? '' : ` stroke="${paint(stroke)}" stroke-width="${n(width)}"`) +
    (opacity === 1 ? '' : ` opacity="${n(opacity)}"`)
  )
}
export function art(d: string, fill = 'none', stroke = 'none', width = 1, opacity = 1) {
  return `<path d="${d}" ${style(fill, stroke, width, opacity)}/>`
}
export function line(d: string, stroke = 'w', width = 1, opacity = 1) {
  return art(d, 'none', stroke, width, opacity)
}
export function oval(
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill = 'none',
  stroke = 'none',
  width = 1,
  opacity = 1,
) {
  return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" ${style(fill, stroke, width, opacity)}/>`
}
export function dot(x: number, y: number, r: number, fill = 'w', stroke = 'none', width = 1, opacity = 1) {
  return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${style(fill, stroke, width, opacity)}/>`
}
export function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill = 'none',
  stroke = 'none',
  width = 1,
  opacity = 1,
) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" ${style(fill, stroke, width, opacity)}/>`
}
export function group(turn: string, body: string, opacity = 1) {
  return `<g transform="${turn}"` + (opacity === 1 ? '' : ` opacity="${n(opacity)}"`) + `>${body}</g>`
}
export function at(x: number, y: number, body: string, angle = 0, scale = 1, sy = scale, opacity = 1) {
  const parts = []
  if (x !== 0 || y !== 0) parts.push(`translate(${pt(x, y)})`)
  if (angle !== 0) parts.push(`rotate(${n(angle)})`)
  if (scale !== 1 || sy !== 1) parts.push(`scale(${n(scale)} ${n(sy)})`)
  return !parts.length && opacity === 1 ? body : group(parts.join(' ') || 'translate(0)', body, opacity)
}
export function spin(qty: number, body: string | ((i: number) => string), rotate = 0) {
  return row(qty, (i, a) => at(0, 0, typeof body === 'function' ? body(i) : body, a + rotate))
}
export const pair = (body: string) => body + group('scale(-1 1)', body)
export function polygon(x: number, y: number, r: number, sides: number, rotation = -90) {
  return 'M' + row(sides, (_, a) => pol(a + rotation, r, x, y) + ' ') + 'Z'
}
export function glint(x: number, y: number, s: number, ink = 'w', rotate = 0) {
  return at(x, y, art('M0 -10Q.5 -.9 7.6 0Q.5 .5 0 10Q-.5 .5 -7.6 0Q-.5 -.9 0 -10Z', ink), rotate, s / 10)
}
export function spark(x: number, y: number, r: number, tint = 'gold') {
  return at(
    x,
    y,
    art('M0 -14Q1 -1 10 0Q1 1 0 14Q-1 1 -10 0Q-1 -1 0 -14Z', tint, 'k', 1.6) + glint(0, 0, 7),
    0,
    r / 14,
  )
}
export function stone(x = 0, y = 0, r = 12, ink = 'sapphire', angle = 0) {
  return at(
    x,
    y,
    art('M0 -17L11 -2V3L0 17 -11 3V-2Z', 'gold', 'k', 1.8) +
      art('M0 -13L8 -1V2L0 13 -8 2V-1Z', ink, 'k', 1.25) +
      art('M0 -13L-3 1 -8 2 -8 -1Z', 'w', 'none', 0, 0.65) +
      art('M0 13L-3 1 -8 2Z M0 13L8 2 4 -1Z', 'k', 'none', 0, 0.38) +
      line('M-8 1L-3 1 0 13 4 -1 8 1M4 -1L0 -13', 'w', 0.62, 0.84) +
      glint(-3, -3, 3.8),
    angle,
    r / 17,
  )
}
export function pearl(x: number, y: number, r = 5, ink = 'snow') {
  return (
    dot(x, y, r, 'gold', 'k', r * 0.25) +
    dot(x, y, r * 0.73, ink, 'k', r * 0.15) +
    dot(x - r * 0.22, y - r * 0.22, r * 0.22, 'w')
  )
}
export function ring(r: number, outer = 'gold', width = 5, x = 0, y = 0) {
  return (
    dot(x, y, r, 'none', 'k', width + 2.5) +
    dot(x, y, r, 'none', outer, width) +
    dot(x, y, r + 0.23 * width, 'none', 'w', width * 0.15, 0.72)
  )
}
export function filigree(path: string, ink = 'gold', width = 3) {
  return (
    line(path, 'k', width + 2) +
    line(path, ink, width) +
    line(path, 'w', Math.max(0.55, width * 0.19), 0.64)
  )
}
export function gradientDefs(source: string) {
  return Object.entries(gradients)
    .filter(([key]) => source.includes('url(#' + key + ')'))
    .map(([key, colors]) => {
      const cols = colors.split(' ')
      return (
        `<linearGradient id="${key}" x1="12%" y1="0%" x2="63%" y2="100%">` +
        cols.map((col, i) => `<stop offset="${n(i / (cols.length - 1))}" stop-color="#${col}"/>`).join('') +
        '</linearGradient>'
      )
    })
    .join('')
}
/** Reuse identical generated groups when the same petal or gem repeats. These
 * references are local and work even with a fully offline browser. */
export function compact(src: string) {
  const blocks = new Map<string, number>()
  for (const [tag] of src.matchAll(/<(?:path|circle|ellipse|rect)\b[^>]*\/>/g)) {
    if (tag.length > 95) blocks.set(tag, 1 + (blocks.get(tag) ?? 0))
  }
  let out = src,
    defs = ''
  for (const [part, count] of blocks) {
    if (count < 3) continue
    const id = 'b' + blocks.size.toString(36) + '_' + defs.length.toString(36)
    defs += part.replace('/>', ` id="${id}"/>`)
    out = out.replaceAll(part, `<use xlink:href="#${id}"/>`)
  }
  return { defs, body: out }
}
export function svg(source: string, box: number[], width: number, height: number) {
  const { defs, body } = compact(source)
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${box.map(n).join(' ')}" stroke-linejoin="round" stroke-linecap="round"><defs>${gradientDefs(source)}${defs}</defs>${body}</svg>`
}
export type Sheet = Record<string, [string, string, () => string]>
export function ray(styleInk: string, points: number, r: number, inner: number, a = -90) {
  return art('M' + row(points * 2, (i, angle) => pol(a + angle, i % 2 ? inner : r) + ' ') + 'Z', styleInk)
}
