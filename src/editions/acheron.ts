import type { Paint } from '../studio/types'
import { mix } from '../studio/colors'
import type { Edition } from './spec'

type Paper = CanvasRenderingContext2D
type Ink = string | CanvasGradient

function fill(c: Paper, d: string, ink: Ink) {
  c.fillStyle = ink
  c.fill(new Path2D(d))
}

function line(c: Paper, d: string, ink: Ink, width: number) {
  c.strokeStyle = ink
  c.lineWidth = width
  c.stroke(new Path2D(d))
}

function wash(c: Paper, x: number, y: number, x1: number, y1: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, x1, y1)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function palette(p: Paint) {
  return {
    shadow: mix(p.base, '#04020b', 0.53),
    dusk: mix(p.base, p.primary, 0.52),
    iris: mix(p.primary, p.line, 0.53),
    mist: mix(p.line, p.primary, 0.15),
    blood: mix(p.accent, p.base, 0.38),
    ember: mix(p.accent, '#ff9263', 0.34),
  }
}

// Identical bristle paths at every print size, mirrored only by the layer transform.
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function drops(
  c: Paper,
  ink: Ink,
  x: number,
  y: number,
  w: number,
  h: number,
  size: number,
  count: number,
  angle: number,
) {
  const rnd = random(1999 + x * 127 + y)
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.fillStyle = ink
  c.beginPath()
  for (let i = 0; i < count; i++) {
    const dx = w * (rnd() - rnd()),
      dy = h * (rnd() - rnd())
    const r = size * (0.075 + Math.pow(rnd(), 4))
    c.moveTo(dx + r, dy)
    c.ellipse(dx, dy, r, r * (0.33 + 0.78 * rnd()), 0, 0, Math.PI * 2)
  }
  c.fill()
  c.restore()
}

// Load a curved brush at one end and break the trailing edge into dry strands.
// All coordinates are local to the path between the two endpoints.
function sweep(
  c: Paper,
  ink: Ink,
  x: number,
  y: number,
  endX: number,
  endY: number,
  weight: number,
  arch: number,
) {
  const rnd = random(x * 237 + y)
  const len = Math.hypot(endX - x, endY - y)
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(endY - y, endX - x))
  c.fillStyle = ink
  const bristle = (start: number, end: number, k: number, r: number) => {
    const center = (t: number) => 4 * arch * t * (1 - t) + k * (1 - t * t)
    const wet = start + (end - start) * (0.12 + 0.1 * rnd())
    const edge = (a: number, b: number, mid: number, r1: number) => {
      const control = 2 * center((a + b) / 2) - (center(a) + center(b)) / 2
      c.quadraticCurveTo((a + b) * 0.5 * len, control + mid, b * len, center(b) + r1)
    }
    c.moveTo(start * len, center(start))
    edge(start, wet, -r * 0.88, -r)
    edge(wet, end, -r * 0.72, 0)
    edge(end, wet, r * 0.82, r)
    edge(wet, start, r * 0.78, 0)
    c.closePath()
  }
  c.beginPath()
  bristle(0.038, 0.945, 0, weight * 0.34)
  for (let i = 0; i < 36; i++) {
    const k = (rnd() - 0.5) * weight
    const r = weight * (0.008 + Math.pow(rnd(), 2) * 0.075)
    bristle(rnd() * 0.14, rnd() * 0.33 + 0.67, k, r)
  }
  c.fill()
  c.restore()
}

// A small flock in negative space. Wing poses and wing lengths are different.
function flight(c: Paper, ink: Ink, x: number, y: number, k: number) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  fill(
    c,
    'M-24 -8Q-16 -9 -6 -1L-1 0Q5 -6 12 -8L21 -16Q19 -9 11 -5L3 2 1 5 -5 4 -8 6 -7 2 -13 -4Z M16 -25Q22 -24 26 -18L31 -18Q33 -22 44 -21L37 -19 30 -15 28 -13 24 -15 25 -17Z M-43 -20L-34 -18 -31 -15 -25 -21 -19 -23 -27 -17 -31 -12 -36 -16Z M-8 14Q-1 13 3 17L11 15 17 16 7 17 3 19 -1 17Z',
    ink,
  )
  c.restore()
}

function falling(c: Paper, p: Paint, x: number, y: number, k: number, a: number) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(k, k)
  fill(c, 'M-17 10Q-7 -2 -3 -2C2 -4 4 -10 13 -7L10 -5 16 -6C11 6 -4 -3 -17 10', p.accent)
  fill(c, 'M-12 7Q-3 0 12 -6L8 -2Q-4 0 -12 7', palette(p).ember)
  c.restore()
}

