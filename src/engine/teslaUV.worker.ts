import { buildTeslaLookup, type UVCar } from './teslaLookup'

self.onmessage = ({ data }: MessageEvent<{ car: UVCar; mask: Uint8Array }>) => {
  const table = buildTeslaLookup(data.car, data.mask)
  self.postMessage(table, { transfer: [table.buffer] })
}
