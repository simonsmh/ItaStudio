// Verify the independent, publicly delivered build including the actual bytes
// loaded by the browser. Does not use a Cloudflare token or upload any data.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const origin = new URL(process.argv[2] || 'https://itastudio.simonsmh.workers.dev/')
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
// Keep independent probes from reusing a pre-rollout response for the same SHA.
const nonce = Date.now().toString(36)
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
async function read(path) {
  const url = new URL(path, origin)
  assert.equal(url.origin, origin.origin)
  url.searchParams.set('verify', head.slice(0, 12) + '-' + nonce)
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
  assert.equal(response.status, 200, path + ' HTTP ' + response.status)
  return Buffer.from(await response.arrayBuffer())
}
const version = JSON.parse(await read('version.json'))
console.log('Delivered', version.version, version.revision)
assert.equal(version.revision, head, 'The public site has not published this commit.')
assert.equal(version.version, manifest.version)
const html = (await read('./')).toString()
const entry = html.match(/<script[^>]+src="\.?\/(assets\/[^"]+\.js)"/)?.[1]
assert.ok(entry, 'No production module in index.html')
const covers = readdirSync('public/showcase')
  .filter((file) => file.endsWith('.webp'))
  .sort()
assert.ok(covers.length > 0, 'Missing showcase covers')
const stored = [
  'webmcp-tools.json',
  'roads/cpu/v2/drive.wasm',
  'roads/cpu/v2/parallel.wasm',
  ...covers.map((file) => 'showcase/' + file),
  ...['pass', 'garage', 'showroom', 'pits', 'coast', 'neon', 'city'].map(
    (scene) => 'roads/previews/' + scene + '.webp',
  ),
]
const [script, ...files] = await Promise.all([entry, ...stored].map(read))
assert.equal(digest(script), version.sha256, 'The delivered JavaScript does not match the published digest')
console.log(entry, version.sha256)
for (const [i, path] of stored.entries()) {
  const file = files[i]
  assert.equal(digest(file), digest(readFileSync('public/' + path)), path + ' is out of date')
  console.log(path, file.length, 'bytes')
}
console.log('Verified', JSON.parse(files[0]).tools.length, 'WebMCP tools')
