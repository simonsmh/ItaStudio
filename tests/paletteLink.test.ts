import assert from 'node:assert/strict'
import test from 'node:test'
import { paletteFromURL, paletteLink } from '../src/studio/paletteLink'

test('share links carry only the built-in artwork and palette choice', () => {
  const url = new URL(
    paletteLink('https://example.test/path/index.html?draft=private#extra', 'lily', 'contrast'),
  )
  assert.equal(url.href, 'https://example.test/path/?palette=lily&colorway=contrast')
  assert.deepEqual(paletteFromURL(url.search), { id: 'lily', variant: 'contrast' })
  assert.deepEqual(paletteFromURL('?palette=ak-1035'), { id: 'ak-1035', variant: 'theme' })
  assert.deepEqual(paletteFromURL('?palette=hsr-the-herta&colorway=analogous&target=design'), {
    id: 'hsr-the-herta',
    variant: 'analogous',
  })
  assert.throws(() => paletteLink('https://example.test/', 'private', 'theme'))
})
test('unrecognized links cannot load a local asset or execute an operation', () => {
  for (const q of [
    '',
    '?palette=',
    '?palette=flower',
    '?palette=chixia',
    '?palette=local-image',
    '?palette=lily&colorway=apply',
    '?palette=https://example.test/photo.png',
    '?palette=' + 'x'.repeat(120),
  ])
    assert.equal(paletteFromURL(q), undefined)
})
