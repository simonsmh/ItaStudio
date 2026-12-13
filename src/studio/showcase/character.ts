import { printRatios } from '../types'
import { Drawing, gradient, outline, type Panel, type XY } from './drawing'

// Draw a tapered leaf or round petal in physical coordinates. The controls
// remain editable pen handles when the design opens on a different screen.
function leaf(
  d: Drawing,
  face: Panel,
  key: string,
  x: number,
  y: number,
  angle: number,
  size: number,
  ink: string,
  round = false,
  group?: string,
) {
  const a = (angle * Math.PI) / 180,
    c = Math.cos(a) * size,
    s = Math.sin(a) * size
  const at = (u: number, v: number): XY => [x + u * c - v * s, y + (u * s + v * c) * printRatios[face]]
  const r = round ? 0.37 : 0.21
  d.path(
    key,
    face,
    [
      at(0, 0),
      [...at(0.22, -r), ...at(round ? 1 : 0.69, -r), ...at(1, 0)],
      [...at(round ? 1 : 0.62, r), ...at(0.18, r), ...at(0, 0)],
    ],
    ink,
    group ? { group } : undefined,
  )
}
function flower(
  d: Drawing,
  face: Panel,
  key: string,
  x: number,
  y: number,
  size: number,
  angle: number,
  ink: string,
  eye: string,
) {
  for (let i = 0; i < 5; i++) {
    const tip = key === 'lily' && i === 0
    leaf(
      d,
      face,
      tip ? 'petal' : key + '-' + i,
      x,
      y,
      angle + i * 72,
      size,
      ink,
      true,
      tip ? undefined : key,
    )
  }
  d.disc(key + '-eye', face, x, y, size * 0.41, eye, { group: key })
}

