import type { RasterApi } from './mesh'

export type Pass = {
  camera: Parameters<RasterApi['camera']>
  pixels: number
  temp: number
  rigid?: [number, number]
  capture?: Parameters<RasterApi['capture']>
  accumulated?: boolean
}
export type Batch = {
  settings: Parameters<RasterApi['state']>
  passes: Pass[]
  // Address of one shared producer counter. The main thread never blocks.
  barrier?: number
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
  api.state(...batch.settings)
  const pending = batch.barrier ? new Int32Array(api.memory.buffer, batch.barrier, 1) : undefined
  let produced = false
  for (const { camera, pixels, temp, rigid, capture, accumulated } of batch.passes) {
    // Publish only the completed indirect targets. The other lanes can
    // already shade while this one is still projecting the main camera.
    if (pixels && pending && produced) {
      if (Atomics.sub(pending, 0, 1) === 1) Atomics.notify(pending, 0)
      produced = false
    }
    api.camera(...camera)
    if (rigid) api.retain(...rigid)
    if (capture) api.capture(...capture)
    api.draw()
    if (pixels && pending) {
      while (true) {
        const n = Atomics.load(pending, 0)
        if (n === 0) break
        if (n < 0 || Atomics.wait(pending, 0, n, 10000) === 'timed-out')
          throw Error('软件渲染器等待光照贴图超时')
      }
    }
    api.resolve(pixels)
    if (pixels) {
      api.film(pixels, temp)
      // Filtering every jittered sub-frame would soften fine print twice.
      if (!accumulated) api.antialias(pixels, temp)
    } else produced = true
  }
  if (produced && pending && Atomics.sub(pending, 0, 1) === 1) Atomics.notify(pending, 0)
}
