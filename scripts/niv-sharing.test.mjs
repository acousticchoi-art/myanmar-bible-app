import test from 'node:test'
import assert from 'node:assert/strict'
import { books,loadNIVBook } from '../src/data/burmeseBible.js'
const book=books.find(b=>b.code==='JHN')
const response=()=>({ok:true,json:async()=>({book:'John',chapters:[{chapter:1,verses:[{verse:1,text:'In the beginning'}]}]})})
const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
test('simultaneous NIV consumers share one request and cancellation is independent',async t=>{
  let deliver,networkSignal
  const fetch=t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    networkSignal=signal
    return new Promise(resolve=>{deliver=resolve})
  })
  const controller=new AbortController()
  const first=loadNIVBook(book,{signal:controller.signal})
  const second=loadNIVBook(book)
  const cancelled=assert.rejects(first,/abort/i)
  await tick()
  assert.equal(fetch.mock.callCount(),1)
  controller.abort()
  await cancelled
  assert.equal(networkSignal.aborted,false)
  deliver(response())
  assert.equal((await second).chapters[1][0].text,'In the beginning')
})
test('failed NIV requests are removed and the next attempt can retry',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>({ok:false}))
  await assert.rejects(loadNIVBook(book),/unavailable/)
  fetch.mock.mockImplementation(async()=>response())
  assert.equal((await loadNIVBook(book)).bookCode,'JHN')
  assert.equal(fetch.mock.callCount(),2)
})
test('cancelling the last NIV consumer aborts the source request and allows a fresh load',async t=>{
  let networkSignal
  const fetch=t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    networkSignal=signal
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
  })
  const controller=new AbortController()
  const request=loadNIVBook(book,{signal:controller.signal})
  const cancelled=assert.rejects(request,/abort/i)
  await tick()
  controller.abort()
  await cancelled
  assert.equal(networkSignal.aborted,true)
  fetch.mock.mockImplementation(async()=>response())
  assert.equal((await loadNIVBook(book)).bookCode,'JHN')
  assert.equal(fetch.mock.callCount(),2)
})
