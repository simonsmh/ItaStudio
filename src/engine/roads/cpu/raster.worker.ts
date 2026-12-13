import { execute, type Batch, type Init, type ThreadApi } from './passes'

let api: ThreadApi
self.onmessage = async ({ data }: MessageEvent<Init | Batch>) => {
  try {
    if ('module' in data) {
      const result = await WebAssembly.instantiate(data.module, { env: { memory: data.memory } })
      api = result.exports as unknown as ThreadApi
      api.__stack_pointer.value = data.stack
      api.__wasm_init_tls(data.local)
    } else {
      execute(api, data)
    }
    self.postMessage(null)
  } catch (err) {
    self.postMessage(err instanceof Error ? err.message : String(err))
  }
}
