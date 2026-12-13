import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { supported, browserLanguage, matchLanguage } from '../src/i18n'

test('browser language order and script override explicit country guesses', () => {
  for (const [tag, language] of [
    ['ZH-tw', 'zh-Hant'],
    ['zh_hant_cn', 'zh-Hant'],
    ['zh-Hans-HK', 'zh-CN'],
    ['zh-SG', 'zh-CN'],
    ['zh-HK', 'zh-Hant'],
    ['zh-MO', 'zh-Hant'],
    ['en-US', 'en'],
    ['ja', 'ja'],
    ['KO_kr', 'ko'],
  ])
    assert.equal(matchLanguage(tag), language)
  assert.equal(matchLanguage('english'), undefined)
  assert.equal(matchLanguage(''), undefined)
  assert.equal(browserLanguage(['fr-CA', 'ja-JP', 'zh-CN'], 'en-US'), 'ja')
  assert.equal(browserLanguage(['fr-FR', 'pt'], 'zh-TW'), 'zh-Hant')
  assert.equal(browserLanguage(['de-DE']), 'en')
  assert.equal(browserLanguage([]), 'en')
})
test('all localized UI messages, character labels and editions keep the same keys and fields', () => {
  type Dict = Record<string, Record<string, string>>
  function read(lang: string): Dict {
    return JSON.parse(readFileSync('src/i18n/' + lang + '.json', 'utf8'))
  }
  const base = read('en')
  const tokens = (s: string) => s.match(/\{\d+\}/g)?.sort() || []
  for (const lang of supported.filter((lang) => lang !== 'zh-CN')) {
    const d = read(lang)
    for (const section of ['ui', 'names', 'suffixes']) {
      const keys = Object.keys(d[section])
      assert.deepEqual(keys.sort(), Object.keys(base[section]).sort())
      for (const key of keys) {
        const value = d[section][key]
        assert.ok(value.trim(), lang + ' ' + key)
        assert.deepEqual(tokens(value), tokens(key), lang + ' ' + key)
      }
    }
    assert.ok(Object.keys(d.ui).length >= 1500)
    assert.ok(Object.keys(d.names).length >= 1000)
    assert.ok(Object.keys(d.suffixes).length >= 650)
  }
})
