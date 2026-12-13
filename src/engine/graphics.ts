import { drawEdition } from '../editions'
import type { Paint, Decal } from '../studio/types'
import { mix } from '../studio/colors'
import { drawMotif } from '../data/motifs/decals'

type Context = CanvasRenderingContext2D
// Resolution-independent artwork. Every motif lives in its own transformable layer.
export function pattern(c: Context, kind: string, p: Paint, w: number, h: number) {
  if (kind.startsWith('ed-')) return drawEdition(c, kind, p, w, h)
  if (kind.startsWith('ita-')) return drawMotif(c, kind, p, w, h)
  c.save()
  c.scale(w / 1000, h / 250)
  const { primary: P, accent: A, line: G } = p
  const ink = mix(P, '#050318', 0.77),
    shadow = mix(P, '#16071b', 0.45),
    glow = mix(P, '#f9eeff', 0.52)
  type Color = CanvasGradient | string
  function grad(x0: number, y0: number, x1: number, y1: number, ...colors: string[]) {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
    return g
  }
  const stroke = (path: string, color: Color, width: number) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(path))
  }
  const fill = (path: string, color: Color) => {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }
  const hue = grad(0, 190, 45, 45, ink, P, A, shadow)
  const foil = grad(5, 212, 190, 7, G, '#fff9cf', '#ce8843', G, '#ffffff', G)
  const crystal = grad(10, 200, 46, 110, shadow, P, glow, P, A)
  function star(x: number, y: number, size: number) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    fill('M0 -1 Q0 0 .9 0 Q0 0 0 1 Q0 0 -.9 0 Q0 0 0 -1', '#fff')
    c.restore()
  }
  if (kind === 'shards') {
    // Alternating hard edges, narrow exposed paint and foil keylines meet the rocker panel.
    fill(
      'M-40 232L165 134 110 177 356 56 316 95 561 4 805 78 992 17 941 65 1060 58 907 234 298 234 383 181 241 249 73 242 135 197Z',
      grad(118, 69, 160, 234, shadow, P, ink, shadow),
    )
    fill(
      'M75 232L262 143 166 206 509 28 482 68 670 23 779 108 922 38 770 194 303 231 407 186 186 233Z',
      grad(520, 42, 489, 197, P, shadow, ink),
    )
    fill(
      'M-10 164L137 99 68 145 218 81 124 150 200 118 71 198 79 168Z',
      grad(34, 197, 6, 143, ink, P, A, shadow),
    )
    fill('M15 186L158 106 105 145 203 92 151 141 72 177 95 158Z', crystal)
    fill('M85 166L240 76 167 135Z', P)
    fill('M141 103L277 43 228 82 309 59 172 124 199 98Z', hue)
    fill(
      'M184 84L317 32 256 70 418 28 290 83 322 61 217 105 258 63Z',
      grad(235, 49, 249, 94, glow, P, shadow, A),
    )
    fill(
      'M253 99L354 29 328 64 460 10 385 55 484 30 310 119 334 88Z',
      grad(350, 101, 334, 48, ink, A, P, glow),
    )
    fill('M356 86L490 17 388 82 452 57 399 87 337 121Z', crystal)
    fill(
      'M587 213L916 17 827 103 1024 19 977 61 1053 41 801 198 853 148Z',
      grad(775, 50, 850, 164, shadow, P, ink, P, A),
    )
    fill(
      'M775 110L875 9 823 73 969 5 870 92 978 47 818 164 878 106Z',
      grad(828, 28, 889, 100, ink, P, A, shadow),
    )
    fill(
      'M68 227L295 186 259 215 441 185 367 226 699 185 641 215 911 147 895 179 1018 99 1018 246 5 246Z',
      grad(85, 174, 99, 239, ink, P, ink),
    )
    fill('M-24 227L61 195 49 213 227 158 70 229 127 202 49 236Z', crystal)
    fill('M157 232L343 121 264 188 347 156 192 236Z', grad(230, 165, 277, 205, shadow, A, ink))
    fill('M264 239L482 166 374 216 522 182 401 232 471 212 197 247Z', grad(298, 213, 309, 241, P, A, ink))
    fill('M277 224L379 193 308 225 544 175 335 234 576 203 450 243 0 240Z', '#ffffff')
    fill('M579 235L882 153 780 198 1002 133 974 184 743 233 810 199 619 235Z', hue)
    fill('M0 227L195 189 28 234 94 233 48 249 0 245Z', P)
    const shards = [
      'M42 152L154 93 103 132Z',
      'M68 150L114 128 58 169Z',
      'M218 90L245 76 210 103Z',
      'M268 71L328 47 294 74Z',
      'M153 136L232 88 167 140Z',
      'M97 175L195 120 137 165Z',
      'M817 71L924 15 892 57Z',
      'M867 89L962 28 890 92Z',
      'M924 91L1001 42 973 77Z',
      'M124 212L308 111 180 198Z',
      'M232 195L304 163 266 201Z',
      'M57 226L152 197 116 219Z',
      'M775 206L889 134 804 206Z',
      'M870 190L980 151 892 203Z',
    ]
    shards.forEach((s, i) => fill(s, [A, shadow, P, glow, ink, crystal][i % 6]))
    for (const path of [
      'M14 181L199 84 153 122 368 22',
      'M-10 231L302 93 298 97 460 28',
      'M260 232L412 187 365 210 596 150',
      'M687 113L984 12',
      'M577 234L1009 106',
    ]) {
      stroke(path, ink, 2.5)
      stroke(path, foil, 1.3)
    }
    stroke('M-5 221L316 107 223 170 373 98', glow, 0.9)
    stroke('M38 192L244 74 201 109 289 64', '#fff', 1.9)
    stroke('M34 236L365 187 298 210 550 172', foil, 0.9)
    stroke('M800 81L944 15 880 76 982 30', '#fff', 1.6)
    for (let i = 0; i < 75; i++) {
      const x = (i * 381.56) % 1000,
        y = 70 + ((i * 41.3) % 140) - 30 * Math.sin(x / 160)
      if (x > 335 && x < 795) continue
      star(x, y, i % 7 ? 1.8 : 6.5)
    }
  }
  if (kind === 'bolt') {
    const path = 'M0 113 L183 115 358 97 321 122 510 120 498 128 723 95 684 135 912 107 881 121 1000 117'
    c.save()
    c.shadowBlur = w * 0.036
    c.shadowColor = P
    stroke(path, P, 11)
    c.shadowBlur = w * 0.017
    c.shadowColor = A
    stroke(path, glow, 6)
    stroke(path, '#ffffff', 2.55)
    stroke('M346 101L409 74 434 37 440 56 497 18M684 135L617 199 604 176 543 217', glow, 1.95)
    star(691, 129, 23)
    star(355, 100, 14)
    c.restore()
  }
  if (kind === 'ribbon') {
    fill(
      'M0 159 Q198 220 415 85T1000 130L1000 201Q821 36 534 153T0 184Z',
      grad(4, 62, 11, 192, A, P, shadow, ink),
    )
    fill('M0 202Q257 228 430 124T1000 97Q789 36 594 118T0 220Z', grad(388, 94, 430, 205, ink, P, glow, A))
    for (let i = 0; i < 9; i++) {
      c.save()
      c.translate(0, i * 4)
      stroke('M0 145 Q240 219 459 65 T1000 98', i % 3 === 0 ? foil : i % 2 ? P : '#ffffff77', 1)
      c.restore()
    }
    stroke('M0 232C443 294 659 -76 1000 66', G, 3)
  }
  if (kind === 'crown') {
    for (const k of [-1, 1]) {
      c.save()
      c.translate(500, 0)
      c.scale(k, 1)
      fill(
        'M0 221L275 140 234 146 436 48 351 76 427 16 170 90 226 29 0 89Z',
        grad(40, 40, 100, 211, P, ink, shadow, P, A),
      )
      fill('M5 219L207 137 195 153 393 49 233 152Z', grad(153, 70, 233, 200, glow, P, A))
      fill('M103 156L375 37 332 77 447 57 190 121 217 90Z', hue)
      fill('M272 124L477 34 384 87Z', P)
      stroke('M0 232L320 128 280 131 490 26', foil, 3.85)
      stroke('M0 212L360 75 360 104 463 47', '#fff', 1.6)
      stroke('M0 201L157 173 142 165 427 88', G, 1.4)
      c.restore()
    }
  }
  if (kind === 'sprint') {
    fill(
      'M0 144L546 21 403 65 998 14 632 182 443 224 621 146 147 233 475 134Z',
      grad(40, 190, 74, 20, P, shadow, A, ink),
    )
    fill('M111 188L739 53 544 145Z', hue)
    fill('M431 248L1000 165 1000 84 859 145Z', crystal)
    stroke('M0 134L1000 10 M934 33 L354 249', foil, 4)
  }
  if (kind === 'hex') {
    c.strokeStyle = P
    c.lineWidth = 3
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 17; i++) {
        const x = 35 + i * 56,
          y = 27 + j * 48 + (i % 2) * 24
        c.beginPath()
        for (let k = 0; k <= 6; k++)
          c.lineTo(x + 25 * Math.sin((Math.PI * k) / 3), y + 25 * Math.cos((Math.PI * k) / 3))
        c.stroke()
      }
  }
  if (kind === 'stars')
    for (let i = 0; i < 31; i++)
      star(25 + (Math.floor(i * 269.3) % 915), 35 + (Math.floor(i * 439.6) % 169), 15 + (i % 4) * 6)
  if (kind === 'flag')
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 11; i++)
        if ((i + j) % 2 === 0) {
          c.fillStyle = i > 6 ? P : ink
          c.fillRect(i * 84 + 25 * (3 - j), j * 62, 84, 62)
        }
  c.restore()
}

