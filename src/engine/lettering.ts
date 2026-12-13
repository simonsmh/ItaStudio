import { projectFontFamily } from '../studio/fonts'
import type { Decal } from '../studio/types'

type Context = CanvasRenderingContext2D
type Label = Pick<Decal, 'text' | 'subtitle' | 'font' | 'fontId' | 'curve' | 'spacing' | 'outline'>

const sans =
  '"Noto Sans CJK SC","PingFang SC","Microsoft YaHei","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif'
const serif = '"Noto Serif CJK SC","Songti SC","SimSun","Noto Serif CJK TC","Songti TC","PMingLiU",serif'
function cjk(word: string, classic = false) {
  // Prefer the matching regional glyphs in mixed Latin / CJK artwork.
  let regional = ''
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word))
    regional = classic
      ? '"Noto Serif CJK JP","Hiragino Mincho ProN","Yu Mincho",'
      : '"Noto Sans CJK JP","Hiragino Sans","Yu Gothic",'
  else if (/\p{Script=Hangul}/u.test(word))
    regional = classic
      ? '"Noto Serif CJK KR","AppleMyungjo","Batang",'
      : '"Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",'
  return regional + (classic ? serif : sans)
}

export function letteringFont(l: Label, subtitle = false) {
  const word = (subtitle ? l.subtitle : l.text) || ''
  const local = l.fontId && projectFontFamily(l.fontId)
  if (local) return '400 ' + (subtitle ? 48 : 136) + 'px "' + local + '","Inter Variable",' + cjk(word)
  if (subtitle) return 'italic 800 48px "Barlow Condensed",' + cjk(word)
  if (l.font === 'race')
    return 'italic 900 136px "Playfair Display",Georgia,"Times New Roman",' + cjk(word, true)
  if (l.font === 'serif')
    return (word === '祀' ? '400 132px "Ita Brush",' : 'bold 132px "Ita Mincho",') + cjk(word, true)
  if (l.font === 'narrow') return '800 135px "Barlow Condensed",' + cjk(word)
  return '850 135px "Inter Variable",' + cjk(word)
}

const segmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : undefined
export function graphemes(text: string) {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment)
  const parts: string[] = []
  for (const c of text) {
    const last = parts.at(-1)
    if (
      last &&
      (/[\p{M}\p{Emoji_Modifier}\u200d]/u.test(c) ||
        last.endsWith('\u200d') ||
        (/^\p{Regional_Indicator}$/u.test(c) && /^\p{Regional_Indicator}$/u.test(last)))
    )
      parts[parts.length - 1] += c
    else parts.push(c)
  }
  return parts
}

function clusters(text: string) {
  // Keep cursive and complex-script words shaped as a single run, and
  // leave grapheme clusters (kana + marks, Hangul, emoji sequences) intact.
  if (/[\u0590-\u08ff\u0900-\u0dff]/u.test(text)) {
    const words = text.split(/(\s+)/u).filter(Boolean)
    if (/^[^\p{L}]*[\u0590-\u08ff]/u.test(text)) words.reverse()
    return words
  }
  return graphemes(text)
}

type Glyph = {
  text: string
  x: number
  width: number
  left: number
  right: number
  top: number
  bottom: number
}
type Run = {
  glyphs: Glyph[]
  font: string
  tracking: number
  skew: number
  width: number
  height: number
  baseline: number
  stroke: number
}

function style(ctx: Context, font: string, tracking: number) {
  ctx.font = font
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.direction = 'ltr'
  if ('fontKerning' in ctx) ctx.fontKerning = 'normal'
  if ('letterSpacing' in ctx) ctx.letterSpacing = tracking + 'px'
}

