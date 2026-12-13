// Measurements of the shipped, quantized GLBs in each wheel's local frame.
// Radius of the bead seat in mm, face offset from the outer tyre shoulder in
// mm, tyre and painted spoke material slots, then staggered rear dimensions.
// The tyre sidewall, tread and any raised lettering stay on their OEM meshes.
// Slots are the stable numbers in "role__slot__label", never draw order.
type Slots = number | number[]
type Fit = [
  bead: number,
  offset: number,
  tyre: Slots,
  spokes: Slots,
  rearBead?: number,
  rearOffset?: number,
]

const profiles: Record<string, Fit> = {
  model3: [257, 3, 38, 23],
  taycan: [292, -2, 27, 39],
  supra: [240, -5, 23, 23, 245],
  rx7: [251, -8, 6, 6],
  evo: [246, -10, 15, 16],
  amg: [268, -16, 12, [2, 8]],
  nsx: [240, -1, 11, 14],
  r8: [261, 0, 18, 2],
  turbo: [230, -11, 5, 4],
  m4: [274, -2, [26, 29], [24, 27], 285],
  'hongqi-h9': [250, -1, 2, [1, 4]],
  civic: [269, 1, [8, 9], [10, 11]],
  urus: [311, -1, 0, [2, 3]],
  explorer: [278, -4, 4, 3],
  su7: [278, 8, [4, 15], 14],
  models: [297, -1, 3, 4],
  modely: [284, 0, 17, 16],
  k5: [231, 8, [5, 36], [3, 28]],
  'xpeng-p7': [264, 10, [31, 32], [3, 15]],
  a45: [264, 0, 16, [0, 9]],
  ae86: [210, 1, 19, 17],
  'supra-a80': [221, -4, 4, 12],
  'civic-ek9': [204, 3, 3, 1],
  camaro: [293, 2, 40, 26],
  mazda6: [267, 4, 14, 12],
  'skyline-r32': [228, 1, 21, 22],
  '300zx': [235, 1, 9, 3],
  sc300: [277, -2, 4, [0, 1, 2]],
  s55: [266, -4, 4, 1],
  mustang: [294, -1, 27, 11, 286],
  mini: [159, 1, 27, 2],
  xingchen: [247, -1, 0, [1, 7]],
  'fairlady-z': [279, 5, 2, 4],
  accord: [264, -13, 22, [16, 25]],
  impreza: [210, 2, 10, 24],
  'm3-e30': [222, -5, 10, 6],
  'm3-f80': [275, 0, 18, 0],
  i8: [281, -4, 31, [1, 32]],
  sylphy: [214, 7, 5, [4, 13]],
  sentra: [238, 8, 4, 5, 234],
  'skyline-r34': [252, 15, 7, 9],
  'skyline-c110': [244, 0, 2, [0, 1]],
  '240z': [240, 0, 8, [4, 15, 16]],
  tt: [243, 3, 8, 9],
  swift: [218, -8, [3, 9, 21], [4, 5]],
  f150: [239, -31, 32, 33],
  q3: [287, 16, [13, 17], [8, 12]],
  cherokee: [277, -2, 40, [24, 25]],
  fortuner: [273, 14, 30, [28, 29]],
  xc90: [255, 3, [30, 38], 35],
  lc500: [276, 39, [36, 37], [38, 39], 276, 12],
  crv: [297, 2, [40, 41], [34, 39]],
  q7: [294, 2, 19, [0, 17]],
  prius: [247, 3, 24, 13],
  focus: [267, 3, 49, 16],
  yinyang: [330, 1, [3, 9], [9, 11]],
  crown: [245, 4, [7, 10], [24, 25]],
  cx5: [253, 0, 7, 4],
  corolla: [211, 14, 12, 11],
  abarth500: [246, 3, 15, [11, 12]],
  '318d': [245, -2, 57, 56],
  gtr: [318, -5, 17, 15],
  brz: [261, 3, 6, 1],
  etron: [283, -5, 19, [2, 6]],
  '190e': [243, -4, 42, 43],
  silvia: [238, 23, [61, 62], 70, 238, 27],
  evoque: [310, -1, 0, 3],
  passat: [275, 1, 5, 9],
  roadster: [234, 10, [4, 5], 0, 248, 12],
  a4: [275, -3, 6, [8, 9]],
  x5m: [292, -10, 1, [3, 4]],
  modelx: [310, -8, 0, 1],
  defender: [295, -5, 19, [16, 21]],
  gt3: [277, 0, 6, 5, 294],
  gls580: [301, -11, 15, [2, 5, 10]],
  'm3-e46': [266, 3, 21, 11],
  aventador: [275, -4, 21, 20, 305],
  rs6: [299, 2, 13, [3, 10]],
  challenger: [250, -13, 15, 18],
  rx450h: [260, -5, [10, 25], 7],
  sf90: [310, 8, 13, [4, 6]],
  sportage: [250, -5, 0, [1, 3]],
  golf: [246, 9, [14, 15], 16],
  peugeot2008: [246, 0, 1, [3, 4, 5, 7, 8]],
  lc200: [297, 14, 1, [3, 4]],
}

// Only these tyres have fasteners, centre caps or a wheel face in the
// rubber primitive. Skip the per-triangle cut on clean tread meshes,
// including the detailed 440k-triangle set on the Abarth.
const sharedRubber = new Set([
  'evo',
  'civic',
  'explorer',
  'ae86',
  'fairlady-z',
  'sentra',
  'skyline-r34',
  'swift',
  'yinyang',
  'cx5',
  'corolla',
  'gtr',
  'evoque',
  'passat',
  'a4',
  'modelx',
  'rx450h',
  'peugeot2008',
  'lc200',
])

// Outer edge of the rotor in wheel-local metres where the wheel face and
// the disc share a material. Keep the original rotor out of a stock recolour.
const rotorDepth: Partial<Record<string, number>> = {
  r8: 0.079,
  sf90: 0.066,
  brz: 0.002,
}

export function fitRim(id: string, rear: boolean, width: number) {
  const profile = profiles[id]
  if (!profile) throw new Error('该车型暂无可替换的轮毂数据')
  const [radius, offset, tyre, spokes, backRadius = radius, backOffset = offset] = profile
  const has = (slots: Slots, slot: number) => (Array.isArray(slots) ? slots.includes(slot) : slots === slot)
  return {
    radius: (rear ? backRadius : radius) * 0.001,
    depth: width * 0.5 + (rear ? backOffset : offset) * 0.001,
    sharedRubber: sharedRubber.has(id),
    rotorDepth: rotorDepth[id],
    isTyre: (slot: number) => has(tyre, slot),
    isSpoke: (slot: number) => has(spokes, slot),
  }
}
