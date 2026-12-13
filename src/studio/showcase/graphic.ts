import { Drawing, gradient, outline, type Segment, type XY, type Panel } from './drawing'

export function apex72(d: Drawing) {
  d.labels = {
    'top-trace': '橙色引线',
    lip: '橙色引线',
    sill: '车身底边',
    roundel: '号码圆牌',
    rim: '号码外圈',
    'side-marker': '橙色引线',
    fine: '纵向细带',
    lead: '纵向宽带',
    'hood-number': '号码圆牌',
    'hood-key': '号码外圈',
    valance: '车身底边',
    diffuser: '车身底边',
  }
  const [ivory, teal, orange, black] = d.colors
  d.finish(
    { finish: 'gloss', coat: 0.88, metal: 0.14 },
    { style: 'mesh', color: '#ceb588', finish: 'polished' },
    { preset: 'neutral', angle: -28, width: 0.81, fill: 0.78, floor: 0.42 },
    0.09,
  )
  // The thin orange stripe passes the wheel arches above the broad teal band.
  d.path(
    'belt',
    'left',
    [
      [-0.03, 0.425],
      [0.232, 0.421, 0.375, 0.438, 0.528, 0.432],
      [0.693, 0.411, 0.706, 0.276, 0.858, 0.279],
      [1.033, 0.279],
      [1.03, 0.428],
      [0.83, 0.441],
      [0.716, 0.446, 0.663, 0.635, 0.495, 0.652],
      [0.14, 0.656],
      [-0.03, 0.653],
    ],
    teal,
  )
  d.path(
    'top-trace',
    'left',
    [
      [0.193, 0.38],
      [0.248, 0.334, 0.346, 0.374, 0.511, 0.362],
      [0.657, 0.355, 0.696, 0.248, 0.766, 0.232],
      [0.699, 0.326, 0.668, 0.407, 0.513, 0.41],
      [0.302, 0.402, 0.243, 0.397, 0.193, 0.38],
    ],
    orange,
  )
  d.line(
    'lip',
    'left',
    [
      [0.012, 0.713],
      [0.49, 0.714],
      [0.663, 0.706, 0.738, 0.49, 0.829, 0.483],
      [1.03, 0.473],
    ],
    orange,
    0.007,
  )
  d.rect('sill', 'left', 0.472, 0.795, 0.462, 0.049, teal)
  // A round number plate sized to the Porsche door. The air intake stays open.
  d.disc('roundel', 'left', 0.465, 0.54, 0.127, ivory)
  d.disc('rim', 'left', 0.465, 0.54, 0.116, outline(black, 0.023))
  d.text('number', 'left', '72', 0.464, 0.538, 0.09, 0.255, black, {
    font: 'sans',
    spacing: -5,
    slot: 'title',
  })
  d.text('name', 'left', 'APEX', 0.566, 0.516, 0.066, 0.078, ivory, { font: 'sans', spacing: 4 })
  d.text('endurance', 'left', 'ENDURANCE', 0.36, 0.556, 0.068, 0.061, ivory, { spacing: 1 })
  d.rect('side-marker', 'left', 0.364, 0.604, 0.06, 0.012, orange)
  for (const side of ['hood', 'roof', 'front', 'rear'] as const) {
    const f = side === 'hood' ? 0.408 : side === 'roof' ? 0.33 : 0.426
    const bias = (side === 'rear' ? -1 : 1) / f
    d.rect('lead', side, 0.5 + 0.039 * bias, 0.5, 0.042 / f, 1.06, teal)
    d.rect('fine', side, 0.5 + 0.009 * bias, 0.5, 0.009 / f, 1.06, orange)
  }
  d.disc('hood-number', 'hood', 0.355, 0.483, 0.265, ivory)
  d.disc('hood-key', 'hood', 0.355, 0.483, 0.244, outline(teal, 0.029))
  d.text('hood-no', 'hood', '72', 0.354, 0.483, 0.185, 0.176, black, { font: 'sans', spacing: -5 })
  d.rect('valance', 'front', 0.5, 0.794, 1.04, 0.055, teal)
  d.rect('diffuser', 'rear', 0.5, 0.737, 1.04, 0.037, orange)
}

