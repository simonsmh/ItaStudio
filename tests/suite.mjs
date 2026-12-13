// Run scripts in separate browser processes so memory and local projects do not leak across cases.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

if (!process.env.URL && !existsSync('dist/index.html')) throw Error('请先执行 npm run build')
const webgl = process.argv.includes('--webgl')
const suite = webgl
  ? [
      'optics',
      'ink',
      'bodyuv',
      'sourceuv',
      'teslatrims',
      'uvbake',
      'teslauv',
      'lens',
      'graphics',
      'materials',
      'photography',
      'filmcamera',
      'shutter',
      'sharing',
      'venues',
      'benchmark',
      'rims',
      'quality',
      'browser',
      'manipulation',
      'flatdesk',
      'concepts',
      'composition',
      'finishes',
      'parked',
      'weather',
      'drive',
    ]
  : [
      'layout',
      'redeploy',
      'bodyuv',
      'sourceuv',
      'teslatrims',
      'uvreuse',
      'uvbake',
      'uvsample',
      'teslauv',
      'lens',
      'language',
      'graphics',
      'materials',
      'photography',
      'filmcamera',
      'shutter',
      'sharing',
      'venues',
      'rims',
      'tesla',
      'browser',
      'manipulation',
      'flatdesk',
      'concepts',
      'composition',
      'weather',
      'agent',
      'multilayer',
      'vector',
      'lettering',
      'layereffects',
      'continuation',
      'external',
      'publicviews',
      'drafttabs',
      'versions',
      'gallery',
      'drive',
      'roadlink',
      'parked',
      'catalog',
      'vehicleimport',
      'wheelcalibration',
      'fleetquality',
      'presets',
      'editions',
      'pivot',
      'subject',
      'colorways',
      'examples',
      'zones',
      'proof',
      'focus',
      'contrast',
      'finishes',
      'mobile',
      'environments',
      'quality',
      'showroom',
    ]
const targets = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const run = targets.length ? targets : suite
for (const test of run) {
  if (!/^[a-z]+$/.test(test) || !existsSync('tests/' + test + '.mjs')) throw Error('未知测试 ' + test)
  const dir = resolve(process.env.CAPTURES || (webgl ? 'scratch/webgl' : 'scratch/browser'), test)
  console.log('\n---', test, dir, '---')
  const result = spawnSync(process.execPath, ['tests/' + test + '.mjs'], {
    stdio: 'inherit',
    env: { ...process.env, CAPTURES: dir, ENGINE: webgl ? 'webgl' : 'auto' },
  })
  if (result.status !== 0) process.exit(result.status || 1)
}
console.log('Passed', run.length, 'browser scripts.')
