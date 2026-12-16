import test from 'node:test'
import assert from 'node:assert/strict'
import { alignVerses, indexChapterNotes } from '../src/data/reader.js'
import { books, loadKJVBook } from '../src/data/burmeseBible.js'

const entries = (...numbers) => numbers.map(number => ({ number, text: 'v' + number }))

test('comparison joins separate verses and displays merged translations once', () => {
  assert.deepEqual(
    alignVerses(entries(1, '2-3', 4, 5, 6), entries(1, 2, 3, '4-5', 6)),
    ['v1', 'v2 v3', 'v4-5', '', 'v6']
  )
  assert.deepEqual(alignVerses(entries(1, 2), entries(3)), ['v3', ''])
  assert.deepEqual(alignVerses(entries(1, 2), []), ['', ''])
})

test('grouped and legacy notes coexist without crossing chapter boundaries', () => {
  const group = { book: 'PSA', chapter: 119, verses: [1, '1', '2-3'] }
  const storage = { getItem: key => key === 'bible-note-PSA:119:1' ? 'legacy' : null }
  const notes = indexChapterNotes(
    [group, { ...group, chapter: 118 }, { ...group, book: 'GEN' }],
    'PSA', 119, entries(1, '2-3', 4), storage
  )
  assert.equal(notes.get('1').length, 2)
  assert.equal(notes.get('1')[1].id, 'legacy:PSA:119:1')
  assert.deepEqual(notes.get('2-3'), [group])
  assert.equal(notes.has('4'), false)
})

test('one shared KJV download preserves numbers, multi-word names and text cleanup', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => ({
      "Solomon's Song 1:1": '# [The] song',
      '1 John 1:1': 'First',
      'John 1:1': 'Beginning'
    })
  }))
  const results = await Promise.all(['SNG','1JN','JHN'].map(code =>
    loadKJVBook(books.find(book => book.code === code))))
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(results.map(book => book.chapters[1][0].text), ['The song','First','Beginning'])
  assert.equal(results[0].chapters[1][0].number, 1)
})
