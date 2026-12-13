import { detailed, type Quality } from '../studio/graphics'

type Device = 'webgl' | 'mobile' | 'cpu' | 'emulated'
type Display = {
  width: number
  height: number
  dpr: number
  device: Device
  maxSide: number
  quality: Quality
}
type Draw = 'edit' | 'draft' | 'drive' | 'paused'
const FHD = 1920 * 1080,
  QHD = 2560 * 1440,
  UHD = 3840 * 2160,
  FIVE = 5120 * 2880,
  SIX = 6144 * 3456
// The editor, road and reflection probe share this decision. A narrow tab,
// a docked panel or a rotated phone should not switch the GPU memory budget.
export function mobileGraphics(
  display: Pick<Screen, 'width' | 'height'> = window.screen,
  touch = navigator.maxTouchPoints > 0,
  touchFirst = matchMedia('(pointer: coarse) and (hover: none)').matches,
) {
  return touchFirst || (touch && Math.min(display.width, display.height) <= 760)
}

// Ratios are per dimension, relative to physical display pixels. Bound the
// allocation before creating the HDR, depth and reflection targets.
export function resolution(
  screen: Display,
  phase: Draw,
  adaptiveScale = 1,
  adaptive = screen.quality === 'adaptive',
) {
  const { width, height, device, quality: q, maxSide } = screen
  const dpr = Math.max(0.5, screen.dpr)
  const cpu = device === 'cpu',
    mobile = device === 'mobile',
    emulated = device === 'emulated'
  const draft = phase === 'draft',
    live = phase === 'drive',
    road = live || phase === 'paused'
  let ratio: number, budget: number
  if (q === 'ultra') {
    ratio = Math.max(2, dpr * 2)
    budget = cpu ? UHD : mobile || emulated ? UHD : live ? FIVE : SIX
  } else if (q === 'high') {
    ratio = Math.max(1.75, dpr * 1.5)
    budget = cpu ? 5400000 : mobile || emulated ? 6800000 : live ? UHD : FIVE
  } else if (q === 'low') {
    ratio = Math.min(dpr, live ? 1 : 1.25)
    budget = emulated ? (live ? 600000 : 1600000) : live ? 1036800 : FHD
  } else if (road) {
    ratio = live ? Math.min(Math.max(dpr, 1), 1.7) : Math.min(Math.max(dpr, 1.5), 2.5)
    budget = emulated ? (live ? 920000 : 1840000) : live ? 2880000 : 5400000
  } else {
    ratio = cpu ? Math.min(2.5, Math.max(1.65, dpr)) : Math.min(2.25, Math.max(1.55, dpr))
    budget = cpu ? 2990000 : mobile || emulated ? 6450000 : UHD
  }
  if (draft) {
    if (cpu) {
      ratio = Math.min(ratio, detailed(q) ? 1.25 : 1)
      budget = q === 'ultra' ? 1200000 : q === 'high' ? 740000 : 292000
    } else if (detailed(q)) {
      // Fixed tiers keep native detail while orbiting. Avoid allocating the
      // full 6K inspection buffer on every pointer update.
      ratio = Math.min(ratio, Math.max(dpr, q === 'ultra' ? 1.6 : 1.25))
      budget = Math.min(budget, q === 'ultra' ? UHD : QHD)
    } else {
      ratio = Math.min(ratio, 1.15)
      budget = Math.min(budget, q === 'low' ? 1036800 : 2450000)
    }
  }
  const fit = Math.min(Math.sqrt(budget / (width * height)), maxSide / Math.max(width, height))
  const scale = adaptive && (live || draft) ? adaptiveScale : 1
  const px = Math.min(ratio, fit) * scale
  return {
    width: Math.max(1, Math.round(width * px)),
    height: Math.max(1, Math.round(height * px)),
    ratio: px,
    capped: fit + 0.001 < ratio,
  }
}

export function paintResolution(q: Quality, projected: number, maxEdge: number, road = false) {
  const limit = Math.min(8192, maxEdge)
  if (q === 'low') return Math.min(limit, 2048)
  if (q === 'ultra') return limit
  const base = Math.min(limit, 4096)
  return !road && projected > base * (q === 'high' ? 0.7 : 0.93) ? limit : base
}
