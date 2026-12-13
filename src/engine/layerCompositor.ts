import {
  gradientAxis,
  maskBox,
  polygonDefault,
  type LayerEffects,
  type LayerMask,
} from '../studio/layerEffects'
import { blurAlpha, blurSupport, outlineAlpha } from './effectPixels'

type Context = CanvasRenderingContext2D
type Transform = Pick<DOMMatrixReadOnly, 'a' | 'b' | 'c' | 'd' | 'e' | 'f'>
type Area = { x: number; y: number; w: number; h: number; scale: number }
type Draw = (ctx: Context) => void
const buffers = new Map<string, Context>()

// Bounded CPU workspaces rather than one full-size temporary per layer.
// A 32K side export and an interactive drag use the same four surfaces.
function surface(key: string, area: Area) {
  let ctx = buffers.get(key)
  if (!ctx) {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw Error('没有可用的平面画布')
    ctx = context
    buffers.set(key, ctx)
  }
  const c = ctx.canvas
  if (c.width < area.w) c.width = Math.ceil(area.w / 64) * 64
  if (c.height < area.h) c.height = Math.ceil(area.h / 64) * 64
  if (ctx.isContextLost?.()) throw Error('读取分块失败，请降低导出尺寸')
  ctx.clearRect(0, 0, area.w + 4, area.h + 4)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  return ctx
}
function local(ctx: Context, m: Transform, a: Area) {
  const s = a.scale
  // A hit test may need just one sample from a previously large workspace.
  ctx.beginPath()
  ctx.rect(0, 0, a.w, a.h)
  ctx.clip()
  ctx.setTransform(m.a / s, m.b / s, m.c / s, m.d / s, (m.e - a.x) / s, (m.f - a.y) / s)
}
function blit(ctx: Context, source: Context, area: Area, target: Area, dx = 0, dy = 0) {
  ctx.drawImage(
    source.canvas,
    0,
    0,
    area.w,
    area.h,
    (area.x - target.x + dx) / target.scale,
    (area.y - target.y + dy) / target.scale,
    (area.w * area.scale) / target.scale,
    (area.h * area.scale) / target.scale,
  )
}
function scaleFor(radius: number, quality: number) {
  return radius <= quality ? 1 : 2 ** Math.ceil(Math.log2(radius / quality))
}

// Anchor reduced-resolution fields to the artwork, never the current tile.
// A translated print region must sample exactly the same rows as its neighbour.
export function effectArea(box: Area, m: Pick<Transform, 'e' | 'f'>, scale: number, pad: number): Area {
  const x0 = Math.round(m.e),
    y0 = Math.round(m.f)
  const x = x0 + (Math.floor((box.x - x0) / scale) - pad) * scale
  const y = y0 + (Math.floor((box.y - y0) / scale) - pad) * scale
  return {
    x,
    y,
    w: Math.ceil((box.x + box.w * box.scale - x) / scale) + pad,
    h: Math.ceil((box.y + box.h * box.scale - y) / scale) + pad,
    scale,
  }
}

function drawMask(ctx: Context, mask: LayerMask, w: number, h: number) {
  const box = maskBox(mask)
  const x = box.x * w,
    y = box.y * h,
    a = (w * box.width) / 2,
    b = (h * box.height) / 2
  ctx.fillStyle = '#ffffff'
  if (mask.shape === 'ellipse') {
    ctx.beginPath()
    ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (mask.shape === 'rectangle') ctx.fillRect(x - a, y - b, a * 2, b * 2)
  else if (mask.shape === 'diamond') {
    ctx.beginPath()
    ctx.moveTo(x, y - b)
    ctx.lineTo(x + a, y)
    ctx.lineTo(x, y + b)
    ctx.lineTo(x - a, y)
    ctx.closePath()
    ctx.fill()
  } else if (mask.shape === 'polygon') {
    const points = mask.points ?? polygonDefault
    ctx.beginPath()
    ctx.moveTo(points[0].x * w, points[0].y * h)
    for (const p of points.slice(1)) ctx.lineTo(p.x * w, p.y * h)
    ctx.closePath()
    ctx.fill('evenodd')
  } else {
    // A brush starts fully revealed. A fade has no implicit crop rectangle.
    if (mask.shape === 'fade') {
      const g = ctx.createLinearGradient(...gradientAxis(w, h, mask.angle ?? 0, box))
      g.addColorStop(0, '#ffffff')
      g.addColorStop(1, '#ffffff00')
      ctx.fillStyle = g
    }
    ctx.fillRect(-w - h, -w - h, 3 * w + 2 * h, 2 * w + 3 * h)
  }
  ctx.strokeStyle = ctx.fillStyle = '#ffffff'
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const stroke of mask.strokes ?? []) {
    ctx.globalCompositeOperation = stroke.mode === 'erase' ? 'destination-out' : 'source-over'
    const radius = Math.min(w, h) * stroke.radius
    const points = stroke.points
    ctx.lineWidth = radius * 2
    ctx.beginPath()
    if (points.length === 1) {
      ctx.arc(points[0].x * w, points[0].y * h, radius, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.moveTo(points[0].x * w, points[0].y * h)
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x * w, points[i].y * h)
      ctx.stroke()
    }
  }
}