export function crane(d: Drawing) {
  d.labels = {
    'back-wing': '纸鹤后翼',
    'back-crease': '折痕',
    beak: '鹤喙',
    neck: '鹤颈',
    'neck-light': '折面亮部',
    tail: '尾羽',
    'tail-light': '折面亮部',
    tip: '金色翼尖',
    'folded-edge': '折面亮部',
    body: '鹤身',
    breast: '折面亮部',
    crease: '折痕',
    shine: '折痕',
    'seal-dot': '朱印',
    thread: '烫金线',
    'black-edge': '墨色折面',
    dawn: '朱日',
    ray: '折痕',
    shadow: '墨色折面',
    top: '朱色折面',
    chin: '车身底边',
    ribbon: '烫金线',
  }
  const [paper, ink, sun, gold] = d.colors
  d.finish(
    { finish: 'satin', paintEffect: 'pearl', metal: 0.22, coat: 0.63 },
    { style: 'five', finish: 'satin', color: '#443b34' },
    { preset: 'pearl', angle: -41, width: 0.72, fill: 0.74, floor: 0.38 },
    0.04,
  )
  const slate = '#48525b'
  d.disc('sun', 'left', 0.556, 0.485, 0.123, sun)
  // Shared vertices keep the long paper folds aligned as independent panels.
  const chest: XY = [0.448, 0.658],
    front: XY = [0.468, 0.562],
    joint: XY = [0.519, 0.61],
    rear: XY = [0.55, 0.529]
  const point: XY = [0.621, 0.245],
    head: XY = [0.37, 0.38],
    crown: XY = [0.392, 0.356],
    tail: XY = [0.72, 0.47]
  d.path('back-wing', 'left', [front, [0.408, 0.288], rear, joint], slate)
  d.path('back-crease', 'left', [[0.408, 0.288], front, [0.497, 0.564]], ink)
  d.path('beak', 'left', [[0.334, 0.489], head, crown], ink)
  d.path('neck', 'left', [head, crown, front, chest], ink)
  d.path('neck-light', 'left', [crown, front, chest], slate)
  d.path('tail', 'left', [joint, rear, tail], ink)
  d.path('tail-light', 'left', [[0.578, 0.548], tail, [0.531, 0.594]], slate)
  d.path('wing', 'left', [front, point, rear, joint], ink)
  d.path('tip', 'left', [[0.595, 0.297], point, [0.605, 0.316]], gold)
  d.path('folded-edge', 'left', [joint, point, rear], slate)
  d.path('body', 'left', [chest, front, rear, [0.493, 0.694]], ink)
  d.path('breast', 'left', [chest, front, [0.493, 0.694]], slate)
  d.line('crease', 'left', [chest, front, point, joint], gold, 0.0025)
  d.line('shine', 'left', [front, joint, rear], paper, 0.0025)
  d.text('seal', 'left', 'TSURU', 0.491, 0.76, 0.077, 0.043, ink, { font: 'sans', spacing: 15 })
  d.disc('seal-dot', 'left', 0.441, 0.76, 0.01, sun)
  // A single longitudinal crease opens into a vermilion fold on the roof.
  d.line(
    'thread',
    'hood',
    [
      [0.628, -0.05],
      [0.628, 1.1],
    ],
    gold,
    0.007,
  )
  d.path(
    'black-edge',
    'hood',
    [
      [0.646, 0.08],
      [0.646, 0.86],
      [0.719, 0.133],
    ],
    ink,
  )
  d.disc('dawn', 'hood', 0.628, 0.528, 0.188, sun)
  d.line(
    'ray',
    'hood',
    [
      [0.408, 0.682],
      [0.709, 0.485],
    ],
    paper,
    0.01,
  )
  d.path(
    'shadow',
    'roof',
    [
      [0.267, 0.279],
      [0.657, 0.613],
      [0.657, 1.03],
    ],
    ink,
  )
  d.path(
    'top',
    'roof',
    [
      [0.657, 0.613],
      [0.504, 0.044],
      [0.696, 0.456],
    ],
    sun,
  )
  d.line(
    'fold',
    'roof',
    [
      [0.295, 0.255],
      [0.657, 0.579],
      [0.657, 1.04],
    ],
    gold,
    0.014,
  )
  d.rect('thread', 'front', 0.622, 0.4, 0.007, 1.05, gold)
  d.rect('chin', 'front', 0.5, 0.707, 1.06, 0.05, sun)
  d.rect('tail', 'rear', 0.5, 0.75, 1.06, 0.035, sun)
  d.path(
    'ribbon',
    'rear',
    [
      [0.151, 0.308],
      [0.381, 0.483],
      [0.234, 0.453],
    ],
    gold,
  )
  d.path(
    'ribbon2',
    'rear',
    [
      [0.849, 0.308],
      [0.619, 0.483],
      [0.766, 0.453],
    ],
    gold,
  )
}