// Lycoris radiata: six outward florets, reflexed tepals and long, rising stamens.
function lycoris(c: Paper, p: Paint, x: number, y: number, k: number, a: number) {
  const { blood, ember } = palette(p)
  const rnd = random(107)
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(k, k)
  const petals = wash(c, -50, 10, 22, -53, blood, p.accent, ember)
  fill(c, 'M-3 14Q-17 95 -67 125Q-23 116 2 14L15 -9 3 6 7 -16 -2 3 -20 -10Z', blood)
  line(c, 'M0 12Q-21 99 -64 124M1 15Q7 10 29 11M7 -18Q1 -10 -3 16', p.accent, 2.6)
  for (const [bx, by, turn, sz] of [
    [-33, 6, -1.04, 0.84],
    [34, 12, 1.36, 0.86],
    [-21, -19, -0.5, 1],
    [17, -20, 0.52, 0.88],
    [-6, -24, 0.03, 1],
    [4, 6, 0.94, 0.73],
  ]) {
    c.save()
    c.translate(bx, by)
    c.rotate(turn)
    c.scale(sz, sz)
    for (let i = 0; i < 5; i++) {
      c.save()
      const side = i % 2 ? 1 : -1
      c.rotate((i - 2) * 0.48)
      c.scale(side * (0.6 + rnd() * 0.47), 0.72 + rnd() * 0.51)
      fill(
        c,
        'M-2 2C1 -11 -12 -25 -2 -36S25 -30 13 -23C16 -33 8 -36 4 -28C-1 -16 12 -13 -2 2Z',
        i < 2 ? blood : petals,
      )
      line(c, 'M-1 0C6 -9 -9 -28 0 -35S20 -34 14 -25', i < 2 ? p.accent : ember, 1.13)
      line(c, 'M3 -28C-2 -17 11 -13 -1 0', i % 2 ? p.line : blood, 1.43)
      c.restore()
    }
    for (let j = 0; j < 5; j++) {
      const tx = (j - 2) * 16 + 8 * rnd(),
        ty = -46 - rnd() * 29
      c.beginPath()
      c.moveTo(0, 1)
      c.bezierCurveTo(-3, -24, tx * 1.42, ty + 35, tx, ty)
      c.strokeStyle = j % 2 ? p.accent : ember
      c.lineWidth = 1.18
      c.stroke()
      c.fillStyle = j % 2 ? ember : p.line
      c.beginPath()
      c.ellipse(tx, ty, 3, 1.25, -0.47 + rnd() * 0.55, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
  }
  c.restore()
}

function voltage(c: Paper, p: Paint, d: string, w: number) {
  const { iris } = palette(p)
  c.save()
  c.lineJoin = 'bevel'
  line(c, d, p.primary + '4e', w * 9.4)
  line(c, d, p.primary, w * 4.2)
  line(c, d, iris, w * 2.1)
  line(c, d, p.line, w)
  c.restore()
}

// Two doors share a 1000 × 250 print plate. The measured seam spans x=519–523.
// The warm paper and the rear brushwork wrap around the movable portrait.
function river(c: Paper, p: Paint) {
  const { shadow, iris, dusk } = palette(p)
  const paper = p.line
  sweep(c, dusk, 447, 189, 8, 154, 96, 83)
  sweep(c, p.primary, 338, 87, -18, 210, 62, 29)
  sweep(c, paper, 536, 91, 60, 134, 136, 30)
  fill(c, 'M76 152Q182 48 374 39L508 0H881L903 130 560 218 227 194 279 161Q242 91 76 152Z', paper)
  sweep(c, shadow, 89, 120, 410, 8, 37, 9)
  fill(c, 'M128 0H423L263 66 135 106Z', wash(c, 0, 0, 0, 65, p.base, p.base, p.base + '00'))
  sweep(c, dusk, 178, 78, 391, 3, 38, -5)
  sweep(c, p.primary, 142, 84, 379, 4, 9, 0)
  sweep(c, p.accent, 231, 76, 371, 7, 5, 0)
  line(c, 'M232 64L381 9', iris, 0.83)
  sweep(c, paper, 207, 159, 430, 82, 152, -31)
  sweep(c, dusk, 331, 2, 251, 86, 16, 2)
  sweep(c, shadow, 331, 2, 266, 84, 9, 0)
  sweep(c, p.accent, 332, 4, 276, 73, 4, -1)
  drops(c, paper, 157, 95, 125, 37, 3.93, 72, -0.31)
  drops(c, shadow, 272, 116, 58, 26, 2.44, 61, -0.4)
  sweep(c, shadow, 308, 116, 7, 164, 54, 18)
  sweep(c, p.primary, 17, 182, 264, 92, 31, -15)
  sweep(c, shadow, 0, 183, 274, 96, 22, -19)
  sweep(c, paper, 8, 188, 202, 106, 15, -17)
  sweep(c, p.accent, 4, 198, 214, 116, 8, -7)
  line(c, 'M14 196L157 102M34 192Q141 86 281 87', iris, 0.94)
  voltage(c, p, 'M24 156L47 144 61 127 95 122 126 101 161 100 193 88', 0.84)
  line(c, 'M34 154L91 138 105 122 171 97M242 119L273 99 288 95 318 77', p.primary, 0.83)
  drops(c, p.line, 103, 131, 69, 28, 1.94, 54, -0.61)
  drops(c, p.accent, 65, 177, 70, 27, 2.56, 38, -0.55)
  falling(c, p, 268, 89, 0.98, -0.43)
  falling(c, p, 247, 109, 0.59, -0.18)
  falling(c, p, 311, 182, 0.86, 0.11)

  // Low brush tracks follow the sill. Keep the area above them quiet for type.
  sweep(c, dusk, 233, 239, 684, 183, 65, -11)
  sweep(c, p.primary, 228, 204, 666, 186, 46, -9)
  sweep(c, shadow, 243, 191, 651, 188, 30, -12)
  sweep(c, paper, 239, 189, 584, 163, 11, -6)
  sweep(c, p.accent, 247, 221, 484, 183, 8, -2)
  line(c, 'M245 222L437 191 542 194M263 222Q400 186 507 189', p.line, 1.02)
  voltage(c, p, 'M267 212L302 207 319 200 371 196 386 198 432 190 446 183 466 185', 0.64)
  drops(c, p.line, 349, 190, 79, 12, 1.73, 48, -0.12)
  drops(c, p.accent, 315, 201, 84, 15, 1.76, 61, -0.18)
  sweep(c, dusk, 740, 118, 958, 61, 97, -14)
  sweep(c, p.primary, 762, 96, 946, 162, 45, -15)
  sweep(c, paper, 740, 88, 966, 145, 81, -36)
  sweep(c, shadow, 806, 85, 956, 171, 53, -19)
  sweep(c, iris, 810, 108, 948, 192, 13, -13)
  sweep(c, p.accent, 851, 119, 947, 186, 8, -3)
  line(c, 'M834 116L941 169M846 114L928 176', paper, 0.77)
  drops(c, paper, 890, 128, 54, 36, 2.05, 57, 0.5)
  drops(c, p.accent, 896, 152, 53, 23, 2.73, 31, 0.52)
}

// Vary the ridge line between hand-positioned peaks. Closely spaced vertical
// brush marks break up the horizon into conifers, rock faces and drifting mist.
function bank(c: Paper, p: Paint, peaks: number[][], seed: number, depth: number) {
  const rnd = random(seed)
  const { shadow } = palette(p)
  const top = Math.min(...peaks.map((v) => v[1]))
  const bottom = Math.max(...peaks.map((v) => v[1])) + 14
  c.save()
  c.globalAlpha *= depth
  c.fillStyle = wash(c, 0, top - 3, 0, bottom, shadow, shadow + '91', shadow + '00')
  c.beginPath()
  c.moveTo(peaks[0][0], bottom)
  const hill: number[][] = []
  for (let i = 1; i < peaks.length; i++) {
    const [a, h] = peaks[i - 1],
      [b, j] = peaks[i]
    for (let x = a; x < b; x += 0.7) {
      const y =
        h +
        ((j - h) * (x - a)) / (b - a) +
        0.61 * Math.sin(x * 1.65) +
        0.79 * Math.cos(x * 0.43) +
        1.7 * (rnd() - 0.5)
      c.lineTo(x, y)
      hill.push([x, y])
    }
  }
  c.lineTo(peaks[peaks.length - 1][0], bottom)
  c.closePath()
  c.fill()
  c.fillStyle = shadow + '7e'
  c.beginPath()
  for (const [x, y] of hill) {
    const r = rnd(),
      h = 0.33 + r * r * 3.45
    c.moveTo(x - 0.41, y + 0.55)
    c.lineTo(x + 0.31, y + 0.24)
    c.lineTo(x + 0.14, y - h)
    c.closePath()
    if (rnd() < 0.3) {
      c.moveTo(x - 1, y + 1)
      c.lineTo(x - 0.2, y - 0.1)
      c.lineTo(x + 2.3, y + 4 + 6 * rnd())
      c.closePath()
    }
  }
  c.fill()
  c.restore()
}

// Ink mist and flying birds extend the left edge of the actual illustration
// into a hand-painted landscape. The opposite edge continues the wind in the hair.
function strand(c: Paper, p: Paint) {
  const { shadow, iris, dusk } = palette(p)
  const paper = wash(c, 323, 0, 488, 0, p.line + '00', p.line, '#f6dcc2', '#f6dcc200')
  fill(c, 'M291 46L480 14 485 161 302 165Z', paper)
  bank(
    c,
    p,
    [
      [305, 106],
      [329, 86],
      [336, 88],
      [346, 83],
      [365, 95],
      [375, 91],
      [399, 103],
      [425, 99],
      [443, 95],
      [455, 83],
      [459, 85],
      [466, 81],
      [474, 88],
      [480, 86],
      [518, 114],
    ],
    411,
    0.36,
  )
  bank(
    c,
    p,
    [
      [273, 118],
      [302, 95],
      [323, 98],
      [350, 87],
      [367, 82],
      [382, 94],
      [387, 91],
      [416, 112],
      [435, 117],
      [469, 100],
      [489, 105],
      [510, 116],
    ],
    68,
    0.66,
  )
  sweep(c, p.line, 307, 111, 423, 104, 6, 2)
  sweep(c, p.line, 475, 113, 292, 125, 14, 0)
  bank(
    c,
    p,
    [
      [251, 117],
      [280, 104],
      [289, 106],
      [299, 99],
      [324, 112],
      [335, 109],
      [368, 118],
      [400, 121],
    ],
    129,
    0.81,
  )

  drops(c, shadow + '60', 321, 106, 43, 18, 1.11, 49, -0.44)
  drops(c, shadow + '65', 373, 91, 38, 19, 1.24, 61, 0.46)
  flight(c, shadow, 414, 92, 0.55)
  flight(c, shadow, 444, 73, 0.31)
  flight(c, shadow, 380, 75, 0.23)
  // Unprinted gaps between successive banks are thin horizontal washes.
  sweep(c, p.line, 343, 112, 509, 107, 10, 1)
  sweep(c, shadow, 302, 118, 431, 116, 3, 1)
  sweep(c, p.accent, 327, 120, 468, 115, 3, 0)
  line(c, 'M292 121L397 121M310 125L409 123M346 114L408 112', p.accent, 0.55)
  falling(c, p, 464, 95, 0.89, 0.24)
  falling(c, p, 507, 85, 0.62, -0.21)
  falling(c, p, 432, 108, 0.52, -0.21)
  drops(c, p.accent, 492, 103, 33, 11, 1.96, 28, -0.64)
  // Layered edges below the sleeve, clear of the eye and the angular jaw.
  sweep(c, p.line, 313, 163, 474, 113, 51, 4)
  sweep(c, shadow, 323, 209, 497, 155, 26, 3)
  sweep(c, p.line, 345, 208, 504, 171, 14, 4)
  sweep(c, dusk, 370, 207, 519, 167, 17, 3)
  sweep(c, shadow, 332, 229, 550, 194, 38, -13)
  sweep(c, shadow, 332, 228, 586, 220, 20, 3)
  sweep(c, p.primary, 414, 216, 546, 184, 9, -5)
  sweep(c, p.accent, 403, 213, 548, 185, 6, -6)
  line(c, 'M305 220L503 158 M347 224L539 185M382 224L506 175', p.line, 0.75)
  drops(c, shadow, 476, 171, 46, 17, 3.05, 55, -0.54)
  drops(c, p.line, 507, 193, 43, 16, 1.93, 53, -0.24)
  drops(c, p.accent, 452, 180, 53, 12, 2.73, 42, -0.39)
  falling(c, p, 526, 180, 0.69, 0.02)
  falling(c, p, 497, 191, 0.62, 0.18)

  // Calligraphic strands wrap the rear corner and disappear in the lacquer.
  fill(
    c,
    'M799 0H969V250H821L839 191Q895 178 837 105L817 91Q866 59 859 40Q823 51 782 58Q824 48 844 25Z',
    wash(c, 855, 102, 931, 108, shadow, p.base, p.base),
  )
  fill(c, 'M773 0H964L927 45Q830 27 807 58Z', wash(c, 0, 6, 0, 53, p.base, p.base + '00'))
  sweep(c, p.base, 867, 138, 947, 232, 38, -5)
  sweep(c, p.primary, 847, 124, 951, 207, 21, -8)
  sweep(c, shadow, 860, 135, 948, 190, 25, -6)
  sweep(c, p.line, 849, 124, 951, 190, 9, -7)
  sweep(c, p.accent, 864, 139, 939, 180, 5, -4)
  drops(c, p.line, 894, 175, 48, 19, 1.58, 41, 0.43)
  drops(c, p.accent, 894, 176, 39, 28, 2.7, 23, 0.57)

  sweep(c, shadow, 945, 4, 791, 116, 61, 12)
  sweep(c, dusk, 930, 49, 789, 93, 30, 8)
  sweep(c, p.line, 920, 46, 790, 101, 8, 7)
  sweep(c, shadow, 896, 61, 752, 97, 28, 23)
  sweep(c, p.primary, 864, 57, 756, 91, 10, 15)
  sweep(c, p.line, 912, 72, 794, 104, 7, 9)
  // Break up the paper field right under the quarter glass.
  sweep(c, shadow, 906, 17, 733, 85, 26, 8)
  sweep(c, dusk, 922, 11, 751, 77, 13, 5)
  sweep(c, p.accent, 875, 18, 750, 78, 6, 2)
  line(c, 'M765 74Q814 54 871 22 M806 48L888 12', p.line, 1.06)
  drops(c, p.primary, 799, 59, 37, 26, 2.35, 54, -0.51)
  drops(c, p.accent, 813, 58, 46, 19, 2.22, 32, -0.31)
  sweep(c, p.base, 823, 83, 949, 140, 62, -4)
  sweep(c, dusk, 853, 64, 942, 164, 31, -4)
  sweep(c, p.primary, 860, 90, 939, 148, 14, -5)
  sweep(c, iris, 845, 103, 941, 163, 9, -5)
  sweep(c, p.line, 841, 107, 958, 171, 7, -7)
  line(c, 'M772 98Q859 89 903 51M814 115Q851 79 941 116M864 99Q886 99 922 139', iris, 0.99)
  line(c, 'M781 103Q854 81 862 36M823 99Q846 54 930 45', p.accent, 0.9)
  voltage(c, p, 'M847 91L884 104 898 104 915 125 931 131', 0.86)
  drops(c, p.line, 881, 94, 36, 32, 2.34, 33, 0.79)
  falling(c, p, 883, 63, 0.92, -0.23)
  falling(c, p, 909, 178, 0.97, 0.64)
  falling(c, p, 930, 189, 0.38, 0.52)
}

function bloom(c: Paper, p: Paint) {
  lycoris(c, p, 220, 114, 0.53, 0.3)
  lycoris(c, p, 173, 111, 0.29, -0.27)
  drops(c, p.line, 191, 98, 44, 23, 1.21, 37, -0.44)
  drops(c, p.accent, 227, 96, 60, 24, 2.21, 54, -0.26)
  falling(c, p, 274, 162, 0.79, -0.23)
  falling(c, p, 295, 183, 0.57, 0.24)
  falling(c, p, 845, 69, 0.87, -0.15)
  falling(c, p, 808, 89, 0.52, 0.24)
  // Return both prints to the lacquer at the physical rear bumper join.
  fill(c, 'M892 210L927 46 981 36 981 238Z', wash(c, 903, 0, 949, 0, p.base + '00', p.base + '34', p.base))
}

function halo(c: Paper, p: Paint) {
  const { shadow, dusk, mist, iris } = palette(p)
  const bone = p.line
  // A loose ring of ivory ink over the coloured lacquer.
  sweep(c, p.primary, 263, 646, 663, 166, 98, -70)
  sweep(c, dusk, 174, 504, 715, 238, 101, -173)
  sweep(c, shadow, 222, 451, 630, 185, 49, -107)
  sweep(c, p.primary, 263, 425, 637, 164, 19, -92)
  sweep(c, iris, 228, 474, 542, 213, 11, -74)
  line(c, 'M248 370Q363 194 606 200M295 312Q423 166 625 203', bone, 1.81)
  drops(c, bone, 361, 248, 123, 57, 4.6, 82, -0.56)
  sweep(c, iris, 725, 183, 272, 622, 71, 154)
  sweep(c, mist, 302, 623, 766, 242, 191, -169)
  sweep(c, bone, 681, 246, 304, 585, 125, 131)
  fill(
    c,
    'M472 634C371 636 290 581 275 493C307 565 350 587 419 599C303 562 293 472 313 406C362 256 556 253 648 345C698 399 677 475 642 510Q678 448 646 421C637 564 550 546 472 634Z',
    bone,
  )
  sweep(c, mist, 280, 593, 746, 260, 88, 109)
  sweep(c, p.primary, 322, 658, 799, 180, 82, 110)
  sweep(c, iris, 699, 409, 400, 644, 19, -55)
  sweep(c, dusk, 317, 648, 747, 314, 28, 69)
  drops(c, bone, 300, 449, 146, 210, 8.6, 145, 0.46)
  drops(c, p.primary, 672, 470, 103, 213, 8, 117, 0.7)
  drops(c, shadow, 358, 340, 97, 149, 6.3, 108, 0.73)
  // A broken vermilion brush ring, leaving the ivory paper open for birds.
  sweep(c, p.accent, 306, 461, 545, 305, 53, -66)
  sweep(c, p.accent, 350, 361, 617, 387, 31, -79)
  sweep(c, p.accent, 326, 465, 406, 338, 9, -20)
  sweep(c, bone, 375, 311, 588, 380, 10, -36)
  drops(c, p.accent, 378, 364, 77, 60, 5.2, 68, -0.25)
  fill(
    c,
    'M301 477L361 424 384 422 402 402 409 409 424 403 459 422 522 392 529 394 534 381 571 397 586 393 605 421 509 453Z',
    wash(c, 0, 377, 0, 449, shadow, shadow + '12'),
  )
  line(c, 'M309 450A161 161 0 0 1 601 340M438 273Q514 256 574 305', p.accent, 2.46)
  flight(c, shadow, 437, 381, 1.55)
  flight(c, shadow, 531, 345, 0.78)
  sweep(c, shadow, 177, 584, 846, 224, 84, 5)
  sweep(c, shadow, 206, 635, 725, 293, 133, 12)
  sweep(c, p.base, 174, 587, 735, 315, 87, -25)
  sweep(c, p.primary, 228, 570, 756, 263, 29, -5)
  sweep(c, bone, 759, 256, 203, 590, 11, 0)
  sweep(c, p.accent, 762, 267, 220, 584, 7, 0)
  sweep(c, bone, 540, 609, 258, 634, 14, -32)
  line(c, 'M344 299Q467 222 597 311M361 286Q462 226 578 288M411 263Q559 218 684 362', p.primary, 1.69)
  line(c, 'M458 638Q669 610 728 375M489 622Q701 580 740 298M694 232Q774 465 564 625', iris, 1.22)
  line(c, 'M178 613L812 247M310 475L762 247', mist, 1.32)
  line(c, 'M534 495L671 350 618 381 699 277', p.accent, 1.88)
  voltage(c, p, 'M205 635L331 504 420 477 490 428 455 428 636 338 676 312 724 295 781 227', 2.22)
  voltage(c, p, 'M345 501L366 477 375 443 433 410 434 399 506 343M524 395L585 382 674 329 747 308', 0.97)
  drops(c, mist, 433, 442, 252, 44, 3.1, 119, -0.53)
  drops(c, p.accent, 641, 357, 132, 56, 6, 88, -0.43)
  // A darker bed separates the flower from the lightning stroke.
  sweep(c, shadow, 420, 590, 703, 364, 67, -12)
  sweep(c, dusk, 669, 366, 367, 613, 31, -11)
  sweep(c, p.accent, 705, 330, 356, 595, 12, 2)
  line(c, 'M256 582L755 280M365 546L644 388', p.line, 2.31)
  lycoris(c, p, 548, 508, 1.19, 0.37)
  lycoris(c, p, 641, 460, 0.59, 1.09)
  falling(c, p, 324, 455, 1.56, -0.48)
  falling(c, p, 402, 554, 1.73, 0.22)
  falling(c, p, 482, 585, 0.86, 0.59)
  falling(c, p, 701, 354, 1.45, -0.58)
  falling(c, p, 615, 294, 0.95, 0.29)
  falling(c, p, 536, 242, 1.48, -0.34)
}

// The hood cut runs through to the two narrow outer fenders. These stay
// visible on cars with a non-paintable carbon centre panel.
function fenders(c: Paper, p: Paint) {
  const { dusk, iris, shadow } = palette(p)
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) {
      c.translate(1000, 0)
      c.scale(-1, 1)
    }
    sweep(c, dusk, 79, 81, 362, 691, 98, 74)
    sweep(c, p.primary, 127, 123, 306, 641, 58, 41)
    sweep(c, shadow, 48, 144, 226, 634, 27, 43)
    sweep(c, p.primary, 61, 175, 210, 611, 21, 36)
    sweep(c, iris, 94, 200, 193, 529, 9, 28)
    sweep(c, shadow, 194, 545, 82, 201, 11, -18)
    line(c, 'M64 186Q70 369 185 534 M88 302L99 351 137 430', p.line, 1.31)
    drops(c, p.line, 108, 348, 104, 22, 4.07, 41, 1.2)
    sweep(c, shadow, 127, 101, 351, 696, 54, 41)
    sweep(c, iris, 98, 104, 267, 563, 24, 28)
    sweep(c, p.line, 185, 310, 285, 606, 11, 16)
    sweep(c, p.accent, 105, 153, 266, 570, 9, 18)
    line(c, 'M146 152Q189 476 338 646 M164 233Q196 491 304 612', p.primary, 2.1)
    line(c, 'M78 163Q157 545 331 647 M256 533L291 604 333 628', iris, 1.34)
    voltage(c, p, 'M87 123L129 197 141 246 155 264 152 287 194 361 186 344 192 401 223 434 231 465', 1.58)
    drops(c, iris, 176, 348, 152, 36, 5, 59, 1.11)
    drops(c, p.accent, 195, 354, 147, 29, 3.6, 44, 1.26)
    c.restore()
  }
  falling(c, p, 203, 369, 1.42, 1.54)
  falling(c, p, 173, 293, 0.85, 0.91)
  falling(c, p, 835, 256, 1.35, -1.13)
  falling(c, p, 790, 396, 0.87, -0.64)
}

