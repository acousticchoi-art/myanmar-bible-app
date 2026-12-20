import { test } from 'node:test'
import assert from 'node:assert/strict'
import { books } from '../src/data/burmeseBible.js'
import { mcheyneSchedule } from '../src/data/mcheyneSchedule.js'
import { mcheyneDay, mcheynePortionTotal, toggleMcheynePortion, normalizeMcheyneProgress, mergeMcheyneProgress, saveMcheyneRecords, mcheyneProgressKey } from '../src/data/mcheyne.js'
test('365-day historical calendar has four portions each day and exact boundary days',()=>{
  assert.equal(Object.keys(mcheyneSchedule).length,365)
  assert.equal(Object.values(mcheyneSchedule).flat().length,mcheynePortionTotal)
  assert.deepEqual(mcheyneSchedule['01-01'],['GEN 1','MAT 1','EZR 1','ACT 1'])
  assert.deepEqual(mcheyneSchedule['12-31'],['2CH 36','REV 22','MAL 4','JHN 21'])
  assert.equal(mcheyneDay('2028-02-29').length,0)
  for(let m=0;m<12;m++)for(let d=1;d<=new Date(2026,m+1,0).getDate();d++){
    const date='2026-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0')
    assert.equal(mcheyneDay(date).length,4,date)
  }
})
test('first and second reading of a chapter are independent; undo preserves general chapter history',()=>{
  const now=new Date(2026,11,31,12)
  let state=toggleMcheynePortion({}, {},'2026-01-01',1,now)
  const second=Object.entries(mcheyneSchedule).find(([day,refs])=>day!=='01-01'&&refs.includes('MAT 1'))
  assert.ok(second)
  state=toggleMcheynePortion(state.progress,state.annual,'2026-'+second[0],second[1].indexOf('MAT 1'),now)
  assert.equal(Object.keys(state.progress[2026]).length,2)
  assert.equal(Object.keys(state.annual[2026]).length,1)
  assert.equal(state.annual[2026]['MAT:1'],'2026-01-01')
  state=toggleMcheynePortion(state.progress,state.annual,'2026-01-01',1,now)
  assert.equal(Object.keys(state.progress[2026]).length,1)
  assert.equal(state.annual[2026]['MAT:1'],'2026-01-01')
})
test('partial portions only mark a chapter when all verses are covered',()=>{
  const now=new Date(2026,11,31,12)
  let state=toggleMcheynePortion({}, {},'2026-02-28',0,now)
  assert.ok(state.annual[2026]['EXO:11'])
  assert.equal(state.annual[2026]['EXO:12'],undefined)
  state=toggleMcheynePortion(state.progress,state.annual,'2026-03-01',0,now)
  assert.equal(state.annual[2026]['EXO:12'],'2026-03-01')
  for(let day=22;day<=28;day++){
    state=toggleMcheynePortion(state.progress,state.annual,'2026-06-'+day,1,now)
    assert.equal(Boolean(state.annual[2026]['PSA:119']),day===28)
  }
})
test('all 1460 completed portions cover all 1189 chapters and repeated readings',()=>{
  const now=new Date(2026,11,31,12)
  let state={progress:{},annual:{}}
  for(const [day,refs] of Object.entries(mcheyneSchedule))for(let slot=0;slot<refs.length;slot++)state=toggleMcheynePortion(state.progress,state.annual,'2026-'+day,slot,now)
  assert.equal(Object.keys(state.progress[2026]).length,1460)
  assert.equal(Object.keys(state.annual[2026]).length,1189)
  for(const b of books)for(let c=1;c<=b.chapters;c++)assert.ok(state.annual[2026][b.code+':'+c],b.code+':'+c)
  assert.deepEqual(normalizeMcheyneProgress(state.progress,true),state.progress)
})
test('invalid or future plan dates cannot be marked; plan merge preserves distinct occurrences',()=>{
  assert.throws(()=>toggleMcheynePortion({}, {},'2026-12-21',0,new Date(2026,11,20)))
  assert.throws(()=>toggleMcheynePortion({}, {},'2028-02-29',0,new Date(2028,1,29)))
  assert.throws(()=>normalizeMcheyneProgress({2026:{'01-01:0':'2026-01-02'}},true))
  const a={2026:{'01-01:0':'2026-01-01'}},b={2026:{'01-01:1':'2026-01-01'},2025:{'12-31:0':'2025-12-31'}}
  assert.deepEqual(mergeMcheyneProgress(a,b),{2026:{...a[2026],...b[2026]},2025:b[2025]})
})
test('if annual tracker persistence fails the plan write is rolled back',()=>{
  const data=new Map([[mcheyneProgressKey,'old']])
  const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(k==='kyanza-reading-progress-v2')throw Error('quota');data.set(k,v)},removeItem:k=>data.delete(k)}
  assert.throws(()=>saveMcheyneRecords(storage,{annual:{},progress:{2026:{'01-01:0':'2026-01-01'}}}),/quota/)
  assert.equal(data.get(mcheyneProgressKey),'old')
})
