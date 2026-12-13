import { encodePixels } from './wrapFileCodec'
import type { Pixels } from './wrapFilePng'

self.onmessage = async ({ data }: MessageEvent<Pixels>) => {
  try {
    const result = await encodePixels(data)
    self.postMessage(result, { transfer: [result.bytes.buffer] })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : '车衣 PNG 编码失败' })
  }
}

// Signal successful module loading before the caller transfers pixel ownership.
self.postMessage(null)