export function fm86(d: Drawing) {
  d.labels = {
    skyline: '山脊光线',
    highlight: '山体亮面',
    near: '近山',
    row: '网格横线',
    road: '透视网格',
    spark: '星光',
    beam: '山脊光线',
    sun: '分段落日',
    peaks: '远山剪影',
    scale: '刻度基线',
    mark: '频率刻度',
    ridge: '远山剪影',
    grid: '网格横线',
    glint: '网格横线',
    rim: '车身底边',
  }
  const [plum, purple, pink, amber] = d.colors
  d.finish(
    { finish: 'gloss', metal: 0.31, coat: 0.86, paintEffect: 'none' },
    { style: 'mesh', color: '#b8a4c5', finish: 'polished' },
    { preset: 'split', angle: -41, width: 0.72, fill: 0.83, floor: 0.61 },
    0.24,
  )
  const violet = '#a669e6',
    dark = '#140f2c',
    cream = '#ffe0b4'
  function sunset(face: Panel, x: number, y: number, w: number) {
    const erasers = [0.309, 0.424, 0.536, 0.64, 0.737, 0.823, 0.895].map((v, i) => ({
      points: [
        { x: -0.02, y: v },
        { x: 1.02, y: v },
      ],
      width: 0.015 + i * 0.004,
    }))
    d.disc('sun', face, x, y, w, { ...gradient('#ffc65d', '#ff257d', 90), erasers })
  }
  sunset('left', 0.663, 0.507, 0.142)
  const range: XY[] = [
    [-0.04, 0.562],
    [0.07, 0.445],
    [0.132, 0.515],
    [0.193, 0.365],
    [0.314, 0.596],
    [0.492, 0.534],
    [0.557, 0.457],
    [0.608, 0.554],
    [0.658, 0.471],
    [0.685, 0.498],
    [0.757, 0.274],
    [0.826, 0.392],
    [0.885, 0.263],
    [1.05, 0.529],
  ]
  d.path('ridge', 'left', [...range, [1.05, 0.722], [-0.04, 0.722]], gradient(purple, '#371758', 90))
  d.line('skyline', 'left', range, violet, 0.0034)
  for (const [i, [x, y]] of [
    [0.193, 0.365],
    [0.557, 0.457],
    [0.757, 0.274],
    [0.885, 0.263],
  ].entries()) {
    d.path(
      'highlight' + i,
      'left',
      [
        [x - 0.061, y + 0.2],
        [x, y],
        [x - 0.006, y + 0.106],
        [x - 0.014, y + 0.089],
      ],
      violet,
      { group: 'highlights' },
    )
  }
  d.path(
    'near',
    'left',
    [
      [-0.035, 0.536],
      [0.088, 0.584],
      [0.19, 0.493],
      [0.242, 0.609],
      [0.419, 0.526],
      [0.575, 0.594],
      [0.667, 0.541],
      [0.698, 0.592],
      [0.773, 0.394],
      [0.849, 0.503],
      [0.948, 0.333],
      [1.04, 0.469],
      [1.04, 0.91],
      [-0.035, 0.91],
    ],
    dark,
  )
  // Unequal vertical intervals and a common vanishing point create depth.
  for (const [i, y] of [0.622, 0.65, 0.706, 0.8].entries())
    d.line(
      'row' + i,
      'left',
      [
        [-0.05, y],
        [1.02, y],
      ],
      pink,
      i === 0 ? 0.004 : 0.0019,
      { group: 'grid' },
    )
  for (let i = -8; i <= 6; i++) {
    d.line(
      'road' + i,
      'left',
      [
        [0.59 + i * 0.038, 0.624],
        [0.59 + i * 0.135, 0.847],
      ],
      pink,
      0.0017,
      { group: 'grid' },
    )
  }
  for (const [i, [x, y, r]] of [
    [0.8, 0.262, 0.014],
    [0.539, 0.37, 0.013],
    [0.881, 0.218, 0.007],
    [0.326, 0.547, 0.012],
  ].entries()) {
    d.shape('spark' + i, 'left', x, y, r, r * 5.8, { shape: 'star', sides: 4, inner: 0.23, fill: cream })
  }
  d.text('call', 'left', 'FM 86.0', 0.421, 0.459, 0.202, 0.184, cream, {
    rotation: -6,
    font: 'narrow',
    stroke: dark,
    outline: 13,
    slot: 'title',
    spacing: -1,
    effects: { shadow: { x: 0.066, y: 0.087, color: pink, blur: 0, opacity: 1 } },
  })
  d.line(
    'beam',
    'left',
    [
      [0.088, 0.586],
      [0.299, 0.586],
    ],
    amber,
    0.003,
  )
  // The bonnet is an analogue tuner, with longer markings at major intervals.
  sunset('hood', 0.5, 0.413, 0.367)
  d.path(
    'peaks',
    'hood',
    [
      [0.138, 0.52],
      [0.263, 0.369],
      [0.425, 0.535],
      [0.573, 0.466],
      [0.624, 0.504],
      [0.722, 0.369],
      [0.864, 0.522],
      [0.839, 0.615],
      [0.164, 0.615],
    ],
    gradient(purple, plum, 90),
  )
  d.text('dial', 'hood', '86.0', 0.5, 0.536, 0.323, 0.167, cream, {
    rotation: -6,
    stroke: dark,
    outline: 12,
  })
  d.line(
    'scale',
    'hood',
    [
      [0.193, 0.685],
      [0.807, 0.685],
    ],
    pink,
    0.008,
  )
  for (let i = 0; i <= 28; i++)
    d.rect(
      'mark' + i,
      'hood',
      0.194 + i * (0.612 / 28),
      0.686,
      i === 14 ? 0.01 : 0.004,
      i === 14 ? 0.115 : i % 7 === 0 ? 0.075 : 0.029,
      i === 14 ? amber : pink,
      { group: 'scale' },
    )
  sunset('roof', 0.5, 0.53, 0.638)
  d.path(
    'ridge',
    'roof',
    [
      [0.07, 0.584],
      [0.29, 0.496],
      [0.453, 0.568],
      [0.685, 0.463],
      [0.918, 0.605],
      [0.918, 0.721],
      [0.07, 0.721],
    ],
    gradient(purple, plum, 90),
  )
  for (const face of ['front', 'rear'] as const) {
    d.rect('grid', face, 0.5, 0.625, 1.06, 0.016, pink)
    d.rect('glint', face, 0.5, 0.688, 1.06, 0.01, violet)
    d.rect('rim', face, 0.5, 0.749, 1.06, 0.023, purple)
  }
}