export function dew(d: Drawing) {
  d.labels = {
    vine: '薄荷藤蔓',
    silk: '柔光丝带',
    blade: '薄荷叶',
    sprig: '薄荷叶',
    bud: '花瓣',
    dew: '花瓣',
    'dew-eye': '花蕊',
    'dew2-eye': '花蕊',
    bead: '露珠',
    seed: '露珠',
    stem: '金色花茎',
    leaf: '薄荷叶',
    lily: '花瓣',
    'lily-eye': '花蕊',
    'bud-eye': '花蕊',
    spray: '薄荷藤蔓',
  }
  const [ivory, violet, mint, gold] = d.colors
  const leafGreen = '#53a99f',
    lilac = '#b09ad3',
    petal = '#dac6ee'
  d.finish(
    { finish: 'satin', metal: 0.21, paintEffect: 'pearl', coat: 0.72 },
    { style: 'split', color: '#b7abaf', finish: 'polished' },
    { preset: 'neutral', angle: -34, width: 0.86, fill: 0.84, floor: 0.48 },
    0.06,
  )
  // Keep the full height of the front door available to the serif wordmark.
  d.path(
    'vine',
    'left',
    [
      [0.203, 0.551],
      [0.294, 0.55, 0.376, 0.964, 0.594, 0.55],
      [0.746, 0.239, 0.895, 0.092, 1.04, 0.279],
      [1.04, 0.974],
      [0.195, 0.9],
    ],
    gradient(mint, leafGreen, -25),
  )
  d.path(
    'silk',
    'left',
    [
      [0.213, 0.735],
      [0.413, 0.824, 0.602, 0.75, 0.762, 0.47],
      [0.722, 0.778, 0.413, 0.93, 0.213, 0.735],
    ],
    '#d0eada',
  )
  d.line(
    'stem',
    'left',
    [
      [0.224, 0.52],
      [0.315, 0.632, 0.366, 0.948, 0.551, 0.583],
      [0.693, 0.329, 0.876, 0.039, 1.042, 0.243],
    ],
    gold,
    0.0035,
  )
  leaf(d, 'left', 'blade1', 0.28, 0.636, -141, 0.107, leafGreen)
  leaf(d, 'left', 'blade2', 0.287, 0.632, -100, 0.058, mint)
  leaf(d, 'left', 'blade3', 0.333, 0.691, -138, 0.072, mint)
  leaf(d, 'left', 'blade4', 0.281, 0.649, 38, 0.104, leafGreen)
  d.portrait(0.611, 0.517, 0.479, { effects: { mask: { shape: 'fade', x: 0.68, width: 0.173 } } })
  leaf(d, 'left', 'sprig', 0.853, 0.31, -8, 0.081, mint)
  leaf(d, 'left', 'bud', 0.847, 0.314, -53, 0.031, ivory)
  flower(d, 'left', 'dew', 0.31, 0.629, 0.032, 24, ivory, gold)
  flower(d, 'left', 'dew2', 0.885, 0.364, 0.019, 31, ivory, gold)
  d.text('title', 'left', 'LILY', 0.389, 0.514, 0.149, 0.172, violet, {
    font: 'race',
    spacing: 2,
    slot: 'title',
  })
  d.disc('bead', 'left', 0.473, 0.569, 0.009, gold)
  d.disc('seed', 'left', 0.37, 0.363, 0.013, lilac)
  // A spray on the offside of the hood leaves the centre visually quiet.
  d.line(
    'stem',
    'hood',
    [
      [0.135, -0.083],
      [0.15, 0.31, 0.153, 0.583, 0.646, 0.803],
    ],
    gold,
    0.009,
  )
  leaf(d, 'hood', 'leaf-1', 0.28, 0.502, -128, 0.283, mint)
  leaf(d, 'hood', 'leaf-2', 0.266, 0.481, -71, 0.192, leafGreen)
  leaf(d, 'hood', 'leaf-3', 0.398, 0.637, -39, 0.174, mint)
  leaf(d, 'hood', 'leaf-4', 0.4, 0.681, 9, 0.238, leafGreen)
  flower(d, 'hood', 'lily', 0.338, 0.505, 0.151, -32, petal, gold)
  flower(d, 'hood', 'bud', 0.489, 0.709, 0.083, -64, ivory, gold)
  d.line(
    'stem',
    'roof',
    [
      [0.183, 0.25],
      [0.42, 0.37, 0.327, 0.63, 0.193, 0.881],
    ],
    gold,
    0.011,
  )
  leaf(d, 'roof', 'leaf-1', 0.247, 0.769, -67, 0.264, mint)
  leaf(d, 'roof', 'leaf-2', 0.247, 0.769, -20, 0.2, leafGreen)
  for (const face of ['front', 'rear'] as const) {
    for (const sign of [-1, 1]) {
      const a = (x: number) => 0.5 + sign * x
      d.path(
        'spray' + sign,
        face,
        [
          [a(0.54), 0.241],
          [a(0.352), 0.344, a(0.427), 0.72, a(0.128), 0.8],
          [a(0.5), 0.788],
          [a(0.57), 0.248],
        ],
        mint,
      )
      d.line(
        'stem' + sign,
        face,
        [
          [a(0.543), 0.21],
          [a(0.286), 0.296, a(0.444), 0.703, a(0.097), 0.768],
        ],
        gold,
        0.009,
      )
    }
  }
}