// Staggered opposing strokes, leaving a dark recess around the intake.
function nose(c: Paper, p: Paint) {
  const { dusk, iris, shadow, mist } = palette(p)
  c.save()
  c.translate(42, 0)
  c.scale(0.916, 1)
  sweep(c, dusk, 169, 353, 580, 246, 65, -8)
  sweep(c, shadow, 187, 360, 528, 237, 50, -3)
  sweep(c, p.primary, 182, 364, 469, 240, 55, -9)
  sweep(c, iris, 180, 349, 548, 241, 34, 4)
  sweep(c, p.line, 196, 350, 553, 243, 21, 2)
  sweep(c, shadow, 184, 371, 630, 229, 26, 8)
  sweep(c, p.accent, 178, 364, 487, 268, 9, 7)
  line(c, 'M197 371L358 303 473 271 M207 345L303 300 382 280 484 238', iris, 0.99)
  line(c, 'M182 370L405 291 M322 305L614 227', p.line, 0.77)
  voltage(c, p, 'M207 332L244 320 268 294 283 295 320 279 368 275 387 263 457 251', 1.12)
  drops(c, p.line, 275, 311, 78, 25, 3.02, 65, -0.52)
  drops(c, shadow, 268, 325, 69, 13, 2.32, 43, -0.4)

  sweep(c, dusk, 833, 367, 516, 249, 88, 16)
  sweep(c, p.primary, 814, 355, 535, 262, 47, 8)
  sweep(c, shadow, 831, 341, 579, 228, 41, 8)
  sweep(c, iris, 834, 360, 595, 239, 21, 13)
  sweep(c, mist, 796, 333, 571, 246, 14, 4)
  sweep(c, shadow, 840, 365, 586, 268, 37, 11)
  sweep(c, p.accent, 793, 368, 583, 259, 10, 8)
  line(c, 'M820 360L671 285 577 253 M635 266L703 298 811 331', p.line, 1.01)
  voltage(c, p, 'M795 340L770 315 742 300 736 286 687 281 652 265 601 254', 1.48)
  drops(c, p.accent, 748, 326, 76, 21, 3.4, 44, 0.51)
  drops(c, p.line, 728, 280, 71, 18, 2.74, 49, 0.49)
  // A vermilion after-image ties the two light cuts together.
  sweep(c, p.primary, 667, 279, 347, 313, 17, -8)
  sweep(c, p.accent, 713, 264, 283, 328, 8, -8)
  line(c, 'M333 332L616 292 M407 321L663 276', p.accent, 1.14)
  falling(c, p, 421, 307, 0.95, 0.04)
  falling(c, p, 581, 279, 0.67, 0.19)
  falling(c, p, 330, 341, 0.72, -0.38)
  falling(c, p, 668, 325, 0.82, 0.91)
  sweep(c, p.primary, 190, 405, 424, 374, 20, -9)
  sweep(c, p.primary, 810, 405, 622, 369, 16, 5)
  line(c, 'M201 408L398 383 M798 410L647 383', iris, 1.16)
  c.restore()
}