// Shadow, keyline and blur radii use a physical length on the unwrapped
// sheet. Rotation and flipping apply to the shift vector too.
export function effectGeometry(fx: LayerEffects | undefined, w: number, h: number, m: Transform) {
  const s = Math.min(w, h)
  const short = s * Math.min(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d))
  const shadow = fx?.shadow
  const x = shadow?.x ?? 0,
    y = shadow?.y ?? 0
  return {
    dx: (m.a * x + m.c * y) * s,
    dy: (m.b * x + m.d * y) * s,
    sigma: (shadow?.blur ?? 0) * short,
    feather: (fx?.mask?.feather ?? 0) * short,
    radius: (fx?.outline?.width ?? 0) * short,
  }
}

export function effectMargin(fx: LayerEffects | undefined, short: number) {
  const shadow = fx?.shadow
  const offset = shadow ? short * Math.hypot(shadow.x, shadow.y) : 0
  const sigma = (shadow?.blur ?? 0) * short
  const radius = (fx?.outline?.width ?? 0) * short
  const shadowStep = scaleFor(sigma, 12)
  return Math.ceil(
    Math.max(
      radius + 2 * scaleFor(radius, 128),
      offset + (blurSupport(sigma / shadowStep) + 2) * shadowStep,
    ),
  )
}