export function wolf(d: Drawing) {
  d.labels = {
    fender: '蓝色斜切',
    fan: '蓝色斜切',
    peak: '蓝黑底纹',
    stripe: '白色斜线',
    spear: '蓝色斜切',
    fore: '荧光爪痕',
    spine: '蓝黑底纹',
    'side-rail': '车身底边',
    rake: '翼子板条纹',
    diagonal: '蓝色斜切',
    slash: '荧光爪痕',
    crest: '蓝色斜切',
    knife: '蓝黑底纹',
    cut: '荧光爪痕',
    edge: '车身底边',
  }
  const [night, blue, volt, snow] = d.colors
  const deep = '#0b1728',
    shadow = '#233c85',
    ice = '#9eaee1'
  d.finish(
    { finish: 'gloss', metal: 0.26, coat: 0.83, paintEffect: 'none' },
    { style: 'rally', color: '#dce1ce', finish: 'satin' },
    { preset: 'neutral', width: 0.7, angle: -48, fill: 0.88, floor: 0.5 },
    0.17,
  )
  // Repeating the rake of a wolf's claw across a rally shell.
  d.path(
    'fender',
    'left',
    [
      [-0.05, 0.256],
      [0.227, 0.33],
      [0.441, 0.721],
      [0.171, 0.548],
      [-0.05, 0.82],
    ],
    gradient('#637de8', blue, 0),
  )
  d.path(
    'fan',
    'left',
    [
      [0.327, 0.889],
      [0.724, 0.136],
      [1.04, 0.121],
      [0.757, 0.834],
    ],
    gradient(blue, shadow, -18),
  )
  d.path(
    'peak',
    'left',
    [
      [0.603, 0.793],
      [0.866, 0.156],
      [1.02, 0.222],
      [0.812, 0.5],
    ],
    deep,
  )
  d.path(
    'stripe',
    'left',
    [
      [0.486, 0.864],
      [0.922, 0.233],
      [0.768, 0.423],
      [0.674, 0.614],
    ],
    snow,
  )
  d.path(
    'spear',
    'left',
    [
      [0.612, 0.658],
      [0.852, 0.526],
      [1.03, 0.336],
      [0.825, 0.644],
      [0.485, 0.864],
    ],
    blue,
  )
  d.path(
    'slash',
    'left',
    [
      [0.546, 0.766],
      [0.797, 0.235],
      [0.767, 0.333],
      [0.964, 0.16],
      [0.742, 0.473],
      [0.792, 0.335],
    ],
    volt,
  )
  d.path(
    'fore',
    'left',
    [
      [0.006, 0.42],
      [0.209, 0.398],
      [0.392, 0.716],
      [0.216, 0.477],
    ],
    volt,
  )
  d.path(
    'spine',
    'left',
    [
      [0.14, 0.49],
      [0.273, 0.58],
      [0.361, 0.759],
      [0.616, 0.645],
      [0.456, 0.917],
      [0.07, 0.816],
    ],
    night,
  )
  d.path(
    'side-rail',
    'left',
    [
      [0.246, 0.815],
      [0.742, 0.758],
      [0.66, 0.871],
      [0.272, 0.902],
    ],
    volt,
  )
  for (let i = 0; i < 4; i++) {
    const x = 0.191 + i * 0.019
    d.path(
      'rake' + i,
      'left',
      [
        [x, 0.301],
        [x + 0.01, 0.301],
        [x + 0.049, 0.375],
        [x + 0.038, 0.375],
      ],
      ice,
      { group: 'vents' },
    )
  }
  d.portrait(0.611, 0.501, 0.627, {
    rotation: -4,
    effects: {
      mask: { shape: 'fade', angle: 180, x: 0.294, width: 0.139 },
      outline: { color: ice, width: 0.003, opacity: 0.95 },
    },
  })
  d.text('texas', 'left', 'TEXAS', 0.424, 0.516, 0.18, 0.163, snow, {
    font: 'sans',
    rotation: -7,
    spacing: -5,
    stroke: night,
    outline: 8,
    slot: 'title',
  })
  d.text('series', 'left', 'OMERTOSA', 0.439, 0.648, 0.11, 0.047, volt, {
    font: 'sans',
    rotation: -7,
    spacing: 14,
  })
  for (const face of ['hood', 'roof'] as const) {
    d.path(
      'diagonal',
      face,
      [
        [0.033, -0.116],
        [0.561, -0.116],
        [0.249, 0.727],
        [0.38, 0.598],
        [0.036, 1.203],
      ],
      gradient(blue, shadow, 84),
    )
    d.path(
      'slash',
      face,
      [
        [0.653, -0.11],
        [0.34, 0.588],
        [0.521, 0.433],
        [0.102, 1.174],
        [0.474, 0.25],
        [0.392, 0.372],
      ],
      volt,
    )
    d.path(
      'crest',
      face,
      [
        [0.888, -0.13],
        [0.729, 0.469],
        [0.786, 0.339],
        [0.584, 1.1],
        [0.958, 1.082],
      ],
      blue,
    )
    d.path(
      'knife',
      face,
      [
        [0.921, -0.018],
        [0.771, 0.704],
        [0.913, 0.547],
        [0.712, 1.129],
        [1.034, 1.062],
      ],
      deep,
    )
  }
  d.text('race', 'hood', '28', 0.533, 0.687, 0.185, 0.191, snow, {
    font: 'sans',
    spacing: -5,
    rotation: -10,
    stroke: night,
    outline: 12,
  })
  for (const face of ['front', 'rear'] as const) {
    for (const side of [-1, 1]) {
      const x = (u: number) => 0.5 + u * side
      d.path(
        'fender' + side,
        face,
        [
          [x(0.544), 0.224],
          [x(0.214), 0.829],
          [x(0.552), 0.95],
        ],
        blue,
      )
      d.path(
        'cut' + side,
        face,
        [
          [x(0.531), 0.39],
          [x(0.196), 0.73],
          [x(0.251), 0.616],
        ],
        volt,
      )
    }
    d.rect('edge', face, 0.5, 0.817, 1.03, 0.028, face === 'front' ? volt : blue)
  }
}

