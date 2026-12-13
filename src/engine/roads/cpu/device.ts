import { Arena, type RasterApi } from './mesh'
import { execute, type Batch, type Init, type ThreadApi } from './passes'

class Lane {
  private readonly worker = new Worker(new URL('./raster.worker.ts', import.meta.url), { type: 'module' })
  private reject?: (err: Error) => void
  send(data: Init | Batch) {
    return new Promise<void>((resolve, reject) => {
      this.reject = reject
      this.worker.onmessage = ({ data }) => {
        this.reject = undefined
        if (data) reject(Error(String(data)))
        else resolve()
      }
      this.worker.onerror = (event) => reject(Error(event.message || 'CPU worker failed'))
      this.worker.onmessageerror = () => reject(Error('工作线程无法读取渲染数据'))
      this.worker.postMessage(data)
    })
  }
  dispose() {
    this.worker.terminate()
    this.reject?.(Error('路试已结束'))
  }
}

async function moduleFile(name: string) {
  const response = await fetch('./roads/cpu/v2/' + name + '.wasm')
  if (!response.ok) throw Error('无法读取软件渲染器')
  return WebAssembly.compile(await response.arrayBuffer())
}

// Cross-origin isolation is optional. The fallback module has no dependencies
// on Worker, SharedArrayBuffer, atomics, or special response headers.
export class Device {
  private constructor(
    readonly memory: Arena,
    private readonly lanes: Lane[],
  ) {}
  static async create(synchronous = false) {
    if (
      !synchronous &&
      globalThis.crossOriginIsolated &&
      typeof Worker !== 'undefined' &&
      typeof SharedArrayBuffer !== 'undefined' &&
      navigator.hardwareConcurrency > 1
    ) {
      const lanes: Lane[] = []
      try {
        const module = await moduleFile('parallel')
        const memory = new WebAssembly.Memory({ initial: 64, maximum: 16384, shared: true })
        const result = await WebAssembly.instantiate(module, { env: { memory } })
        const api = result.exports as unknown as ThreadApi
        const arena = new Arena(api)
        const jobs: Init[] = []
        for (let i = 0; i < Math.min(navigator.hardwareConcurrency, 4); i++) {
          lanes.push(new Lane())
          const local = arena.allocate(api.__tls_size.value)
          const stack = arena.allocate(131072) + 131072
          jobs.push({ module, memory, stack, local })
        }
        // Allocate every worker before posting jobs. A rejected constructor
        // must not leave a half-created pool with outstanding promises.
        await Promise.all(lanes.map((lane, index) => lane.send(jobs[index])))
        return new Device(arena, lanes)
      } catch {
        for (const lane of lanes) lane.dispose()
      }
    }
    const result = await WebAssembly.instantiate(await moduleFile('drive'))
    return new Device(new Arena(result.exports as unknown as RasterApi), [])
  }
  get count() {
    return this.lanes.length || 1
  }
  runSync(batches: Batch[]) {
    if (this.lanes.length) throw Error('请先创建同步渲染器')
    execute(this.memory.api, batches[0])
  }
  async run(batches: Batch[]) {
    if (!this.lanes.length) {
      execute(this.memory.api, batches[0])
      return
    }
    await Promise.all(
      batches.map((batch, index) => (batch.passes.length ? this.lanes[index].send(batch) : undefined)),
    )
  }
  dispose() {
    for (const lane of this.lanes) lane.dispose()
  }
}