export function ridge(d: Drawing) {
  d.labels = {
    'front-map': '前段等高线',
    'rear-map': '后段等高线',
    compass: '罗盘底色',
    bezel: '罗盘外圈',
    point: '罗盘刻度',
    pivot: '罗盘轴心',
    cap: '橙色饰带',
    sill: '橙色饰带',
    roof: '山景底色',
    rock: '山体暗面',
    snow: '积雪',
    needle: '方向箭头',
    under: '橙色引线',
    summit: '山峰剪影',
    flag: '方向箭头',
    horizon: '地平线',
  }
  const [pine, moss, orange, cream] = d.colors
  d.finish(
    { finish: 'matte', metal: 0.18, coat: 0.39 },
    { style: 'stock', color: '#6b7774', finish: 'matte' },
    { preset: 'neutral', angle: -48, width: 0.85, fill: 0.86, floor: 0.3 },
    0.23,
  )
  const dark = '#122e2c'
  // Distances between neighbouring contours vary along the length of a slope.
  for (let i = 0; i < 11; i++) {
    const z = i / 10
    const high = i % 5 === 0
    d.line(
      'front-map' + i,
      'left',
      [
        [-0.036, 0.023 + z * 0.332],
        [0.134, -0.098 + z * 0.341, 0.262, -0.025 + z * 0.204, 0.292 - z * 0.071, 0.168 + z * 0.21],
        [
          0.306 - z * 0.028,
          0.268 + z * 0.174,
          0.293,
          0.383 + z * 0.13,
          0.478 - z * 0.088,
          0.427 + z * 0.067,
        ],
        [
          0.563 - z * 0.087,
          0.448 + z * 0.105,
          0.591 - z * 0.095,
          0.446 + z * 0.109,
          0.624 - z * 0.153,
          0.547 + z * 0.095,
        ],
      ],
      moss,
      high ? 0.0024 : 0.0014,
      { opacity: high ? 0.91 : 0.63, group: 'front-hill' },
    )
    d.line(
      i === 5 ? 'contour' : 'rear-map' + i,
      'left',
      [
        [0.528, 0.106 + 0.264 * z],
        [0.627, 0.077 + 0.12 * z, 0.629, 0.442 + 0.073 * z, 0.715 - 0.037 * z, 0.207 + 0.275 * z],
        [
          0.749 - 0.017 * z,
          0.114 + 0.114 * z,
          0.787 - 0.005 * z,
          0.137 + 0.166 * z,
          0.812,
          0.207 + 0.146 * z,
        ],
        [0.87, 0.317 + 0.123 * z, 0.932, 0.119 + 0.175 * z, 1.025, 0.313 + 0.189 * z],
      ],
      moss,
      high ? 0.0025 : 0.0014,
      { opacity: high ? 0.95 : 0.77, ...(i === 5 ? {} : { group: 'back-hill' }) },
    )
  }
  const x = 0.606,
    y = 0.328
  d.disc('compass', 'left', x, y, 0.072, dark)
  d.disc('bezel', 'left', x, y, 0.067, outline(cream, 0.03))
  for (let i = 0; i < 16; i++) {
    const theta = (i * Math.PI) / 8
    const at = (r: number): XY => [x + Math.sin(theta) * r, y - 4 * Math.cos(theta) * r]
    d.line('point' + i, 'left', [at(i % 4 ? 0.028 : 0.025), at(0.031)], cream, i % 4 ? 0.0014 : 0.0023, {
      group: 'compass-scale',
    })
  }
  d.path(
    'bearing',
    'left',
    [
      [x + 0.011, y - 0.089],
      [x + 0.012, y + 0.091],
      [x - 0.004, y + 0.041],
      [x - 0.024, y + 0.027],
    ],
    orange,
  )
  d.disc('pivot', 'left', x, y, 0.005, pine)
  d.text('title', 'left', '64°N', 0.414, 0.251, 0.137, 0.147, cream, {
    slot: 'title',
    font: 'sans',
    spacing: -4,
  })
  d.text('subtitle', 'left', 'HIGHLANDS', 0.415, 0.363, 0.126, 0.045, orange, { font: 'sans', spacing: 16 })
  d.rect('cap', 'left', 0.226, 0.487, 0.453, 0.029, orange)
  d.path(
    'sill',
    'left',
    [
      [0.534, 0.484],
      [0.71, 0.45],
      [0.702, 0.513],
      [0.535, 0.522],
    ],
    orange,
  )
  d.rect('roof', 'roof', 0.5, 0.512, 0.769, 0.688, { fill: cream, radius: 0.046 })
  for (const face of ['hood', 'roof'] as const) {
    const ink = face === 'hood' ? moss : pine
    const point: XY = [0.49, 0.275]
    d.path(
      'summit',
      face,
      [
        [0.14, 0.678],
        [0.331, 0.402],
        [0.373, 0.452],
        point,
        [0.681, 0.538],
        [0.746, 0.482],
        [0.873, 0.678],
      ],
      ink,
    )
    d.path('rock', face, [point, [0.42, 0.561], [0.432, 0.541], [0.33, 0.679], [0.671, 0.679]], dark)
    d.path(
      'snow',
      face,
      [point, [0.604, 0.428], [0.526, 0.394], [0.544, 0.447], [0.486, 0.397], [0.418, 0.385]],
      face === 'hood' ? cream : moss,
    )
    d.path(
      'needle',
      face,
      [
        [0.683, 0.34],
        [0.642, 0.668],
        [0.605, 0.589],
        [0.533, 0.622],
      ],
      orange,
    )
    d.rect('under', face, 0.5, 0.709, 0.73, 0.012, orange)
  }
  // On the Defender only a sliver under the grille and the two panels
  // either side of the spare are painted. Leave the badges unobstructed.
  for (const sign of [-1, 1]) {
    const at = (x: number) => 0.5 + x * sign
    d.path(
      'flag' + sign,
      'front',
      [
        [at(0.294), 0.223],
        [at(0.226), 0.267],
        [at(0.294), 0.284],
      ],
      orange,
    )
    d.path(
      'flag' + sign,
      'rear',
      [
        [at(0.255), 0.037],
        [at(0.205), 0.151],
        [at(0.216), 0.041],
      ],
      orange,
    )
  }
  d.line(
    'horizon',
    'front',
    [
      [0.268, 0.29],
      [0.732, 0.29],
    ],
    moss,
    0.006,
  )
}

