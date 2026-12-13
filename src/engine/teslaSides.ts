import { atlasWidth, fetchMask, sideIndices } from './teslaProjection'

/**
 * Recover the two side strips from the final encoded Tesla PNG. A proof must
 * show the user's actual exported pixels, including palette reduction and any
 * uploaded base wrap. Never counter-mirror a layer or redraw the source design.
 * Upper row = vehicle left, lower row = vehicle right. No labels or background.
 */
export async function previewTeslaSides(
  blob: Blob,
  templateId: string,
  signal?: AbortSignal,
): Promise<Blob> {
  signal?.throwIfAborted()
  const mask = await fetchMask(templateId, signal)
  const w = atlasWidth,
    h = mask.length / w
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw Error('无法创建侧面预览')
  const image = new Image()
  const url = URL.createObjectURL(blob)
  try {
    image.src = url
    await image.decode()
    signal?.throwIfAborted()
    if (image.naturalWidth !== w || image.naturalHeight !== h) throw Error('图片尺寸与车衣模板不一致')
    ctx.drawImage(image, 0, 0)
  } finally {
    URL.revokeObjectURL(url)
  }
  const source = ctx.getImageData(0, 0, w, h)
  const pixels = new Uint32Array(source.data.buffer)
  const truck = templateId === 'cybertruck'
  const include = sideIndices(templateId)
  const sides = Array.from({ length: 2 }, () => ({ left: w, right: 0, top: h, bottom: 0 }))
  // Do not crop rectangular strips from the full sheet. That cuts the outer
  // corners on Model Y L and admits the front bumper and mirrors on S and X.
  for (let i = 0; i < mask.length; i++) {
    if (!include[mask[i]]) continue
    const x = i % w,
      y = (i / w) | 0
    const side = truck ? Number(y < h / 2) : Number(x >= w / 2)
    const box = sides[side]
    box.left = Math.min(box.left, x)
    box.right = Math.max(box.right, x + 1)
    box.top = Math.min(box.top, y)
    box.bottom = Math.max(box.bottom, y + 1)
  }
  const margin = 8,
    gap = 24
  const rows = sides.map(({ left, right, top, bottom }) => ({
    width: truck ? right - left : bottom - top,
    height: truck ? bottom - top : right - left,
  }))
  const width = Math.max(...rows.map((r) => r.width))
  const height = Math.max(...rows.map((r) => r.height))
  if (rows.some((r) => r.width <= 0 || r.height <= 0)) throw Error('车衣模板缺少侧面区域')
  canvas.width = width + margin * 2
  canvas.height = height * 2 + gap + margin * 2
  const result = ctx.createImageData(canvas.width, canvas.height)
  const dest = new Uint32Array(result.data.buffer)
  for (const [side, box] of sides.entries()) {
    const x0 = margin + Math.floor((width - rows[side].width) * 0.5)
    const y0 = margin + Math.floor((height - rows[side].height) * 0.5) + side * (height + gap)
    for (let y = box.top; y < box.bottom; y++)
      for (let x = box.left; x < box.right; x++) {
        const offset = y * w + x
        if (!include[mask[offset]]) continue
        // Integer rotations preserve one-pixel lettering. Cybertruck is already
        // horizontal, with its driver's side along the bottom of the atlas.
        const u = truck
          ? side
            ? box.right - 1 - x
            : x - box.left
          : side
            ? box.bottom - 1 - y
            : y - box.top
        const v = truck
          ? side
            ? box.bottom - 1 - y
            : y - box.top
          : side
            ? x - box.left
            : box.right - 1 - x
        dest[(v + y0) * canvas.width + u + x0] = pixels[offset]
      }
  }
  ctx.putImageData(result, 0, 0)
  signal?.throwIfAborted()
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  signal?.throwIfAborted()
  if (!png) throw Error('侧面预览生成失败')
  return png
}
