// A stable verification endpoint for the deployed build. No author, host or
// private environment values are emitted, even in an unpacked source archive.
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const root = 'dist'
const read = (file) => readFileSync(join(root, file))
const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
const sha =
  process.env.WORKERS_CI_COMMIT_SHA ||
  process.env.CF_PAGES_COMMIT_SHA ||
  process.env.GITHUB_SHA ||
  spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim()
const files = readdirSync(root, { recursive: true }).filter((f) => statSync(join(root, f)).isFile())
const media = JSON.parse(readFileSync('cloudflare/media.json', 'utf8'))
const ignore = Object.keys(media)
if (ignore.length) writeFileSync(join(root, '.assetsignore'), ignore.join('\n') + '\n')
// Direct-upload and remote builds must both fit Workers Static Assets.
const oversized = files.filter(
  (name) => !media['/' + name.replaceAll('\\', '/')] && statSync(join(root, name)).size > 25 * 1024 ** 2,
)
if (oversized.length) throw Error('Static files above 25 MiB: ' + oversized.join(', '))
for (const file of files) {
  if (/(^|[/\\])(?:\.env(?:\..*)?|\.git|\.wrangler|node_modules)(?:[/\\]|$)/i.test(file)) {
    throw Error('Unexpected private or development file in release: ' + file)
  }
}
if (process.env.WORKERS_CI_COMMIT_SHA) {
  console.log('Workers Builds — running pre-deployment tests')
  const check = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/*.test.ts'], {
    stdio: 'inherit',
  })
  if (check.status !== 0) throw Error('Checks failed. Deployment cancelled.')
}
const html = read('index.html').toString()
const js = html.match(/<script[^>]+src="\.?\/(assets\/[^"]+\.js)"/)?.[1]
if (!js || !files.includes(js)) throw Error('Production entry script missing')
for (const file of ['credits.md', 'third-party-notices.txt', 'webmcp-tools.json']) {
  if (!read(file).length) throw Error('Missing release file ' + file)
}
const fingerprint = createHash('sha256').update(read(js)).digest('hex')
const meta = {
  name: manifest.name,
  version: manifest.version,
  revision: /^[a-f0-9]{40}$/i.test(sha) ? sha : null,
  sha256: fingerprint,
}
writeFileSync(join(root, 'version.json'), JSON.stringify(meta, null, 2) + '\n')
console.log('Release', meta.version, meta.revision?.slice(0, 12) || fingerprint.slice(0, 12))