// Draw an isolated layer in device coordinates. Destination-out erasers are
// strictly local, and opacity/blending apply once to the entire result.
export function compositeLayer(
  ctx: Context,
  w: number,
  h: number,
  fx: LayerEffects,
  opacity: number,
  draw: Draw,
  kind: 'image' | 'pattern' | 'text',
) {
  const m = ctx.getTransform()
  const { dx, dy, sigma, feather, radius } = effectGeometry(fx, w, h, m)
  const shadow = fx.shadow?.opacity === 0 ? undefined : fx.shadow
  const outline = radius > 0 && fx.outline?.opacity !== 0 ? fx.outline : undefined
  const gradient = fx.gradient
  const mask = fx.mask
  const virtual = kind === 'image' ? 0 : kind === 'text' ? Math.max(w, h) * 0.65 : Math.max(w, h) * 0.35
  const cx = m.e + (m.a * w + m.c * h) * 0.5,
    cy = m.f + (m.b * w + m.d * h) * 0.5
  const hx = Math.abs(m.a) * (w * 0.5 + virtual) + Math.abs(m.c) * (h * 0.5 + virtual) + 2
  const hy = Math.abs(m.b) * (w * 0.5 + virtual) + Math.abs(m.d) * (h * 0.5 + virtual) + 2
  const fogStep = scaleFor(sigma, 12),
    edgeStep = scaleFor(radius, 128)
  const fogPad = blurSupport(sigma / fogStep) + 2,
    edgePad = Math.ceil(radius / edgeStep) + 2
  const shade = shadow ? fogPad * fogStep : 0,
    stroke = outline ? edgePad * edgeStep : 0
  const minX = Math.max(0, Math.floor(cx - hx - Math.max(stroke, shadow ? shade - dx : 0)))
  const minY = Math.max(0, Math.floor(cy - hy - Math.max(stroke, shadow ? shade - dy : 0)))
  const maxX = Math.min(ctx.canvas.width, Math.ceil(cx + hx + Math.max(stroke, shadow ? shade + dx : 0)))
  const maxY = Math.min(ctx.canvas.height, Math.ceil(cy + hy + Math.max(stroke, shadow ? shade + dy : 0)))
  if (!(minX < maxX && minY < maxY)) return
  const quality = ctx.imageSmoothingQuality
  function ink(area: Area, matrix: Transform) {
    const src = surface('ink', area)
    src.save()
    try {
      local(src, matrix, area)
      src.imageSmoothingQuality = quality
      src.save()
      try {
        draw(src)
      } finally {
        src.restore()
      }
      if (gradient && gradient.opacity !== 0) {
        const g =
          gradient.kind === 'radial'
            ? src.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2)
            : src.createLinearGradient(...gradientAxis(w, h, gradient.angle ?? 0))
        g.addColorStop(0, gradient.from)
        g.addColorStop(1, gradient.to)
        src.globalCompositeOperation = 'source-atop'
        src.fillStyle = g
        src.globalAlpha = gradient.opacity ?? 1
        src.fillRect(-w - h, -w - h, 3 * w + 2 * h, 2 * w + 3 * h)
      }
    } finally {
      src.restore()
    }
    if (mask) {
      const s = Math.max(area.scale, scaleFor(feather, 12))
      const sigma = feather / s
      const region = effectArea(area, matrix, s, sigma > 0 ? blurSupport(sigma) + 2 : 0)
      const matte = surface('mask', region)
      matte.save()
      try {
        local(matte, matrix, region)
        drawMask(matte, mask, w, h)
      } finally {
        matte.restore()
      }
      if (sigma > 0) {
        const image = matte.getImageData(0, 0, region.w, region.h)
        blurAlpha(image, sigma)
        matte.putImageData(image, 0, 0)
      }
      src.save()
      src.globalCompositeOperation = mask.invert ? 'destination-out' : 'destination-in'
      blit(src, matte, region, area)
      src.restore()
    }
    return src
  }
  const shift = Math.max(Math.abs(dx), Math.abs(dy))
  const shareShadow = shadow && fogStep === 1 && edgeStep === 1 && shift + fogPad <= 128
  const sharedPad = Math.max(
    shareShadow ? Math.ceil(shift) + fogPad : 0,
    outline && edgeStep === 1 ? edgePad : 0,
  )
  const shifted = { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e + dx, f: m.f + dy }
  ctx.save()
  try {
    ctx.resetTransform()
    ctx.globalAlpha = opacity
    ctx.globalCompositeOperation = fx.blend && fx.blend !== 'normal' ? fx.blend : 'source-over'
    for (let y = minY; y < maxY; y += 768) {
      for (let x = minX; x < maxX; x += 1024) {
        const tile = {
          x,
          y,
          w: Math.min(1024, maxX - x),
          h: Math.min(768, maxY - y),
          scale: 1,
        }
        const group = shadow || outline ? surface('group', tile) : undefined
        const decorate = (source: Context, area: Area, drop: boolean, tx = 0, ty = 0) => {
          const img = source.getImageData(0, 0, area.w, area.h)
          if (drop) blurAlpha(img, sigma / area.scale, shadow!.color, shadow!.opacity ?? 0.5)
          else outlineAlpha(img, radius / area.scale, outline!.color, outline!.opacity ?? 1)
          const temp = surface('tint', area)
          temp.putImageData(img, 0, 0)
          blit(group!, temp, area, tile, tx, ty)
        }
        if (shadow && !shareShadow) {
          const region = effectArea(tile, shifted, fogStep, fogPad)
          decorate(ink(region, shifted), region, true)
        }
        if (outline && edgeStep > 1) {
          const region = effectArea(tile, m, edgeStep, edgePad)
          decorate(ink(region, m), region, false)
        }
        const area = effectArea(tile, m, 1, sharedPad)
        const src = ink(area, m)
        if (shareShadow) decorate(src, area, true, dx, dy)
        if (outline && edgeStep === 1) decorate(src, area, false)
        if (group) blit(group, src, area, tile)
        const start = group ? 0 : sharedPad
        ctx.drawImage((group ?? src).canvas, start, start, tile.w, tile.h, x, y, tile.w, tile.h)
      }
    }
  } finally {
    ctx.restore()
  }
}