export function tide(d: Drawing) {
  d.labels = {
    undertow: '深蓝浪底',
    curl: '青色浪尖',
    gap: '浪间留白',
    spray: '浪花',
    crest: '青色浪尖',
    tide: '深蓝浪底',
    foam: '浪尖金线',
    wash: '青蓝浪面',
    wake: '浪尖金线',
  }
  const [, ocean, aqua, gold] = d.colors
  const pearl = '#ecfcfd',
    midnight = '#093451'
  d.finish(
    { finish: 'gloss', metal: 0.32, paintEffect: 'pearl', coat: 0.89 },
    { style: 'split', color: '#9caeb1', finish: 'polished' },
    { preset: 'pearl', angle: -52, width: 0.77, fill: 0.74, floor: 0.52 },
    0.06,
  )
  // Lay the pale edge into a channel between two S-curves. The rear wheel
  // interrupts the lower wave, while the gold line stays above the arch.
  d.path(
    'wave',
    'left',
    [
      [0.177, 0.766],
      [0.48, 0.646, 0.568, 0.81, 0.704, 0.406],
      [0.779, 0.174, 0.855, 0.153, 0.92, 0.267],
      [0.803, 0.195, 0.838, 0.95, 0.481, 0.946],
      [0.148, 0.968],
    ],
    gradient(ocean, aqua, -15),
  )
  d.path(
    'undertow',
    'left',
    [
      [0.282, 0.836],
      [0.534, 0.739, 0.609, 0.964, 0.76, 0.453],
      [0.834, 0.201, 0.875, 0.251, 0.895, 0.254],
      [0.795, 0.309, 0.806, 0.891, 0.464, 0.905],
      [0.25, 0.97],
    ],
    gradient(midnight, '#166477', -2),
  )
  const edge = (z: number): Segment[] => [
    [0.229, 0.697 + z],
    [0.444, 0.57 + z, 0.523, 0.802 + z, 0.645, 0.391 + z],
    [0.702, 0.176 + z, 0.802, 0.154 + z, 0.875, 0.204 + z],
  ]
  d.line('foam', 'left', edge(-0.02), gold, 0.0048)
  d.path(
    'curl',
    'left',
    [
      [0.441, 0.707],
      [0.641, 0.663, 0.718, 0.44, 0.746, 0.194],
      [0.749, 0.292, 0.72, 0.647, 0.441, 0.707],
    ],
    aqua,
  )
  d.path(
    'gap',
    'left',
    [
      [0.344, 0.773],
      [0.451, 0.729, 0.632, 0.813, 0.793, 0.306],
      [0.647, 0.876, 0.492, 0.76, 0.344, 0.773],
    ],
    pearl,
  )
  d.path(
    'spray',
    'left',
    [
      [0.253, 0.658],
      [0.392, 0.531, 0.577, 0.737, 0.681, 0.286],
      [0.653, 0.649, 0.515, 0.653, 0.253, 0.658],
    ],
    gradient('#5acacb', '#87d5d6', 0),
  )
  d.text('name', 'left', 'TIDE', 0.42, 0.487, 0.109, 0.09, ocean, {
    font: 'sans',
    spacing: 21,
    slot: 'title',
  })
  for (const sign of [-1, 1]) {
    const a = (x: number) => 0.5 + x * sign
    d.path(
      'crest' + sign,
      'hood',
      [
        [a(0.55), -0.15],
        [a(0.55), 1.08],
        [a(0.111), 1.08],
        [a(0.42), 0.847, a(0.17), 0.326, a(0.55), -0.15],
      ],
      gradient(ocean, aqua, -90),
    )
    d.path(
      'tide' + sign,
      'hood',
      [
        [a(0.55), 0.179],
        [a(0.55), 1.16],
        [a(0.228), 1.16],
        [a(0.376), 0.779, a(0.27), 0.513, a(0.55), 0.179],
      ],
      ocean,
    )
    d.line(
      'foam' + sign,
      'hood',
      [
        [a(0.498), -0.186],
        [a(0.147), 0.257, a(0.391), 0.769, a(0.093), 1.051],
      ],
      gold,
      0.009,
    )
  }
  d.path(
    'crest',
    'roof',
    [
      [0.18, 0.276],
      [0.651, 0.224, 0.296, 0.661, 0.781, 0.754],
      [0.194, 0.723, 0.678, 0.354, 0.18, 0.276],
    ],
    gradient(aqua, ocean, -35),
  )
  d.line(
    'foam',
    'roof',
    [
      [0.177, 0.243],
      [0.708, 0.208, 0.363, 0.632, 0.796, 0.723],
    ],
    gold,
    0.009,
  )
  // Between the tail lights and the deep license recess there is a slim
  // painted ledge. Keep the return wave and gold pinstripe on that ledge.
  d.path(
    'wash',
    'rear',
    [
      [0.112, 0.401],
      [0.287, 0.562, 0.407, 0.406, 0.568, 0.473],
      [0.677, 0.519, 0.817, 0.463, 0.884, 0.377],
      [0.835, 0.565, 0.642, 0.453, 0.504, 0.555],
      [0.365, 0.511, 0.178, 0.606, 0.112, 0.401],
    ],
    gradient(ocean, aqua, -22),
  )
  d.line(
    'wake',
    'rear',
    [
      [0.103, 0.362],
      [0.231, 0.552, 0.332, 0.382, 0.514, 0.43],
      [0.613, 0.456, 0.818, 0.487, 0.886, 0.346],
    ],
    gold,
    0.009,
  )
  d.path(
    'wash',
    'front',
    [
      [-0.06, 0.352],
      [0.331, 0.542, 0.204, 0.784, 0.501, 0.802],
      [0.781, 0.789, 0.669, 0.544, 1.06, 0.352],
      [1.04, 1.05],
      [-0.04, 1.05],
    ],
    gradient(ocean, aqua, -90),
  )
  d.line(
    'wake',
    'front',
    [
      [0.172, 0.519],
      [0.296, 0.626, 0.275, 0.769, 0.5, 0.773],
      [0.727, 0.78, 0.7, 0.612, 0.828, 0.519],
    ],
    gold,
    0.008,
  )
}
