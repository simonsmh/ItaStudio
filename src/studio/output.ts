import { zonesOn } from './zones'
import { zipSync } from 'fflate'
import { loadMask, clipToPaint } from '../engine/guides'
import { carById } from '../data/library'
import { captureBlob } from '../engine/stage'
import { loadPrintAssets, renderPrint, paintRegion } from '../engine/print'
import { streamPng, tiledSurface } from '../engine/large-png'
import { faces, faceNames, printRatios, type Project, type Face } from './types'
import { saveBlob } from './files'

export async function exportFlat(
  p: Project,
  face: Face | 'all',
  size: number,
  paint: boolean,
  onProgress: (label: string) => void,
  clip = false,
  signal?: AbortSignal,
) {
  await Promise.all([loadPrintAssets(p), document.fonts.ready])
  signal?.throwIfAborted()
  if (size > 8192) {
    if (face === 'all') throw Error('大幅导出请先选择单个车面')
    const width = printWidth(face, size)
    const height = Math.round(width / printRatios[face])
    const frame = { width, height }
    const mask = clip ? await loadMask(carById(p), face) : null
    if (clip && !mask) throw Error('未能载入投影轮廓，请等车型加载完毕或关闭裁切')
    const surface = tiledSurface()
    const draw = (ctx: CanvasRenderingContext2D) => {
      paintRegion(ctx, p, face, paint, frame)
      if (mask) clipToPaint(ctx.canvas, mask, frame)
    }
    try {
      onProgress('准备大幅 PNG…')
      const blob = await streamPng(
        width,
        height,
        (x, y, w, h) => surface.read(x, y, w, h, draw),
        (n) => onProgress('绘制' + faceNames[face] + ' · ' + n + '%'),
        signal,
      )
      signal?.throwIfAborted()
      saveBlob(blob, p.name + '-' + faceNames[face] + '-' + width + 'x' + height + '.png')
      return
    } finally {
      surface.dispose()
    }
  }
  const entries: Record<string, Uint8Array> = {}
  const surface = document.createElement('canvas')
  const list = face === 'all' ? faces : [face]
  try {
    for (const f of list) {
      signal?.throwIfAborted()
      onProgress('绘制' + faceNames[f] + '…')
      const width = printWidth(f, size)
      const canvas = renderPrint(p, f, width, paint, surface)
      if (clip) {
        const mask = await loadMask(carById(p), f)
        if (!mask) throw Error('未能载入投影轮廓，请等车型加载完毕或关闭裁切')
        clipToPaint(canvas, mask)
      }
      const blob = await captureBlob(canvas)
      signal?.throwIfAborted()
      if (face !== 'all') {
        saveBlob(blob, p.name + '-' + faceNames[f] + '.png')
        return
      }
      entries[f + '.png'] = new Uint8Array(await blob.arrayBuffer())
    }
    onProgress('正在打包…')
    entries['layout.json'] = new TextEncoder().encode(
      JSON.stringify(
        {
          vehicle: p.carId,
          protectedAreas: zonesOn(p),
          paint: p.paint,
          masked: clip,
          basePaint: paint,
          faces: list.map((f) => ({
            id: f,
            name: faceNames[f],
            width: printWidth(f, size),
            height: Math.round(printWidth(f, size) / printRatios[f]),
          })),
          description:
            '车身投影平面稿。投影轮廓仅用于校对，施工前请确认实车尺寸和出血。原车 UV 底图需另行套用。',
        },
        null,
        2,
      ),
    )
    const bytes = zipSync(entries, { level: 0 })
    saveBlob(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), p.name + '-分面图.zip')
  } finally {
    surface.width = 1
    surface.height = 1
  }
}
export const printWidth = (face: Face, max: number) => Math.round(max * Math.min(1, printRatios[face]))
