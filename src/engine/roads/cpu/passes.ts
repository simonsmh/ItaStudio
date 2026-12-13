import type { RasterApi } from './mesh'

export type Pass = {
  camera: Parameters<RasterApi['camera']>
  pixels: number
  temp: number
  phase?: 'depth' | 'shade'
}
export type Batch = {
  settings: Parameters<RasterApi['state']>
  passes: Pass[]
}
export type Init = {
  module: WebAssembly.Module
  memory: WebAssembly.Memory
  stack: number
  local: number
}
export type ThreadApi = RasterApi & {
  readonly __stack_pointer: WebAssembly.Global
  readonly __tls_size: WebAssembly.Global
  __wasm_init_tls(address: number): void
}

// Same rendering sequence on the UI thread and on isolated workers. Each
// worker has its own stack, projection cache, visibility buffer and row range.
export function execute(api: RasterApi, batch: Batch) {
  if (batch.passes[0]?.phase !== 'shade') api.state(...batch.settings)
  for (const { camera, pixels, temp, phase } of batch.passes) {
    if (phase !== 'shade') {
      api.camera(...camera)
      api.draw()
    }
    if (phase === 'depth') continue
    api.resolve(pixels)
    if (pixels) {
      api.film(pixels, temp)
      api.antialias(pixels, temp)
    }
  }
}
