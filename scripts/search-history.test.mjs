import test from 'node:test'
import assert from 'node:assert/strict'
import { searchHistoryLimit, searchHistoryKey, normalizeSearchHistory, normalizeSearchHistoryEntry, rememberSearch, forgetSearch, searchHistoryId, loadSearchHistory, saveSearchHistory } from '../src/data/searchHistory.js'

const entry=(query='faith',overrides={})=>({query,kind:'text',version:'niv',range:'all',...overrides})
function storage(){
  const data=new Map()
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key),data}
}
test('search history preserves actual version and book scope, trims and validates input',()=>{
  assert.deepEqual(normalizeSearchHistoryEntry(entry('  faith  ',{range:'book',code:'JHN'})),{query:'faith',kind:'text',version:'niv',range:'book',code:'JHN'})
  assert.equal(normalizeSearchHistoryEntry(entry('faith',{version:'auto'})),null)
  assert.equal(normalizeSearchHistoryEntry(entry('faith',{range:'book',code:'UNKNOWN'})),null)
  assert.equal(normalizeSearchHistoryEntry(entry('  \u200b  ')),null)
  assert.equal(normalizeSearchHistoryEntry(entry('a'.repeat(201))),null)
  assert.deepEqual(normalizeSearchHistoryEntry(entry('John 3:16',{kind:'reference',range:'book',code:'GEN'})),{query:'John 3:16',kind:'reference',version:'niv',range:'all',code:null})
})
test('same query, actual version and range move to front without duplicates',()=>{
  const different=entry('Faith',{version:'kjv'})
  let items=rememberSearch([entry('FAITH'),different,entry('hope')],entry('faith'))
  assert.equal(items.length,3)
  assert.equal(items[0].query,'faith')
  assert.equal(items[1].version,'kjv')
  items=rememberSearch(items,entry('faith',{range:'NT'}))
  assert.equal(items.length,4)
  assert.equal(items[0].range,'NT')
  assert.notEqual(searchHistoryId(entry('a part')),searchHistoryId(entry('apart')))
})
test('only the eight most recent entries survive and malformed storage is ignored',()=>{
  let items=[]
  for(let i=0;i<14;i++)items=rememberSearch(items,entry('search '+i))
  assert.equal(items.length,searchHistoryLimit)
  assert.equal(items[0].query,'search 13')
  assert.equal(items.at(-1).query,'search 6')
  assert.deepEqual(normalizeSearchHistory([null,42,{},entry('faith')]),[normalizeSearchHistoryEntry(entry('faith'))])
  assert.deepEqual(normalizeSearchHistory({}),[])
})
test('device history round trips, individual removal and clear leave other storage untouched',()=>{
  const db=storage()
  db.setItem('bible-bookmarks','keep')
  const items=rememberSearch([entry('hope')],entry('faith'))
  assert.equal(saveSearchHistory(items,db),true)
  assert.deepEqual(loadSearchHistory(db),items)
  const rest=forgetSearch(items,searchHistoryId(items[0]))
  assert.equal(saveSearchHistory(rest,db),true)
  assert.equal(loadSearchHistory(db)[0].query,'hope')
  assert.equal(saveSearchHistory([],db),true)
  assert.equal(db.getItem(searchHistoryKey),null)
  assert.equal(db.getItem('bible-bookmarks'),'keep')
})
test('storage failures do not throw or alter the caller history',()=>{
  const db={getItem:()=>{throw Error('blocked')},setItem:()=>{throw Error('full')},removeItem:()=>{throw Error('blocked')}}
  const items=rememberSearch([],entry())
  assert.deepEqual(loadSearchHistory(db),[])
  assert.equal(saveSearchHistory(items,db),false)
  assert.equal(saveSearchHistory([],db),false)
  assert.equal(items.length,1)
})