function measure(ctx: Context | undefined, l: Label, sub: boolean, arc: boolean): Run {
  const text = ((sub ? l.subtitle : l.text) || '').trim()
  const font = letteringFont(l, sub)
  const racing = !sub && !l.fontId && l.font === 'race'
  const stroke = (l.outline ?? 0) * (sub ? 0.36 : 1)
  const spacing = (l.spacing ?? (racing ? -3 : 0)) * (sub ? 0.35 : 1)
  const split = arc || !!(ctx && !('letterSpacing' in ctx) && spacing)
  const list = split ? clusters(text) : [text]
  const tracking = split ? 0 : spacing
  const em = sub ? 48 : 136
  const glyphs: Glyph[] = []
  let advance = 0,
    ascent = 0,
    descent = 0
  if (ctx) style(ctx, font, tracking)
  for (const item of list) {
    const m = ctx?.measureText(item)
    const width =
      m?.width ?? graphemes(item).reduce((w, c) => w + em * (/^[\u0000-\u024f]/.test(c) ? 0.62 : 1), 0)
    const previous = glyphs.at(-1)
    if (previous) {
      // Measure a pair without tracking to retain the font's kerning on
      // the arc. Clamp only extreme advances from an unusual ligature.
      const pair = ctx?.measureText(previous.text + item).width
      const kern = pair !== undefined ? pair - width - previous.width : 0
      const narrow = Math.min(previous.width, width)
      const limit = narrow * 0.28
      advance += Math.max(-narrow * 0.65, Math.max(-limit, Math.min(limit, kern)) + spacing)
    }
    const top = -(m?.actualBoundingBoxAscent ?? em * 0.77)
    const bottom = m?.actualBoundingBoxDescent ?? em * 0.13
    glyphs.push({
      text: item,
      width,
      x: advance + width * 0.5,
      left: -(m?.actualBoundingBoxLeft ?? 0),
      right: m?.actualBoundingBoxRight ?? width,
      top,
      bottom,
    })
    ascent = Math.max(ascent, -top)
    descent = Math.max(descent, bottom)
    advance += width
  }
  return {
    glyphs,
    font,
    tracking,
    skew: racing ? -0.072 : 0,
    stroke,
    width: Math.max(1, advance),
    height: Math.max(1, ascent + descent) + stroke,
    baseline: (ascent - descent) / 2,
  }
}

type Pose = {
  text: string
  a: number
  b: number
  c: number
  d: number
  x: number
  y: number
  left: number
  baseline: number
}
type Line = Omit<Run, 'glyphs'> & { letters: Pose[] }

// Geometry is measured once in font units. The thumbnail, 3D panels,
// hit tests and tiled exports use the same bounds and tangent transforms.
export function layoutLetters(l: Label, ctx?: Context) {
  const theta = (Math.max(-180, Math.min(180, l.curve ?? 0)) * Math.PI) / 180
  const direction = theta < 0 ? -1 : 1
  const sweep = Math.abs(theta)
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  const lines: Line[] = []
  function place(run: Run, scale: number, angle: number, radius: number, y: number) {
    const { glyphs, ...style } = run
    const letters: Pose[] = []
    for (const glyph of glyphs) {
      const offset = glyph.x - run.width / 2
      const rotation = (direction * angle * offset) / run.width
      const cos = Math.cos(rotation),
        sin = Math.sin(rotation)
      const a = cos * scale,
        b = sin * scale,
        c = a * run.skew - b,
        d = b * run.skew + a
      const x = angle ? direction * radius * sin : offset * scale
      const cy = y + direction * radius * (1 - cos)
      const x0 = -glyph.width / 2,
        y0 = run.baseline
      const pad = run.stroke * 0.5 + 1
      // Include negative side bearings, italic overhangs and all four
      // rotated corners of the stroked glyph, even at a full semicircle.
      for (const u of [x0 + glyph.left - pad, x0 + glyph.right + pad]) {
        for (const v of [y0 + glyph.top - pad, y0 + glyph.bottom + pad]) {
          const px = x + a * u + c * v,
            py = cy + b * u + d * v
          left = Math.min(left, px)
          right = Math.max(right, px)
          top = Math.min(top, py)
          bottom = Math.max(bottom, py)
        }
      }
      letters.push({ text: glyph.text, a, b, c, d, x, y: cy, left: x0, baseline: y0 })
    }
    lines.push({ ...style, letters })
  }
  ctx?.save()
  try {
    const main = measure(ctx, l, false, !!theta)
    const sub = l.subtitle?.trim() ? measure(ctx, l, true, !!theta) : undefined
    const factor = sub ? Math.min(1, (main.width * 0.96) / sub.width) : 0
    const gap = main.height * 0.125 + 1
    const subH = sub ? sub.height * factor : 0
    // Measure along the inside edge so adjacent glyphs never fan into
    // each other at tight angles. Both baselines share a common centre.
    const radius = sweep
      ? main.width / sweep + main.height / 2 + (direction > 0 && sub ? gap + subH : 0)
      : 0
    place(main, 1, sweep, radius, 0)
    if (sub) {
      const shift = (main.height + subH) / 2 + gap
      const subRadius = radius - direction * shift
      const subAngle = theta ? Math.min(sweep, (sub.width * factor) / Math.max(1, subRadius - subH / 2)) : 0
      place(sub, factor, subAngle, subRadius, shift)
    }
  } finally {
    ctx?.restore()
  }
  if (!lines.some((line) => line.letters.length)) return { lines, left: 0, top: 0, width: 1, height: 1 }
  return { lines, left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) }
}

