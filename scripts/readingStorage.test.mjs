import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readingProgressKey, readingGoalKey, readingOrderKey, recordReadingRange, editReadingRecord } from '../src/data/readingProgress.js'
import { mcheyneProgressKey } from '../src/data/mcheyne.js'
import { readReadingSnapshot, setStoredChapterCompletion, setStoredMcheyneCompletion, updateStoredAnnualReading, isReadingStorageKey, withReadingStorageLock, readingStorageLock } from '../src/data/readingStorage.js'
function memory(initial={}){
  const map=new Map(Object.entries(initial))
  return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)}
}
test('each tab mutation uses latest records, and repeated completed/cancelled requests are idempotent',()=>{
  const storage=memory({[readingProgressKey]:JSON.stringify({2025:{'GEN:1':null}})})
  const first=new Date(2026,11,21,9,30),later=new Date(2026,11,21,12,0)
  const stale=readReadingSnapshot(storage)
  assert.deepEqual(stale.annual,{2025:{'GEN:1':null}})
  setStoredChapterCompletion(storage,'GEN:1',first,true)
  setStoredChapterCompletion(storage,'MAT:1',later,true)
  setStoredChapterCompletion(storage,'GEN:1',later,true)
  assert.equal(readReadingSnapshot(storage).annual[2026]['GEN:1'],'2026-12-21T09:30:00')
  setStoredChapterCompletion(storage,'GEN:1',later,false)
  setStoredChapterCompletion(storage,'GEN:1',later,false)
  setStoredChapterCompletion(storage,'RUT:1',later,true)
  assert.deepEqual(readReadingSnapshot(storage).annual,{2025:{'GEN:1':null},2026:{'MAT:1':'2026-12-21T12:00:00','RUT:1':'2026-12-21T12:00:00'}})
})
test('snapshot synchronizes current preferences without writing and protects corrupted data',()=>{
  const storage=memory({[readingGoalKey]:'7',[readingOrderKey]:'"parallel"',[readingProgressKey]:'{broken'})
  const before=[...storage.map]
  assert.throws(()=>readReadingSnapshot(storage))
  assert.throws(()=>setStoredChapterCompletion(storage,'GEN:1',new Date(2026,11,21),true))
  assert.deepEqual([...storage.map],before)
  storage.setItem(readingProgressKey,'{}')
  assert.deepEqual(readReadingSnapshot(storage),{annual:{},progress:{},goal:7,order:'parallel'})
  assert.equal(storage.getItem(readingProgressKey),'{}')
  assert.ok([null,readingProgressKey,mcheyneProgressKey,readingGoalKey,readingOrderKey].every(isReadingStorageKey))
  assert.equal(isReadingStorageKey('bible-font-size'),false)
})
test('legacy undated readings are preserved on first explicit write',()=>{
  const storage=memory({'kyanza-reading-progress-v1':'["GEN:1","MAT:2"]'})
  assert.equal(storage.getItem(readingProgressKey),null)
  assert.equal(readReadingSnapshot(storage).annual[2026]['GEN:1'],null)
  assert.equal(storage.getItem(readingProgressKey),null)
  setStoredChapterCompletion(storage,'GEN:2',new Date(2026,11,21),true)
  assert.deepEqual(Object.keys(readReadingSnapshot(storage).annual[2026]).sort(),['GEN:1','GEN:2','MAT:2'])
})
test('calendar edits reject a stale record instead of undoing another tab change',()=>{
  const storage=memory()
  const today='2026-12-21'
  updateStoredAnnualReading(storage,annual=>recordReadingRange(annual,{bookCode:'GEN',start:1,end:1,date:'2026-12-20',today}))
  updateStoredAnnualReading(storage,annual=>editReadingRecord(annual,{key:'GEN:1',previousStamp:'2026-12-20',date:'2026-12-19',today}))
  assert.throws(()=>updateStoredAnnualReading(storage,annual=>editReadingRecord(annual,{key:'GEN:1',previousStamp:'2026-12-20',remove:true,today})))
  assert.equal(readReadingSnapshot(storage).annual[2026]['GEN:1'],'2026-12-19')
})
test('Mcheyne completion is idempotent and preserves separate chapter records',()=>{
  const storage=memory(),date='2026-01-01',now=new Date(2026,0,1,9,0)
  setStoredChapterCompletion(storage,'RUT:1',now,true)
  setStoredMcheyneCompletion(storage,date,0,now,true)
  setStoredMcheyneCompletion(storage,date,0,new Date(2026,0,1,10,0),true)
  assert.equal(readReadingSnapshot(storage).progress[2026]['01-01:0'],'2026-01-01T09:00:00')
  assert.ok(readReadingSnapshot(storage).annual[2026]['GEN:1'])
  setStoredMcheyneCompletion(storage,date,0,now,false)
  setStoredMcheyneCompletion(storage,date,0,now,false)
  assert.equal(readReadingSnapshot(storage).progress[2026],undefined)
  assert.ok(readReadingSnapshot(storage).annual[2026]['GEN:1'])
  assert.ok(readReadingSnapshot(storage).annual[2026]['RUT:1'])
})
test('storage lock keeps writes in one named transaction queue and supports fallback',async()=>{
  const storage=memory(),now=new Date(2026,11,21)
  let tail=Promise.resolve()
  const locks={request(name,work){
    assert.equal(name,readingStorageLock)
    const task=tail.then(work);tail=task.catch(()=>{});return task
  }}
  await Promise.all([withReadingStorageLock(()=>setStoredChapterCompletion(storage,'GEN:1',now,true),locks),withReadingStorageLock(()=>setStoredChapterCompletion(storage,'GEN:2',now,true),locks)])
  await assert.rejects(withReadingStorageLock(()=>{throw Error('storage failure')},locks),/storage failure/)
  await withReadingStorageLock(()=>setStoredChapterCompletion(storage,'MAT:1',now,true),locks)
  await withReadingStorageLock(()=>setStoredChapterCompletion(storage,'RUT:1',now,true),null)
  assert.equal(Object.keys(readReadingSnapshot(storage).annual[2026]).length,4)
})

test('write failures leave the old record intact and corrupted Mcheyne history cannot be overwritten',()=>{
  const storage=memory({[readingProgressKey]:'{"2026":{"GEN:1":null}}'})
  storage.setItem=()=>{throw Error('quota')}
  assert.throws(()=>setStoredChapterCompletion(storage,'GEN:2',new Date(2026,11,21),true),/quota/)
  assert.equal(storage.getItem(readingProgressKey),'{"2026":{"GEN:1":null}}')
  const broken=memory({[mcheyneProgressKey]:''})
  assert.throws(()=>readReadingSnapshot(broken))
  assert.throws(()=>setStoredMcheyneCompletion(broken,'2026-01-01',0,new Date(2026,0,1),true))
  assert.equal(broken.getItem(mcheyneProgressKey),'')
})