export function orbit(d: Drawing) {
  d.labels = {
    aurora: '极光色带',
    night: '蓝黑底纹',
    arc: '青色弧光',
    inner: '银色轨道',
    rim: '青色弧光',
    morning: '星光',
    lock: '星光',
    comet: '星光',
    meridian: '星光',
    veil: '极光色带',
    crest: '青色弧光',
    orbit: '金色轨道',
    eclipse: '星芒底色',
    spark: '星光',
    star: '导航星',
    horizon: '地平线',
    ellipse: '金色轨道',
  }
  const [deep, teal, gold, light] = d.colors
  const petrol = '#0a2435'
  d.finish(
    { finish: 'gloss', metal: 0.43, coat: 0.9, paintEffect: 'metallic' },
    { style: 'mesh', color: '#b79862', finish: 'satin' },
    { preset: 'split', angle: -51, width: 0.91, fill: 0.9, floor: 0.43 },
    0.25,
  )
  function glint(face: Panel, key: string, x: number, y: number, size: number, ink: string) {
    d.shape(key, face, x, y, size, size * printRatios[face] * 1.38, {
      shape: 'star',
      sides: 4,
      inner: 0.189,
      fill: ink,
    })
  }
  d.path(
    'aurora',
    'left',
    [
      [-0.034, 0.668],
      [0.195, 0.094, 0.363, 0.943, 0.567, 0.514],
      [0.692, 0.243, 0.82, 0.107, 1.04, 0.27],
      [0.865, 0.307, 0.846, 0.256, 0.726, 0.524],
      [0.501, 1.036, 0.315, 0.947, -0.034, 0.668],
    ],
    gradient(petrol, teal, -14),
  )
  d.path(
    'night',
    'left',
    [
      [0.306, 0.845],
      [0.612, 0.928, 0.668, 0.472, 0.961, 0.235],
      [0.859, 0.424, 0.738, 0.966, 0.306, 0.845],
    ],
    deep,
  )
  d.path(
    'arc',
    'left',
    [
      [0.685, 0.564],
      [0.783, 0.308, 0.865, 0.224, 1.013, 0.208],
      [0.865, 0.197, 0.774, 0.284, 0.685, 0.564],
    ],
    light,
  )
  d.oval('orbit', 'left', 0.542, 0.512, 0.488, 0.451, outline(gold, 0.0064), { rotation: -7 })
  d.oval('inner', 'left', 0.537, 0.572, 0.344, 0.415, outline(light, 0.0044), {
    rotation: 13,
    opacity: 0.69,
  })
  d.line(
    'rim',
    'left',
    [
      [0.12, 0.423],
      [0.314, 0.329, 0.216, 0.751, 0.496, 0.847],
    ],
    teal,
    0.0037,
  )
  d.portrait(0.574, 0.496, 0.39, { rotation: 5, name: '星轨人像' })
  d.text('title', 'left', 'FIREFLY', 0.437, 0.512, 0.147, 0.122, light, {
    curve: 30,
    font: 'sans',
    spacing: 6,
    rotation: -6,
    stroke: petrol,
    outline: 9,
    slot: 'title',
  })
  glint('left', 'morning', 0.379, 0.686, 0.027, gold)
  glint('left', 'lock', 0.701, 0.599, 0.028, light)
  glint('left', 'comet', 0.779, 0.307, 0.02, gold)
  glint('left', 'meridian', 0.809, 0.26, 0.012, light)
  for (const face of ['hood', 'roof'] as const) {
    d.path(
      'veil',
      face,
      [
        [0.041, 0.015],
        [0.213, 0.257, 0.17, 0.81, 0.902, 0.947],
        [0.234, 0.941, 0.139, 0.76, 0.041, 0.015],
      ],
      gradient(teal, deep, 16),
    )
    d.path(
      'crest',
      face,
      [
        [0.347, 0.104],
        [0.691, 0.041, 0.98, 0.426, 0.926, 0.94],
        [0.856, 0.54, 0.713, 0.252, 0.347, 0.104],
      ],
      teal,
    )
    d.oval('orbit', face, 0.513, 0.506, 0.638, 0.209, outline(gold, 0.012), { rotation: -19 })
    d.oval('inner', face, 0.513, 0.506, 0.52, 0.232, outline(light, 0.009), { rotation: 17 })
    d.disc('eclipse', face, 0.5, 0.489, 0.239, deep)
    glint(face, 'star', 0.5, 0.497, 0.212, gold)
    glint(face, 'spark', 0.599, 0.38, 0.061, light)
  }
  for (const face of ['front', 'rear'] as const) {
    d.oval('horizon', face, 0.5, 0.424, 1.116, 0.542, outline(teal, 0.035))
    d.oval('ellipse', face, 0.5, 0.398, 1.033, 0.577, outline(gold, 0.009))
  }
}