// The far bank sits below the rear glass. A narrow water reflection in the
// lower third joins both corners without drawing across the number plate.
function wake(c: Paper, p: Paint) {
  const { dusk, iris, shadow, mist, blood } = palette(p)
  const ink = wash(c, 0, 32, 0, 105, shadow, dusk, p.base)
  fill(
    c,
    'M161 102L262 87 296 70 318 76 358 62 378 61 419 77 446 73 478 80 530 86 571 79 599 82 623 76 648 73 669 56 700 72 718 71 839 102Z',
    ink,
  )
  bank(
    c,
    p,
    [
      [295, 88],
      [339, 66],
      [357, 70],
      [377, 61],
      [385, 67],
      [438, 82],
      [467, 81],
      [504, 95],
    ],
    21,
    0.7,
  )
  bank(
    c,
    p,
    [
      [515, 93],
      [562, 78],
      [578, 81],
      [615, 73],
      [633, 76],
      [672, 56],
      [688, 69],
      [725, 76],
      [743, 95],
    ],
    15,
    0.64,
  )
  sweep(c, p.accent, 582, 84, 702, 64, 5, 0)
  fill(
    c,
    'M117 109L281 98 326 82 356 85 386 75 403 78 459 93 499 96 536 95 581 85 608 89 628 81 647 82 692 67 720 80 790 103Z',
    shadow,
  )
  line(
    c,
    'M220 99L290 90 335 74 352 74 377 65 428 82 435 80 M556 94L608 88 632 79 647 80 693 67 742 91',
    iris,
    0.97,
  )
  line(c, 'M547 90L634 89 683 88 M580 93L665 92 M609 95L644 96', p.accent, 1.53)
  line(c, 'M321 94L469 90M396 95L533 95M388 86L485 87M540 86L621 83', iris, 0.86)
  sweep(c, p.primary, 344, 86, 491, 88, 4, 0)
  flight(c, iris, 637, 69, 0.28)
  flight(c, iris, 386, 60, 0.46)
  sweep(c, dusk, 91, 310, 373, 114, 86, -10)
  sweep(c, p.primary, 108, 299, 362, 116, 40, -7)
  sweep(c, mist, 120, 276, 340, 144, 40, 7)
  sweep(c, shadow, 124, 287, 376, 126, 37, 9)
  sweep(c, blood, 129, 304, 331, 151, 16, 12)
  sweep(c, p.accent, 165, 277, 335, 128, 8, 9)
  line(c, 'M122 256L193 232 262 165 348 143 M157 295L284 186 361 150', iris, 1.18)
  drops(c, p.line, 255, 187, 92, 36, 4.27, 75, -0.61)
  drops(c, p.accent, 237, 207, 92, 40, 3.67, 53, -0.56)
  sweep(c, dusk, 881, 271, 613, 128, 98, 23)
  sweep(c, p.primary, 907, 272, 660, 133, 49, 9)
  sweep(c, shadow, 887, 271, 646, 102, 42, 20)
  sweep(c, p.line, 864, 262, 646, 121, 27, 19)
  sweep(c, shadow, 870, 269, 651, 130, 24, 12)
  sweep(c, iris, 848, 269, 678, 140, 12, 13)
  voltage(c, p, 'M855 252L816 213 793 206 768 181 743 178 709 149 673 147', 1.63)
  line(c, 'M687 143L755 181 748 175 787 182 810 207 M726 141L775 171 810 181 855 231', iris, 1.1)
  drops(c, p.line, 756, 186, 94, 27, 3.84, 69, 0.52)
  sweep(c, p.accent, 836, 262, 617, 142, 9, 8)
  // Splashes at the waterline.
  sweep(c, dusk, 882, 282, 131, 311, 53, 42)
  sweep(c, p.primary, 840, 294, 236, 289, 25, 41)
  sweep(c, iris, 843, 291, 156, 298, 11, 38)
  sweep(c, mist, 744, 293, 161, 297, 13, 32)
  sweep(c, shadow, 148, 299, 806, 293, 18, -34)
  sweep(c, p.accent, 154, 313, 817, 289, 10, -22)
  line(c, 'M158 323Q478 251 840 328M289 314Q491 275 720 301', p.primary, 1.55)
  line(c, 'M198 326Q453 271 771 306 M348 287L559 275', iris, 1.05)
  drops(c, p.line, 596, 272, 142, 13, 2.09, 42, 0.02)
  drops(c, p.accent, 359, 282, 92, 19, 3.04, 55, -0.22)
  lycoris(c, p, 280, 226, 0.84, 0.46)
  lycoris(c, p, 208, 249, 0.53, -0.65)
  falling(c, p, 381, 253, 1.38, 0.45)
  falling(c, p, 452, 229, 0.84, 0.12)
  falling(c, p, 570, 247, 1.1, 0.57)
  falling(c, p, 648, 238, 0.78, 0.31)
  falling(c, p, 687, 203, 1.11, -0.54)
  falling(c, p, 745, 243, 1.65, -0.19)
  falling(c, p, 790, 289, 1.42, 0.12)
  fill(c, 'M78 118L164 226 157 360H78Z', wash(c, 126, 0, 166, 0, p.base, p.base + '41', p.base + '00'))
  fill(c, 'M922 118L836 226 843 360H922Z', wash(c, 874, 0, 834, 0, p.base, p.base + '41', p.base + '00'))
}

