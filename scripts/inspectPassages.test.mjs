import assert from 'node:assert/strict'
import test from 'node:test'
import {inspectPassages} from '../src/data/inspectPassages.js'
const items=[{code:'GEN',chapter:1,verses:[1,2]},{code:'GEN',chapter:2,verses:[1]}]
const good={chapters:{1:[{number:'1-2',text:'one and two'}],2:[{number:1,text:'one'}]}}
test('one read per translation, combined verse and multiple references',async()=>{
  const calls=[]
  const result=await inspectPassages(items,async(v,c)=>{calls.push([v,c]);return good})
  assert.deepEqual(calls,[['ko','GEN'],['my','GEN']])
  assert.equal(result.ready,true)
  assert.equal(result.rows[0].my.length,1)
  assert.equal(result.rows[1].ko[0].text,'one')
})
test('an absent book does not count as an omitted verse',async()=>{
  const r=await inspectPassages(items,async v=>v==='my'?null:good)
  assert.deepEqual(r.missing,[{version:'my',code:'GEN'}])
  assert.equal(r.gaps.length,0)
  assert.equal(r.ready,false)
})
test('blank and missing verses stop rehearsal without a download loop',async()=>{
  const r=await inspectPassages(items,async v=>v==='my'?{chapters:{1:[{number:1,text:'  '}],2:good.chapters[2]}}:good)
  assert.deepEqual(r.gaps,[{version:'my',i:0,verses:[1,2]}])
  assert.equal(r.missing.length,0)
  assert.equal(r.ready,false)
})
test('cancel and storage errors do not mark a sermon ready',async()=>{
  await assert.rejects(inspectPassages(items,async()=>good,AbortSignal.abort()),{name:'AbortError'})
  await assert.rejects(inspectPassages(items,async()=>{throw Error('storage')}),/storage/)
  assert.equal((await inspectPassages([],async()=>good)).ready,false)
})
