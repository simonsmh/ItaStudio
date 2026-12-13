import { checkTeslaUV, paintShopId } from './tesla'
import { fetchMask } from './teslaProjection'
import { buildTeslaLookup, lookupSize, type UVCar } from './teslaLookup'

let last: { id: string; table: Promise<Uint32Array> } | undefined

// The map only depends on the trim. Build once off the render thread, then
// reuse it when replacing artwork or assigning a second PNG. Retain one
// 16 MiB map at most. Neither the source PNG nor the project enters a worker.
async function compile({ id, length, width, height }: UVCar) {
  const car = { id: paintShopId(id), length, width, height }
  const mask = await fetchMask(car.id)
  let worker: Worker | undefined
  try {
    worker = new Worker(new URL('./teslaUV.worker.ts', import.meta.url), { type: 'module' })
    return await new Promise<Uint32Array>((resolve, reject) => {
      worker!.onmessage = (event) => resolve(event.data)
      worker!.onerror = (event) => {
        event.preventDefault()
        reject(event.error)
      }
      worker!.onmessageerror = reject
      worker!.postMessage({ car, mask })
    })
  } catch {
    // Imported local projects can run on hosts without worker support.
    return buildTeslaLookup(car, mask)
  } finally {
    worker?.terminate()
  }
}

export async function previewAtlas(car: UVCar, source: HTMLImageElement) {
  const { naturalWidth: w, naturalHeight: h } = source
  checkTeslaUV(car.id, w, h)
  if (last?.id !== car.id) {
    const table = compile(car)
    last = { id: car.id, table }
    table.catch(() => {
      if (last?.table === table) last = undefined
    })
  }
  const lookup = await last.table
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw Error('无法创建车衣画布')
  ctx.drawImage(source, 0, 0)
  const src = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer)
  canvas.width = canvas.height = lookupSize
  const image = ctx.createImageData(lookupSize, lookupSize)
  const pixels = new Uint32Array(image.data.buffer)
  for (let i = 0; i < pixels.length; i++) if (lookup[i]) pixels[i] = src[lookup[i] - 1]
  ctx.putImageData(image, 0, 0)
  return canvas
}
