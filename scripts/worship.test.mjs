import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { findItems } from '../src/data/worshipSearch.js'

const { hymns, korean, readings } = JSON.parse(readFileSync(
  new URL('../public/worship/catalog.json', import.meta.url), 'utf8'
))

test('Korean hymn numbers, Burmese digits, legacy references and titles agree', () => {
  for (const query of ['305', '၃၀၅', '통405', '새305', '나 같은 죄인 살리신', '나같은죄인살리신']) {
    assert.deepEqual(findItems(korean, query, true).map(i => korean[i].number), [305])
  }
  assert.deepEqual(findItems(korean, '나 같은 죄인', true).map(i => korean[i].number), [305, 547])
})

test('cached titles preserve indices when filtering and sorting Myanmar hymns', () => {
  const first = hymns[0]
  assert.ok(findItems(hymns, first.title).includes(0))
  const reversed = [...hymns].reverse()
  assert.ok(findItems(reversed, first.en.toUpperCase()).includes(reversed.length - 1))
  assert.deepEqual(findItems(hymns, 'KR305').map(i => hymns[i].number), [475])
  assert.deepEqual(findItems(hymns, 'KR305'), findItems(hymns, '통405'))
})

test('reading search handles multilingual titles and exact numbered psalms', () => {
  for (const query of ['시편 1', 'Psalm 1', 'ဆာလံကျမ်း ၁']) {
    assert.deepEqual(findItems(readings, query), [0])
  }
})