export function soda(d: Drawing) {
  d.labels = {
    stripe: '车身底边',
    lip: '车身底边',
    tile: '棋盘格',
    label: '贴纸底色',
    round: '珊瑚红圆标',
    edge: '圆标外圈',
    glint: '气泡高光',
    fizz: '汽水气泡',
    base: '棋盘底色',
    check: '棋盘格',
    fin: '鲨鱼鳍',
    wave: '浪花',
    bubble: '汽水气泡',
    tiny: '汽水气泡',
    trim: '车身底边',
    hem: '车身底边',
    square: '棋盘格',
  }
  const [, ink, coral, cream] = d.colors
  d.finish(
    { finish: 'gloss', metal: 0.06, coat: 0.96 },
    { style: 'stock', color: '#d2d6ca', finish: 'polished' },
    { preset: 'pearl', angle: -25, width: 0.84, fill: 0.87, floor: 0.33 },
    0.03,
  )
  d.rect('stripe', 'left', 0.5, 0.683, 1.06, 0.186, cream)
  d.rect('lip', 'left', 0.5, 0.821, 1.06, 0.066, coral)
  for (let i = 0; i < 26; i++) {
    const x = 0.033 + i * 0.0375
    d.rect('tile' + i, 'left', x, 0.685 + (i % 2 === 0 ? -0.045 : 0.045), 0.0375, 0.091, ink, {
      group: 'row',
    })
  }
  d.disc('label', 'left', 0.432, 0.499, 0.143, cream)
  d.disc('round', 'left', 0.432, 0.499, 0.134, coral)
  d.disc('edge', 'left', 0.432, 0.499, 0.126, outline(ink, 0.014))
  const bubbles: [number, number, number][] = [
    [0.305, 0.472, 0.048],
    [0.338, 0.308, 0.022],
    [0.263, 0.337, 0.019],
    [0.545, 0.328, 0.028],
    [0.73, 0.358, 0.044],
    [0.764, 0.257, 0.027],
    [0.854, 0.284, 0.016],
  ]
  bubbles.forEach(([x, y, size], i) => {
    d.disc(i ? 'fizz' + i : 'bubble', 'left', x, y, size, outline(cream, 0.103))
    if (size > 0.032) d.disc('glint' + i, 'left', x - size * 0.162, y - size * 0.704, size * 0.18, cream)
  })
  d.portrait(0.414, 0.431, 0.126, { effects: { outline: { color: cream, width: 0.021 } } })
  d.text('label-name', 'left', 'SODA', 0.607, 0.456, 0.174, 0.192, ink, {
    font: 'sans',
    spacing: -4,
    rotation: -8,
    stroke: cream,
    outline: 16,
    slot: 'title',
    effects: { shadow: { color: coral, x: 0.06, y: 0.102, blur: 0 } },
  })
  // One independent red square teaches local recolouring. The rest of each
  // row is grouped, so the checkerboard can be stretched in a few gestures.
  d.rect('base', 'roof', 0.5, 0.5, 1.042, 1.042, cream)
  const w = 1 / 6,
    h = w * printRatios.roof
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 9; j++) {
      if ((i + j) % 2 === 0) continue
      const free = i === 2 && j === 5
      d.rect(
        free ? 'check' : 'check' + i + '-' + j,
        'roof',
        (i + 0.5) * w,
        (j + 0.5) * h,
        w,
        h,
        free ? coral : ink,
        free ? undefined : { group: 'row' + j },
      )
    }
  }
  d.disc('label', 'hood', 0.48, 0.47, 0.428, cream)
  d.disc('fizz', 'hood', 0.48, 0.47, 0.39, coral)
  d.path(
    'fin',
    'hood',
    [
      [0.319, 0.574],
      [0.426, 0.539, 0.481, 0.432, 0.497, 0.293],
      [0.5, 0.257, 0.645, 0.444, 0.612, 0.575],
    ],
    ink,
  )
  d.path(
    'wave',
    'hood',
    [
      [0.286, 0.513],
      [0.409, 0.623, 0.48, 0.399, 0.682, 0.548],
      [0.487, 0.463, 0.483, 0.731, 0.286, 0.513],
    ],
    cream,
  )
  d.disc('bubble', 'hood', 0.726, 0.314, 0.092, outline(cream, 0.091))
  d.disc('tiny', 'hood', 0.681, 0.174, 0.049, outline(cream, 0.13))
  for (const face of ['front', 'rear'] as const) {
    d.rect('trim', face, 0.5, 0.674, 1.07, 0.157, cream)
    d.rect('hem', face, 0.5, 0.75, 1.07, 0.038, coral)
    for (let i = 0; i < 12; i++) {
      const w = 1 / 12
      d.rect('square' + i, face, (i + 0.5) * w, 0.667 + (i % 2 ? 1 : -1) * 0.034, w, 0.069, ink, {
        group: 'tiles',
      })
    }
  }
}