// The glass-roof Model 3 exposes only two 3–4% wide metal rails, each
// curving from 13% at the back to 5% at the windscreen. Ink follows those
// measured centre lines. The central seal is reserved for painted roofs.
function rails(c: Paper, p: Paint) {
  const { shadow, dusk, iris } = palette(p)
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) {
      c.translate(1000, 0)
      c.scale(-1, 1)
    }
    fill(c, 'M127 6C146 416 106 1048 31 1496C90 1394 155 537 152 318L135 451Z', dusk)
    fill(c, 'M137 30C139 425 114 1041 46 1494Q113 1196 124 881L109 995Q148 465 137 30', p.primary)
    fill(c, 'M32 1495Q113 1160 113 817L92 982 113 647 108 1200 87 1119Z', shadow)
    line(c, 'M129 5C131 597 119 952 45 1497', iris, 4.7)
    line(c, 'M144 0C142 511 115 1127 53 1494', p.primary, 5.4)
    line(c, 'M114 4C151 339 93 1030 58 1484', p.accent, 3.55)
    sweep(c, p.primary, 138, 218, 113, 701, 43, 6)
    sweep(c, p.line, 123, 79, 116, 614, 14, -7)
    sweep(c, shadow, 124, 282, 139, 769, 21, 6)
    sweep(c, p.accent, 130, 370, 125, 971, 11, 6)
    line(c, 'M135 195L120 352 136 410 113 625 126 742 109 809', p.line, 1.76)
    sweep(c, p.primary, 95, 1175, 133, 567, 20, 2)
    sweep(c, iris, 93, 1083, 118, 765, 13, -4)
    sweep(c, shadow, 105, 1118, 125, 657, 14, -5)
    sweep(c, p.accent, 61, 1402, 110, 811, 14, 8)
    sweep(c, p.line, 49, 1444, 99, 1018, 9, 6)
    line(c, 'M71 1412L81 1226 94 1187 89 1138 105 992 115 953', iris, 2.64)
    drops(c, p.line, 121, 584, 191, 28, 4, 48, 1.62)
    drops(c, p.accent, 90, 1138, 123, 26, 4.17, 40, 1.71)
    c.restore()
  }
}