let measureContext: Context | undefined
const layouts = new Map<string, ReturnType<typeof layoutLetters>>()
function layout(l: Label, ctx?: Context) {
  if (typeof document === 'undefined') return layoutLetters(l, ctx)
  if (!measureContext) {
    measureContext = document.createElement('canvas').getContext('2d') ?? undefined
    document.fonts?.addEventListener('loadingdone', () => layouts.clear())
  }
  const key = JSON.stringify([
    l.text,
    l.subtitle,
    l.font,
    l.fontId,
    l.curve,
    l.spacing,
    l.outline,
    document.fonts?.size,
  ])
  let plan = layouts.get(key)
  if (!plan) {
    plan = layoutLetters(l, measureContext ?? ctx)
    if (layouts.size >= 96) layouts.delete(layouts.keys().next().value!)
    layouts.set(key, plan)
  }
  return plan
}

export function letteringRatio(l: Label) {
  if (!l.fontId && !l.curve) {
    // Match the original straight-label rule when a user resets an arc.
    const units = Array.from(l.text ?? '').reduce((n, c) => n + (/[\u3000-\u9fff]/.test(c) ? 1 : 0.64), 0)
    return Math.max(0.75, Math.min(32, units))
  }
  const plan = layout(l)
  return Math.max(0.05, Math.min(256, plan.width / plan.height))
}

export function drawLettering(ctx: Context, l: Decal, w: number, h: number) {
  if (!l.text?.trim() || !(w > 0 && h > 0)) return
  const plan = layout(l, ctx)
  const scale = Math.min(w / plan.width, h / plan.height)
  ctx.save()
  try {
    ctx.translate((w - plan.width * scale) / 2, (h - plan.height * scale) / 2)
    ctx.scale(scale, scale)
    ctx.translate(-plan.left, -plan.top)
    ctx.lineJoin = 'round'
    ctx.strokeStyle = l.stroke ?? '#000000'
    ctx.fillStyle = l.color ?? '#ffffff'
    for (const line of plan.lines) {
      style(ctx, line.font, line.tracking)
      if (line.stroke) ctx.lineWidth = line.stroke
      // Outline the run first to avoid cutting into neighbouring fills.
      for (const stroke of line.stroke ? [true, false] : [false]) {
        for (const glyph of line.letters) {
          ctx.save()
          ctx.transform(glyph.a, glyph.b, glyph.c, glyph.d, glyph.x, glyph.y)
          if (stroke) ctx.strokeText(glyph.text, glyph.left, glyph.baseline)
          else ctx.fillText(glyph.text, glyph.left, glyph.baseline)
          ctx.restore()
        }
      }
    }
  } finally {
    ctx.restore()
  }
}