export function fan(d: Drawing) {
  d.labels = {
    panel: '折扇扇面',
    ray: '金色扇骨',
    rim: '扇缘',
    inner: '扇缘',
    cartouche: '字标底色',
    frame: '字标外框',
    sakura: '樱花瓣',
    'sakura-eye': '花蕊',
    bloom: '樱花瓣',
    'bloom-eye': '花蕊',
    petal: '樱花瓣',
    hinge: '扇钉',
    fold: '折扇扇面',
    rib: '金色扇骨',
  }
  const [wine, red, gold, blush] = d.colors
  const shade = '#45142d',
    pink = '#f8aec1'
  d.finish(
    { finish: 'gloss', metal: 0.34, coat: 0.95, paintEffect: 'metallic' },
    { style: 'five', color: '#b98f65', finish: 'satin' },
    { preset: 'neutral', fill: 0.81, width: 0.76, angle: -36, floor: 0.49 },
    0.17,
  )
  // The folded fan is elliptical on the long doors. Each pair of pleats
  // shares a ray. The hinge and outer points remain separate pen nodes.
  function pleats(face: Panel, hinge: XY, rx: number, ry: number, n: number, angle: number) {
    function radial(i: number, r: number): XY {
      const a = (((2 * i) / n - 1) * angle * Math.PI) / 180
      return [hinge[0] + rx * r * Math.sin(a), hinge[1] - ry * r * Math.cos(a)]
    }
    const side = face === 'left'
    const rim: XY[] = []
    for (let i = 0; i <= n; i++) rim.push(radial(i, 1))
    for (let i = 0; i < n; i++) {
      const free = face === 'hood' && i === n - 2
      d.path(
        free ? 'crest' : 'panel' + i,
        face,
        [hinge, rim[i], rim[i + 1]],
        i % 2 ? gradient(red, '#90153b', 81) : gradient(wine, shade, 73),
        free ? undefined : { group: 'folds' },
      )
    }
    for (let i = 0; i <= n; i += 2) {
      const free = side && i === n - 6
      d.line(
        free ? 'rib' : 'ray' + i,
        face,
        [hinge, radial(i, 1)],
        gold,
        side ? 0.0025 : 0.005,
        free ? undefined : { group: 'bones' },
      )
    }
    d.line('rim', face, rim, gold, side ? 0.005 : 0.009)
    d.line(
      'inner',
      face,
      rim.map((_, i) => radial(i, 0.94)),
      blush,
      side ? 0.0016 : 0.003,
    )
    if (!side) d.disc('hinge', face, hinge[0], hinge[1], 0.045, gold)
  }
  pleats('left', [0.546, 0.988], 0.398, 0.828, 18, 77)
  d.portrait(0.541, 0.491, 0.334, {
    rotation: -3,
    effects: { shadow: { color: '#21041f', x: 0.016, y: 0.006, blur: 0.023, opacity: 0.75 } },
  })
  d.rect('cartouche', 'left', 0.387, 0.523, 0.164, 0.203, shade, { rotation: -7 })
  d.rect('frame', 'left', 0.387, 0.523, 0.156, 0.173, outline(gold, 0.012), { rotation: -7 })
  d.text('title', 'left', '八重神子', 0.387, 0.529, 0.137, 0.126, blush, {
    font: 'serif',
    rotation: -7,
    slot: 'title',
  })
  flower(d, 'left', 'sakura', 0.688, 0.365, 0.035, 16, blush, red)
  flower(d, 'left', 'bloom', 0.735, 0.253, 0.02, -22, pink, gold)
  leaf(d, 'left', 'petal', 0.33, 0.716, -177, 0.035, pink, true)
  leaf(d, 'left', 'petal2', 0.338, 0.732, -51, 0.023, blush, true)
  pleats('hood', [0.497, 0.758], 0.392, 0.529, 12, 65)
  pleats('roof', [0.514, 0.722], 0.399, 0.476, 8, 71)
  flower(d, 'hood', 'sakura', 0.675, 0.489, 0.113, 41, blush, red)
  leaf(d, 'hood', 'petal', 0.311, 0.686, 18, 0.092, pink, true)
  for (const face of ['front', 'rear'] as const) {
    for (const side of [-1, 1]) {
      const x = (u: number) => 0.5 + u * side
      d.path(
        'fold' + side,
        face,
        [
          [x(0.59), 0.217],
          [x(0.213), 0.671],
          [x(0.57), 0.711],
        ],
        red,
      )
      d.line(
        'rib' + side,
        face,
        [
          [x(0.513), 0.232],
          [x(0.19), 0.664],
        ],
        gold,
        0.008,
      )
    }
  }
}
