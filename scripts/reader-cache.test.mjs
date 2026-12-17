import test from 'node:test'
import assert from 'node:assert/strict'
import { createReaderCache } from '../src/data/readerCache.js'
async function checkCache(createReaderCache,assert){
  let calls=0
  const load=async book=>{calls++;return {bookCode:book.code,chapters:{1:[{number:1,text:book.code}]}}}
  const c=createReaderCache({my:load,msb:load},2)
  const gen={code:'GEN'},exo={code:'EXO'}
  const nav=c.acquire(gen,'my')
  nav.release()
  const read=c.acquire(gen,'my')
  const result=await read.promise
  read.release()
  assert(c.peek(gen,'my')===result)
  assert(await c.acquire(gen,'my').promise===result)
  assert(calls===1)
  assert(!c.peek(gen,'msb'))
  await c.acquire(gen,'msb').promise
  await c.acquire(exo,'my').promise
  assert(!c.peek(gen,'my')&&calls===3)
  let tries=0
  const retry=createReaderCache({my:async b=>{if(!tries++)throw Error('offline');return load(b)}})
  await retry.acquire(gen,'my').promise.catch(()=>{})
  assert(!retry.peek(gen,'my'))
  assert((await retry.acquire(gen,'my').promise).bookCode==='GEN')
}
test('reader shares navigation loads and bounds memory by translation and book',()=>checkCache(createReaderCache,assert))
