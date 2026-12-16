import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { books, loadBurmeseBook } from '../src/data/burmeseBible.js'
import { loadKoreanBook } from '../src/data/koreanBible.js'

test('all local Judson books load from the app and include every chapter', async t=>{
  const fetch = t.mock.method(globalThis,'fetch',async path=>({
    ok:true, json:async()=>JSON.parse(await readFile(new URL('../public'+path, import.meta.url),'utf8'))
  }))
  let count=0
  for (const book of books) {
    const data=await loadBurmeseBook(book)
    assert.equal(fetch.mock.calls.at(-1).arguments[0],'/bible/my/'+book.code+'.json')
    for (let i=1;i<=book.chapters;i++) {
      assert.ok(data.chapters[i].length)
      count+=data.chapters[i].length
    }
  }
  assert.equal(count,31102)
})

test('a Korean book formerly split across partitions needs only one request', async t=>{
  const book=books.find(b=>b.code==='PSA')
  const chapters=Object.fromEntries(Array.from({length:150},(_,i)=>[i+1,[{number:1,text:'본문'}]]))
  const fetch=t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({bookCode:'PSA',chapters})}))
  await loadKoreanBook(book)
  assert.equal(fetch.mock.callCount(),1)
  assert.equal(fetch.mock.calls[0].arguments[0],'/bible/ko/books/PSA.json')
})

test('wrong or incomplete files are never saved as a complete local book', async t=>{
  t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({bookCode:'GEN',chapters:{1:[]}})}))
  await assert.rejects(loadBurmeseBook(books[0]),/Incomplete/)
  await assert.rejects(loadKoreanBook(books[1]),/Incomplete/)
})
