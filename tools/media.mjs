/**
 * The R2 library is immutable. A revision can always be rolled back by
 * deploying an earlier manifest. The uploader never deletes a remote object.
 *
 *   node tools/media.mjs push   (after cf auth login, R2 read/write)
 *   node tools/media.mjs check  (verify remote sizes & ETags, no writes)
 *   node tools/media.mjs pull   (download the published library for offline use)
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'
import { setTimeout as backoff } from 'node:timers/promises'

const run = promisify(execFile)
const cmd = process.argv[2]
if (!['push', 'pull', 'check'].includes(cmd)) throw Error('Expected push, pull or check')
const cf = process.env.ITA_CF_CLI || 'cf'
const file = resolve('cloudflare/media.json')
const bucket = 'itastudio-media'
const origin = new URL(process.env.ITA_MEDIA_ORIGIN || 'https://itastudio.simonsmh.workers.dev/')
const json = (name) => JSON.parse(readFileSync(name, 'utf8'))
const snapshot = json(file)
// These GLBs ship with the open-source checkout and Workers Static Assets.
const staticCars = new Set([
  'amg',
  'evo',
  'm4',
  'model3',
  'nsx',
  'r8',
  'rx7',
  'supra',
  'taycan',
  'turbo',
  'model3-highland',
  'models-plaid',
  'zeekr-7x',
  'zeekr-x',
  'haval-dog',
  'su7-ultra',
  'celica',
  'e63-wagon',
  'eqe',
  'e-w212',
  'cayman',
  's90',
  'range-sport',
  'kona-ev',
  'g70',
  'a7',
  'db11',
  'mclaren-p1',
  'mclaren-720s',
  '180sx',
  'legacy-bl',
  'huracan',
  'roush',
  'm3-g80',
  'porsche-918',
])
const addresses = [
  ...['ark', 'series'].flatMap((source) =>
    ['art', 'stickers'].flatMap((dir) =>
      json('src/data/' + source + '-' + dir + '.json').map(({ id }) => '/' + dir + '/' + id + '.webp'),
    ),
  ),
  ...json('src/data/cars.json')
    .filter((car) => !staticCars.has(car.id))
    .map((car) => '/vehicles/' + car.id + '.glb'),
].sort()
if (new Set(addresses).size !== addresses.length) throw Error('Duplicate asset path')
const digest = (buf, alg = 'sha256') => createHash(alg).update(buf).digest('hex')
const key = (path, sha) => 'library/v1/' + sha + extname(path)
function fromDisk(path) {
  if (!/^\/(art|stickers|vehicles)\/[a-zA-Z0-9_-]+\.(webp|glb)$/.test(path))
    throw Error('Invalid media path ' + path)
  const local = resolve('public' + path)
  if (!existsSync(local)) return { path, local }
  const buf = readFileSync(local)
  if (
    path.endsWith('.glb') ? buf.toString('ascii', 0, 4) !== 'glTF' : buf.toString('ascii', 8, 12) !== 'WEBP'
  )
    throw Error('Invalid signature ' + path)
  return { path, local, hash: digest(buf), size: buf.length, etag: digest(buf, 'md5') }
}
const queue = addresses.map(fromDisk)
async function invoke(args) {
  const { stdout } = await run(cf, ['r2', 'objects', ...args, '--bucket-name', bucket], {
    maxBuffer: 8 * 1024 * 1024,
    timeout: 120000,
  })
  return JSON.parse(stdout)
}
async function retry(operation, label) {
  for (let i = 0; i < 5; i++) {
    try {
      return await operation()
    } catch (e) {
      if (i === 4) throw Error('Failed ' + label + ': ' + String(e.stderr || e.message).slice(0, 200))
      await backoff(450 * 2 ** i)
    }
  }
}
async function inventory() {
  const remote = new Map()
  let more = true,
    last = ''
  while (more) {
    const page = await retry(
      () =>
        invoke([
          'list',
          '--prefix',
          'library/v1/',
          '--per-page',
          '1000',
          ...(last ? ['--start-after', last] : []),
        ]),
      'R2 listing',
    )
    for (const item of page) remote.set(item.key, item)
    more = page.length === 1000
    if (more && last === page.at(-1).key) throw Error('Pagination did not advance')
    if (more) last = page.at(-1).key
  }
  return remote
}
const remote = cmd === 'pull' ? null : await inventory()
const staged = {},
  fail = []
let processed = 0,
  changed = 0
async function consume(row) {
  const { path, hash, local, size, etag } = row
  const original = snapshot[path]
  if (cmd === 'pull') {
    if (!original) throw Error('Missing manifest entry ' + path)
    if (hash === original[0]) return
    if (hash) throw Error('Local modifications preserved, move this file before retry: ' + path)
    const data = await retry(async () => {
      const response = await fetch(new URL(path, origin))
      if (!response.ok) throw Error('HTTP ' + response.status)
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length !== original[1] || digest(bytes) !== original[0])
        throw Error('Integrity check failed')
      return bytes
    }, path)
    mkdirSync(dirname(local), { recursive: true })
    writeFileSync(local + '.part', data)
    renameSync(local + '.part', local)
    changed++
    return
  }
  if (!hash && !original) throw Error('Source image or GLB required: ' + path)
  const [sha, bytes, md5] = hash ? [hash, size, etag] : original
  if (cmd === 'check' && (!original || original[0] !== sha)) throw Error('Unpublished file ' + path)
  const object = key(path, sha)
  const ok = (record) => record?.key === object && Number(record.size) === bytes && record.etag === md5
  if (!ok(remote.get(object))) {
    if (cmd !== 'push' || !hash) throw Error('Missing or corrupt object ' + path)
    if (remote.has(object)) throw Error('R2 hash collision at ' + path)
    const mime = path.endsWith('.webp') ? 'image/webp' : 'model/gltf-binary'
    await retry(async () => {
      if (digest(readFileSync(local)) !== hash) throw Error('File changed during upload')
      const record = await invoke(['put', object, '--file', local, '--content-type', mime])
      if (!ok(record)) throw Error('Unexpected uploaded size or ETag')
    }, path)
    changed++
  }
  staged[path] = [sha, bytes, md5]
}
const parallel = Math.min(8, Math.max(1, Number(process.env.ITA_MEDIA_JOBS) || 3))
console.log(cmd, addresses.length, 'media objects', remote ? remote.size + ' already stored' : '')
await Promise.all(
  Array.from({ length: parallel }, async () => {
    while (queue.length) {
      const row = queue.shift()
      try {
        await consume(row)
      } catch (e) {
        fail.push(row.path)
        console.error(e.message)
      }
      processed++
      if (processed % 50 === 0 || processed === addresses.length)
        console.log(processed + '/' + addresses.length, 'changed', changed, 'failed', fail.length)
    }
  }),
)
if (fail.length) throw Error('Manifest unchanged. Failed objects: ' + fail.length)
if (cmd === 'push') {
  if (!addresses.length || Object.keys(snapshot).some((k) => !(k in staged)))
    throw Error('Refusing to remove managed assets from manifest')
  const out = Object.fromEntries(addresses.map((k) => [k, staged[k]]))
  writeFileSync(file + '.tmp', JSON.stringify(out, null, 2) + '\n')
  renameSync(file + '.tmp', file)
}
