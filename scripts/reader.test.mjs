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

test('all 66 KJV books load independently from local data and preserve verse counts and names', async t => {
  const { readFile } = await import('node:fs/promises')
  const fetch = t.mock.method(globalThis, 'fetch', async path => ({
    ok: true, json: async () => JSON.parse(await readFile(new URL('../public'+path, import.meta.url),'utf8'))
  }))
  let total=0
  for (const book of books) {
    const data=await loadKJVBook(book)
    assert.equal(fetch.mock.calls.at(-1).arguments[0],'/bible/kjv/'+book.code+'.json')
    assert.equal(data.bookName,book.en)
    for(let n=1;n<=book.chapters;n++){
      const entries=data.chapters[n]
      assert.ok(entries.length)
      assert.ok(entries.every((v,i)=>v.number===i+1&&v.text.trim()))
      total+=entries.length
    }
  }
  assert.equal(total,31102)
  assert.equal(fetch.mock.callCount(),66)
  const john=await loadKJVBook(books.find(b=>b.code==='JHN'))
  assert.match(john.chapters[3][15].text,/For God so loved the world/)
})

test('MSB preserves verse gaps and matching ranges',()=>{
  assert.deepEqual(alignVerses(entries(1,2,3,4),entries(1,'3-4'),true),['v1','','v3-4',''])
  assert.deepEqual(alignVerses(entries('1-2',3),entries(1,2,3),true),['v1 v2','v3'])
})
