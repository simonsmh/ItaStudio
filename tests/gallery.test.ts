import { strict as assert } from 'node:assert'
import test from 'node:test'
import { filterGallery, galleryEntry, unfiltered } from '../src/studio/galleryIndex'
import { showcaseLink } from '../src/studio/showcaseLink'
import type { Showcase } from '../src/studio/showcase'

const study: Showcase = {
  id: 'study',
  angle: [30, 10],
  name: '晨光',
  carId: 'rx7',
  style: '和风折扇',
  description: '酒红底色与折扇，扇骨衬托字标',
  colors: ['#d44243', '#fff6ed'],
  cover: './showcase/study.webp',
  tips: [
    { title: '字标间距', text: '留出空隙', layerId: 'a', face: 'left' },
    { title: '金色扇面', text: '改变扇骨的角度', layerId: 'b', face: 'roof' },
  ],
}
const samples = [
  galleryEntry(study),
  galleryEntry({ ...study, id: 'character', carId: 'model3', name: '角色', hero: 'lily' }, [
    '莉莉',
    'Wuthering Waves',
  ]),
]

test('a showcase link contains just the same directory and an escaped gallery fragment', () => {
  assert.equal(
    showcaseLink('https://a:password@example.com/ita/index.html?project=private#old', 'a b&x'),
    'https://example.com/ita/#showcase=a%20b%26x',
  )
  assert.equal(
    showcaseLink('http://localhost:3583/demo/?lang=en', 'fan'),
    'http://localhost:3583/demo/#showcase=fan',
  )
  assert.equal(showcaseLink('file:///Users/a/private/index.html', 'tide'), '#showcase=tide')
})

test('the gallery works without a network or project and filters by kind and car metadata', () => {
  const find = (query: string) =>
    filterGallery(samples, { ...unfiltered, query }).map((r) => r.entry.work.id)
  assert.deepEqual(find('  ｍＡＺＤＡ  RX7 '), ['study'])
  assert.deepEqual(find('fd3s 折扇'), ['study'])
  assert.deepEqual(find('莉莉 Model 3'), ['character'])
  assert.deepEqual(find('Wuthering WAVES'), ['character'])
  assert.deepEqual(find('#D44243'), ['study', 'character'])
  assert.deepEqual(find('unknown'), [])
  assert.equal(filterGallery(samples, { ...unfiltered, kind: 'hero' })[0].entry.work.id, 'character')
  assert.equal(filterGallery(samples, { ...unfiltered, kind: 'graphic' })[0].entry.work.id, 'study')
})

test('tip-specific filters keep the source index across face changes and never combine different layers', () => {
  const found = filterGallery(samples, { ...unfiltered, query: 'ＭＡＺＤＡ 扇骨', face: 'roof' })
  assert.deepEqual(
    found.map((r) => r.matches),
    [[1]],
  )
  assert.ok(found[0].contextual)
  assert.deepEqual(filterGallery(samples, { ...unfiltered, query: '扇骨', face: 'left' }), [])
  assert.deepEqual(filterGallery(samples, { ...unfiltered, query: '字标 扇骨' }), [])
  assert.deepEqual(
    filterGallery(samples, unfiltered).map((r) => r.matches),
    [
      [0, 1],
      [0, 1],
    ],
  )
  assert.deepEqual(
    samples[0].tips.map((tip) => tip.sourceIndex),
    [0, 1],
  )
})

test('caption words can identify a precise tip while broad descriptions keep the whole design', () => {
  const byTitle = filterGallery(samples, { ...unfiltered, query: 'ｍＡｚＤａ 字标' })
  assert.deepEqual(
    byTitle.map((r) => r.matches),
    [[0]],
  )
  const byDescription = filterGallery(samples, { ...unfiltered, query: 'ｍＡｚＤａ 酒红' })
  assert.deepEqual(
    byDescription.map((r) => r.matches),
    [[0, 1]],
  )
  assert.equal(byDescription[0].contextual, false)
  assert.deepEqual(filterGallery(samples, { ...unfiltered, query: '字标', face: 'roof' }), [])
})
