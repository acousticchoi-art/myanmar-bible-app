import test from 'node:test'
import assert from 'node:assert/strict'
import { bookmarkStorageKey, normalizeBookmark, bookmarkTimestamp, resolveBookmarkVersion, toggleBookmarkRecord, removeBookmarkRecord, mergeBookmarkRecords, readBookmarkRecords, readBookmarkView, listBookmarks } from '../src/data/bookmarks.js'
const mark=(book,chapter=1,verse=1,more={})=>({key:book+':'+chapter+':'+verse,book,chapter,verse,bookName:book,text:'sample',...more})
test('older bookmarks do not acquire invented translation or date',()=>{
  const old=mark('GEN')
  assert.deepEqual(normalizeBookmark(old),old)
  assert.equal(resolveBookmarkVersion(old,'my'),'my')
  assert.equal(bookmarkTimestamp(old),null)
  const fresh=mark('JHN',3,16,{version:'msb',createdAt:12345})
  assert.deepEqual(normalizeBookmark(fresh),fresh)
  assert.equal(resolveBookmarkVersion(fresh,'my'),'msb')
  assert.deepEqual(normalizeBookmark({...old,version:'bogus',createdAt:-1}),old)
})
test('bookmark validation rejects invalid books, chapters, ranges and keys',()=>{
  assert.equal(normalizeBookmark(mark('GEN',51)),null)
  assert.equal(normalizeBookmark(mark('JHN',3,'16-15')),null)
  assert.equal(normalizeBookmark(mark('JHN',3,16,{key:'bad'})),null)
  assert.equal(normalizeBookmark(mark('XXX')),null)
  assert.ok(normalizeBookmark(mark('JHN',3,'16-17')))
})
test('mutations preserve other legacy bookmarks and can remove exactly one key',()=>{
  const old=mark('GEN',1,1,{legacyExtra:'keep'})
  const fresh=mark('MAT',1,2,{version:'ko',createdAt:100})
  const next=toggleBookmarkRecord([old],fresh)
  assert.equal(next[0],old)
  assert.deepEqual(next,[old,fresh])
  assert.deepEqual(toggleBookmarkRecord(next,fresh),[old])
  assert.deepEqual(removeBookmarkRecord(next,old.key),[fresh])
})
test('testament filter and canonical or recent ordering preserve original array',()=>{
  const old=mark('JHN',1,2),other=mark('GEN',2,1),fresh=mark('MAT',3,4,{createdAt:400})
  const earlier=mark('GEN',1,1,{createdAt:100})
  const input=[old,other,fresh,earlier]
  assert.deepEqual(listBookmarks(input),[fresh,earlier,other,old])
  assert.deepEqual(listBookmarks(input,{testament:'OT',order:'canonical'}),[earlier,other])
  assert.deepEqual(listBookmarks(input,{testament:'NT'}),[fresh,old])
  assert.deepEqual(listBookmarks(input,{order:'canonical'}),[earlier,other,fresh,old])
  assert.deepEqual(input,[old,other,fresh,earlier])
})
test('search matches stored Bible text and multilingual book references',()=>{
  const gen=mark('GEN',1,1,{text:'ဘုရား\u200b သခင်'})
  const jhn=mark('JHN',3,16,{text:'For God so loved the world'})
  const items=[gen,jhn]
  assert.deepEqual(listBookmarks(items,{query:'ဘုရားသခင်'}),[gen])
  assert.deepEqual(listBookmarks(items,{query:'God so loved'}),[jhn])
  assert.deepEqual(listBookmarks(items,{query:'요한복음 3:16'}),[jhn])
  assert.deepEqual(listBookmarks(items,{query:'John3:16'}),[jhn])
  assert.deepEqual(listBookmarks(items,{query:'ယောဟန် ၃:၁၆',names:()=>['ယောဟန်']}),[jhn])
  assert.deepEqual(listBookmarks(items,{query:'요3:16',names:()=>['요']}),[jhn])
})
test('merge enriches matching legacy text and leaves conflicting versions untouched',()=>{
  const old=mark('GEN'),newer={...old,version:'my',createdAt:300}
  assert.deepEqual(mergeBookmarkRecords([old],[newer]),[newer])
  const conflicting={...newer,version:'msb',text:'different',createdAt:500}
  assert.deepEqual(mergeBookmarkRecords([newer],[conflicting]),[newer])
  assert.deepEqual(mergeBookmarkRecords([old],[conflicting]),[old])
  assert.deepEqual(mergeBookmarkRecords([newer],[newer]),[newer])
})
test('corrupt bookmark storage cannot be mistaken for an empty writable list',()=>{
  assert.deepEqual(readBookmarkRecords({getItem:key=>{assert.equal(key,bookmarkStorageKey);return null}}),[])
  assert.throws(()=>readBookmarkRecords({getItem:()=>'{'}))
  assert.throws(()=>readBookmarkRecords({getItem:()=>'{}'}))
  assert.throws(()=>readBookmarkRecords({getItem:()=>'[null]'}))
})

test('readable bookmarks remain visible when a different storage entry is damaged',()=>{
  const good=mark('GEN')
  const storage={getItem:()=>JSON.stringify([good,null])}
  assert.deepEqual(readBookmarkView(storage),{records:[good],error:true})
  assert.throws(()=>readBookmarkRecords(storage))
  assert.deepEqual(readBookmarkView({getItem:()=>null}),{records:[],error:false})
})