function ripple(c: Paper, p: Paint) {
  const { dusk, shadow, iris, mist } = palette(p)
  // A single flower floating on a dark pool, seen from directly above.
  sweep(c, dusk, 328, 1003, 640, 352, 153, -256)
  sweep(c, p.primary, 271, 902, 620, 373, 58, -173)
  sweep(c, mist, 613, 406, 288, 973, 44, 181)
  sweep(c, shadow, 607, 371, 324, 1026, 34, 232)
  sweep(c, p.primary, 642, 431, 375, 1017, 109, -195)
  sweep(c, iris, 676, 471, 317, 1032, 36, -165)
  sweep(c, p.line, 628, 450, 377, 946, 20, -202)
  sweep(c, p.accent, 655, 465, 362, 1001, 15, -188)
  line(
    c,
    'M293 877C58 471 643 201 776 592M300 481C581 137 1003 728 649 916M643 966Q428 1072 296 889',
    dusk,
    5.3,
  )
  line(
    c,
    'M320 871C84 503 557 256 730 541M485 988C701 951 850 706 727 555M340 937Q263 873 257 775',
    iris,
    1.65,
  )
  line(
    c,
    'M400 459C550 373 736 531 709 726M435 953Q281 882 273 698 M283 901Q346 976 433 992',
    p.accent,
    2.35,
  )
  drops(c, iris, 303, 537, 133, 93, 8, 67, -0.67)
  drops(c, p.line, 665, 867, 156, 76, 5.1, 80, -0.72)
  drops(c, p.accent, 626, 520, 134, 72, 7.45, 57, 0.9)
  sweep(c, p.primary, 295, 772, 713, 621, 110, 12)
  sweep(c, dusk, 683, 593, 266, 815, 65, 15)
  sweep(c, shadow, 251, 779, 749, 563, 23, 20)
  sweep(c, p.line, 310, 769, 765, 591, 5, 4)
  lycoris(c, p, 512, 692, 2.18, 0.37)
  lycoris(c, p, 627, 764, 1.09, 1.36)
  falling(c, p, 311, 601, 1.5, -0.53)
  falling(c, p, 370, 735, 1.34, 0.9)
  falling(c, p, 561, 881, 1.81, 0.53)
  falling(c, p, 447, 830, 0.96, 0.16)
  falling(c, p, 646, 404, 1.34, -0.57)
  falling(c, p, 661, 962, 1.42, -0.34)
}

