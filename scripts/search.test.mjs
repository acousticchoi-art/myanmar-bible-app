import test from 'node:test'
import assert from 'node:assert/strict'
import { searchBible, searchVersions, normalizeSearch } from '../src/data/bibleSearch.js'

const books = ['GEN','EXO','LEV','NUM','DEU'].map(code => ({ code, chapters: 1 }))
const verse = { number: '1-2', text: 'ကျမ်း\u200b စာ' }
const sample = { chapters: { 1: [verse] } }

test('scope and language priority preserve the five translations by default', () => {
  assert.deepEqual(searchVersions('ကျမ်းစာ', 'ko', 'all'), ['my','ko','msb','kjv','niv'])
  assert.deepEqual(searchVersions('태초', 'ko', 'all'), ['ko','my','msb','kjv','niv'])
  assert.deepEqual(searchVersions('Word', 'my', 'all'), ['kjv','niv','my','msb','ko'])
  assert.deepEqual(searchVersions('Word', 'my', 'niv'), ['niv'])
  assert.equal(normalizeSearch('In   THE beginning', 'niv'), 'in the beginning')
  assert.equal(normalizeSearch('태 초', 'ko'), '태초')
})

test('partial results are stable, ordered and bounded even with failed or incomplete books', async () => {
  const updates = []
  let active=0, peak=0
  async function load(book) {
    peak=Math.max(++active,peak)
    await new Promise(resolve => setTimeout(resolve, book.code==='GEN'?20:1))
    active--
    if (book.code==='EXO') throw Error('offline')
    if (book.code==='NUM') return {chapters:{}}
    return sample
  }
  await searchBible({
    books, versions:['my'], loaders:{my:load}, query:'ကျမ်းစာ',
    signal:new AbortController().signal, onUpdate:u=>updates.push(u)
  })
  assert.equal(peak,3)
  assert.equal(updates[0].groups[0].matches.length,1)
  assert.equal(updates[0].completed,0)
  const {groups:[group],progress,completed}=updates.at(-1)
  assert.equal(completed,1)
  assert.equal(progress,5)
  assert.equal(group.checked,3)
  assert.deepEqual(group.missing,['EXO','NUM'])
  assert.deepEqual(group.matches.map(m=>m.book.code),['GEN','LEV','DEU'])
  assert.equal(group.matches[0].verse,'1-2')
})

test('cancel after first match suppresses subsequent results and additional requests', async () => {
  const controller=new AbortController()
  let calls=0, updates=0
  await searchBible({
    books, versions:['my','niv'], query:'ကျမ်းစာ', signal:controller.signal,
    loaders:{my:()=>{calls++;return sample},niv:()=>{calls++;return sample}},
    onUpdate:()=>{updates++;controller.abort()}
  })
  assert.equal(updates,1)
  assert.equal(calls,3)
})

test('total counts continue beyond the 500 displayed matches', async () => {
  let report
  await searchBible({
    books:books.slice(0,1), versions:['my'], query:'ကျမ်းစာ',
    loaders:{my:()=>({chapters:{1:Array(501).fill(verse)}})},
    signal:new AbortController().signal,onUpdate:u=>{report=u}
  })
  assert.equal(report.groups[0].total,501)
  assert.equal(report.groups[0].matches.length,500)
})

test('KJV and Korean books fail independently and can be retried', async t=>{
  const { loadKJVBook } = await import('../src/data/burmeseBible.js?failure')
  const { loadKoreanBook } = await import('../src/data/koreanBible.js?failure')
  const fetch=t.mock.method(globalThis,'fetch',async()=>({ok:false}))
  for (let i=1;i<=2;i++) {
    let report
    await searchBible({
      books:books.slice(0,4),versions:['ko','kjv'],query:'test',
      loaders:{ko:loadKoreanBook,kjv:loadKJVBook},signal:new AbortController().signal,
      onUpdate:u=>{report=u}
    })
    const urls = fetch.mock.calls.map(call=>call.arguments[0])
    for (const book of books.slice(0,4)) {
      assert.equal(urls.filter(url=>url==='/bible/kjv/'+book.code+'.json').length,i)
      assert.equal(urls.filter(url=>url==='/bible/ko/books/'+book.code+'.json').length,i)
    }
    assert.deepEqual(report.groups.map(group=>group.missing.length),[4,4])
  }
})

test('automatic search chooses just the query language or the selected English version',()=>{
  assert.deepEqual(searchVersions('ဘုရား','ko','auto'),['my'])
  assert.deepEqual(searchVersions('사랑','my','auto'),['ko'])
  assert.deepEqual(searchVersions('hope','niv','auto'),['niv'])
  assert.deepEqual(searchVersions('hope','my','auto'),['kjv'])
  assert.deepEqual(searchVersions('100','ko','auto'),['ko'])
})

test('saved-only search never calls network loaders when storage is unavailable',async()=>{
  let requests=0,report
  const versions=['my','ko','msb','kjv','niv']
  const loaders=Object.fromEntries(versions.map(v=>[v,()=>{requests++;return sample}]))
  await searchBible({books,loaders,versions,savedOnly:true,query:'test',signal:new AbortController().signal,onUpdate:r=>{report=r}})
  assert.equal(requests,0)
  assert.equal(report.completed,5)
  assert.ok(report.groups.every(g=>g.missing.length===books.length))
})

test('MSB searches stay separate from Judson and ignore Myanmar spacing', async()=>{
  assert.deepEqual(searchVersions('ကျမ်းစာ','msb','auto'),['msb'])
  assert.deepEqual(searchVersions('ကျမ်းစာ','my','msb'),['msb'])
  let report
  await searchBible({books,versions:['msb'],query:'ကျမ်းစာ',signal:new AbortController().signal,
    loaders:{msb:()=>sample},onUpdate:r=>{report=r}})
  assert.equal(report.groups[0].total,5)
  assert.equal(report.groups[0].matches[0].text,verse.text)
})