export function drawLetters(ctx: Context, l: Decal, w: number, h: number) {
  const word = l.text || ''
  const racing = l.font === 'race'
  const font = racing
    ? 'italic 900 136px "Playfair Display",Georgia,"Times New Roman",serif'
    : l.font === 'serif'
      ? word === '祀'
        ? '400 132px "Ita Brush","Noto Serif CJK SC",serif'
        : 'bold 132px "Ita Mincho","Noto Serif CJK SC",serif'
      : l.font === 'narrow'
        ? '800 135px "Barlow Condensed",sans-serif'
        : '850 135px "Inter Variable","Noto Sans CJK SC",sans-serif'
  ctx.save()
  ctx.font = font
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.lineJoin = 'round'
  if ('letterSpacing' in ctx) ctx.letterSpacing = (l.spacing ?? (racing ? -3 : 0)) + 'px'
  const m = ctx.measureText(word)
  const totalH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 120
  ctx.scale(w / Math.max(1, m.width + 14), (h * (l.subtitle ? 0.6 : 0.91)) / totalH)
  if (racing) ctx.transform(1, 0, -0.072, 1, 7, 0)
  const x = 3,
    y = m.actualBoundingBoxAscent
  if (l.outline) {
    ctx.strokeStyle = l.stroke ?? '#000000'
    ctx.lineWidth = l.outline
    ctx.strokeText(word, x, y)
  }
  ctx.fillStyle = l.color ?? '#ffffff'
  ctx.fillText(word, x, y)
  ctx.restore()
  if (l.subtitle) {
    ctx.save()
    ctx.font = 'italic 800 48px "Barlow Condensed",sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const title = ctx.measureText(l.subtitle)
    ctx.scale(w / Math.max(1, title.width), (h * 0.208) / 48)
    const baseline = (h * 0.64) / ((h * 0.205) / 48)
    if (l.outline && l.outline > 2) {
      ctx.lineJoin = 'round'
      ctx.strokeStyle = l.stroke ?? '#000000'
      ctx.lineWidth = l.outline * 0.36
      ctx.strokeText(l.subtitle, 0, baseline)
    }
    ctx.fillStyle = l.color ?? '#ffffff'
    ctx.fillText(l.subtitle, 0, baseline)
    ctx.restore()
    ctx.save()
    ctx.translate(0, h * 0.86)
    ctx.transform(1, 0, -0.65, 1, 0, 0)
    ctx.fillStyle = l.color ?? '#ffffff'
    for (let i = 0; i < 3; i++) ctx.fillRect(w * i * 0.094, 0, w * 0.064, h * 0.14)
    ctx.restore()
  }
}
