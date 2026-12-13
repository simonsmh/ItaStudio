// Recover the public CC BY source GLBs used by tools/vehicles.mjs.
// e.g. node tools/vehicle-sources.mjs model3-highland models-plaid
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  copyFileSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { dirname, resolve, join } from 'node:path'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize } from '@gltf-transform/functions'
import { MeshoptDecoder } from 'meshoptimizer'
const sources = JSON.parse(readFileSync(new URL('vehicle-sources.json', import.meta.url), 'utf8'))
const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(sources)
for (const id of ids) assert(Object.hasOwn(sources, id), 'Unknown source ID ' + id)
const dir = resolve(process.env.ITASTUDIO_SOURCES || 'scratch/vehicle-sources')
for (const part of ['src', 'originals']) mkdirSync(join(dir, part), { recursive: true })
let io
async function decoder() {
  if (io) return io
  // Load the legacy decoder shipped with our pinned Three.js dependency in
  // CommonJS mode. Never use a wrapper from a downloaded asset directory.
  const require = createRequire(import.meta.url)
  const lib = resolve(dirname(require.resolve('three')), '../examples/jsm/libs/draco/gltf')
  const tmp = mkdtempSync(join(tmpdir(), 'itastudio-draco-'))
  try {
    const wrapper = join(tmp, 'decoder.cjs')
    copyFileSync(join(lib, 'draco_wasm_wrapper.js'), wrapper)
    const draco = await require(wrapper)({ wasmBinary: readFileSync(join(lib, 'draco_decoder.wasm')) })
    await MeshoptDecoder.ready
    io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': draco })
      .setLogger(new Logger(Logger.Verbosity.ERROR))
    return io
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
function verify(bytes, record, key) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  assert.equal(
    createHash('sha256').update(data).digest('hex'),
    record[key],
    'SHA-256 mismatch for ' + record.file,
  )
  assert.equal(data.toString('ascii', 0, 4), 'glTF')
  assert.equal(data.readUInt32LE(4), 2)
  assert.equal(data.readUInt32LE(8), data.length)
  assert.equal(data.toString('ascii', 16, 20), 'JSON')
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'))
  assert.equal(json.asset.version, '2.0')
  assert.deepEqual(json.asset.extras, record.credit)
  assert.match(record.credit.license, /^CC-BY-4\.0\b/)
}
function save(file, bytes) {
  const tmp = file + '.' + process.pid + '.tmp'
  writeFileSync(tmp, bytes, { flag: 'wx' })
  renameSync(tmp, file)
}
async function download(record) {
  const url = new URL(record.url)
  assert(['https://raw.githubusercontent.com', 'https://huggingface.co'].includes(url.origin))
  const result = await fetch(url, { signal: AbortSignal.timeout(150000) })
  if (!result.ok) throw Error('HTTP ' + result.status + ' for ' + url)
  const bytes = Buffer.alloc(record.bytes)
  let offset = 0
  for await (const chunk of result.body) {
    if (offset + chunk.length > bytes.length) throw Error('Source exceeds recorded size')
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  assert.equal(offset, record.bytes)
  return bytes
}
for (const id of ids) {
  const source = sources[id]
  assert.match(source.file, /^[a-f0-9]{32}\.glb$/)
  const raw = join(dir, source.decompress ? 'src' : 'originals', source.file)
  const out = join(dir, 'originals', source.file)
  const exists = existsSync(raw)
  const bytes = exists ? readFileSync(raw) : await download(source)
  verify(bytes, source, 'sha256')
  if (!exists) save(raw, bytes)
  if (!existsSync(out)) {
    const reader = await decoder()
    const model = await reader.readBinary(bytes)
    await model.transform(dequantize())
    for (const ext of model.getRoot().listExtensionsUsed())
      if (/compression|mesh_quantization/.test(ext.extensionName)) ext.dispose()
    const decoded = await reader.writeBinary(model)
    verify(decoded, source, 'decodedSha256')
    save(out, decoded)
  } else verify(readFileSync(out), source, 'decodedSha256')
  console.log('Verified', id, out)
}