// On a short door the lettering can move independently of the large white sweep.
// The small, matching strike travels with it to preserve contrast over dark hair.
function paper(c: Paper, p: Paint) {
  const bone = mix(p.line, '#f6dcc2', 0.69)
  fill(
    c,
    'M4 29L291 13 183 10 959 21 935 25 998 22 917 63 916 131 949 132 904 144 980 146 857 157 437 159 302 168 64 168 98 156 22 161 81 138 77 49Z',
    bone,
  )
  sweep(c, bone, 866, 43, 994, 5, 17, 1)
  sweep(c, bone, 133, 133, 2, 176, 32, 2)
  line(c, 'M156 165L63 170M745 165L995 149M915 17L712 12', bone, 2.2)
}

// The round sun is a separate impression, partly occluded by the flying hair.
// Draw at the portrait's aspect ratio so both sides retain their registration.
function sun(c: Paper, p: Paint) {
  const { blood, shadow, ember } = palette(p)
  c.save()
  c.translate(684, 210)
  c.scale(0.84, 0.84)
  c.save()
  c.beginPath()
  c.arc(0, 0, 161, 0, Math.PI * 2)
  c.clip()
  fill(c, 'M-164 -164H164V164H-164Z', wash(c, 0, -161, 0, 160, blood, p.accent, p.accent, ember))
  const rnd = random(1291)
  for (let i = 0; i < 97; i++) {
    const y = rnd() * 320 - 160
    c.fillStyle = i % 2 ? blood + '30' : p.line + '24'
    c.fillRect(rnd() * 378 - 210, y, 14 + rnd() * 93, 0.3 + rnd() * 1.2)
  }
  drops(c, blood + '7e', 45, -30, 183, 133, 2.9, 429, -0.17)
  drops(c, p.line + 'ae', 96, -13, 132, 96, 1.55, 119, -0.4)
  fill(
    c,
    'M-148 69L-32 48 8 51 57 32 79 34 116 22 133 24 174 8V185H-161Z',
    wash(c, 0, 25, 0, 76, blood, blood + '00'),
  )
  sweep(c, blood, 180, 44, -34, 53, 16, 0)
  line(c, 'M24 49L157 35M85 48L71 49M106 30L149 26', p.line, 0.91)
  c.restore()
  line(c, 'M-56 -165A175 175 0 0 1 167 -54M82 -143A166 166 0 0 1 157 49', p.accent, 2.65)
  line(c, 'M121 -135A184 184 0 0 1 183 21M40 -126A132 132 0 0 1 84 -101', p.line, 1.86)
  sweep(c, p.line, 208, -28, 50, -16, 10, 1)
  sweep(c, p.accent, 233, -41, 111, -22, 5, 3)
  flight(c, shadow, 34, -39, 0.95)
  flight(c, shadow, 100, -76, 0.49)
  drops(c, p.accent, 159, -67, 48, 84, 3.3, 54, 0.2)
  c.restore()
}

