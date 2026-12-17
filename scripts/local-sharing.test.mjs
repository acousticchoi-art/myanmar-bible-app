import test from 'node:test'
import assert from 'node:assert/strict'
import {loadLocalBook} from '../src/data/localBook.js'
const book={code:'PHM',chapters:1}
const response=text=>({ok:true,json:async()=>({bookCode:'PHM',chapters:{1:[{number:1,text}]}})})
const tick=()=>new Promise(resolve=>setTimeout(resolve,0))
test('overlapping local book requests share one download without cancelling another caller',async t=>{
  let deliver,networkSignal
  const fetch=t.mock.method(globalThis,'fetch',async(url,{signal})=>{
    networkSignal=signal
    return new Promise(resolve=>{deliver=resolve})
  })
  const controller=new AbortController()
  const first=loadLocalBook('my',book,{signal:controller.signal})
  const second=loadLocalBook('my',book)
  const cancelled=assert.rejects(first,/abort/i)
  await tick()
  assert.equal(fetch.mock.callCount(),1)
  controller.abort()
  await cancelled
  assert.equal(networkSignal.aborted,false)
  deliver(response('Judson'))
  assert.equal((await second).chapters[1][0].text,'Judson')
})
test('local books never share data between translations and retry after errors',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async url=>response(url))
  const result=await Promise.all(['my','ko','kjv'].map(v=>loadLocalBook(v,book)))
  assert.deepEqual(result.map(d=>d.chapters[1][0].text),['/bible/my/PHM.json','/bible/ko/books/PHM.json','/bible/kjv/PHM.json'])
  fetch.mock.mockImplementation(async()=>({ok:false}))
  await assert.rejects(loadLocalBook('my',book),/unavailable/)
  fetch.mock.mockImplementation(async()=>response('retried'))
  assert.equal((await loadLocalBook('my',book)).chapters[1][0].text,'retried')
  assert.equal(fetch.mock.callCount(),5)
})