// Both doors show the same eye, earring and shoulder plate. Keep these layers
// upright and translate their shared centre when the car side is mirrored.
const ratio = 1672 / 941
const portrait = { x: 0.615, y: 0.536, width: 0.391, readable: true }
const eyeX = 557 / 1672
const eyeY = 360.5 / 941
const gleamScale = 0.62
const pupil = {
  x: portrait.x,
  y: portrait.y + ((eyeY - 0.5) * portrait.width * 4) / ratio,
  width: portrait.width * gleamScale,
  readable: true,
}

function glint(c: Paper, p: Paint) {
  c.save()
  c.translate((0.5 + (eyeX - 0.5) / gleamScale) * 1000, 125)
  const shimmer = mix(p.primary, '#cf86ff', 0.82)
  // Grazing light across the outer lash. Leave the diamond pupil visible.
  fill(c, 'M-223 -57L-146 -50 -86 -32 -48 -21 -98 -30 -150 -46Z', shimmer)
  fill(c, 'M-170 -51L-117 -42 -61 -27 -103 -35Z', '#fff8ff')
  fill(c, 'M-24 1Q-18 17 -4 16L18 14Q-8 26 -24 1Z', shimmer)
  fill(c, 'M-8 0L-3 -8 6 -1 1 8Z', '#611ca829')
  fill(c, 'M-27 5L-13 3 -9 -4 -8 3 1 4 -8 7 -12 13 -13 7Z', '#fff4ff')
  c.restore()
}

const title = { x: 0.377, y: 0.599, rotation: -8 }

const acheron: Edition = {
  name: '一刃渡川',
  paint: {
    base: '#19141f',
    primary: '#6f38ab',
    accent: '#ed3523',
    line: '#f6dcc2',
    coat: 0.69,
    metal: 0.19,
    finish: 'satin',
  },
  wheels: { style: 'split', color: '#706574', finish: 'polished' },
  parts: {
    river: { name: '雾墨远山', ratio: 4, draw: river },
    strand: {
      name: '飞墨归雁',
      ratio: 4 * 0.73,
      draw: (c, p) => {
        c.scale(1 / 0.73, 1 / 0.73)
        c.translate(-241, 0)
        strand(c, p)
      },
    },
    sun: { name: '朱日寒鸦', ratio, draw: sun },
    glint: { name: '紫曜流光', ratio: 4, draw: glint },
    paper: { name: '飞白签', ratio: 5.35, draw: paper },
    bloom: { name: '彼岸花丛', ratio: 4, draw: bloom },
    halo: { name: '惊鸿断雨', ratio: 4 / 3, draw: halo },
    fins: { name: '引雷双锋', ratio: 4 / 3, draw: fenders },
    wake: { name: '彼岸暮潮', ratio: 2, draw: wake },
    arc: { name: '电光掠影', ratio: 2, draw: nose },
    rails: { name: '雨线双弧', ratio: 2 / 3, draw: rails },
    ripple: { name: '忘川浮花', ratio: 2 / 3, draw: ripple },
  },
  layers: [
    { part: 'river', x: 0.5, y: 0.5, width: 1 },
    { part: 'sun', slot: 'main-sun', ...portrait },
    { main: true, ...portrait },
    { part: 'strand', slot: 'main-locks', x: 0.606, y: 0.5, width: 0.73 },
    { part: 'glint', slot: 'main-glint', ...pupil },
    { part: 'bloom', x: 0.5, y: 0.5, width: 1 },
    { part: 'paper', slot: 'title-paper', ...title, width: 0.216 },
    {
      text: 'ACHERON',
      ...title,
      width: 0.177,
      ratio: 6.2,
      font: 'serif',
      spacing: 7,
      color: '#231923',
      stroke: '#231923',
      outline: 3.3,
    },
    { part: 'fins', face: 'hood', x: 0.5, y: 0.5, width: 1 },
    { part: 'rails', face: 'roof', x: 0.5, y: 0.5, width: 1 },
    { part: 'ripple', face: 'roof', x: 0.5, y: 0.5, width: 1 },
    { part: 'halo', face: 'hood', x: 0.5, y: 0.5, width: 1 },
    { part: 'wake', face: 'rear', x: 0.5, y: 0.5, width: 1 },
    { part: 'arc', face: 'front', x: 0.5, y: 0.5, width: 1 },
  ],
}
export default acheron
