import test from 'node:test'
import assert from 'node:assert/strict'
import {courseProgress,datePlus,validCourse,validFolders,mergeExtras,folderKey,courseKey} from '../src/data/readerTools.js'
for(const days of [90,180,365])test('exact coverage for '+days+' days including leap day',()=>{
  const c={start:'2028-02-01',days}
  const all=[]
  for(let i=0;i<days;i++){
    const p=courseProgress(c,{},datePlus(c.start,i))
    assert.equal(p.arrears.length,all.length)
    all.push(...p.todayList.map(x=>x.key))
  }
  assert.equal(new Set(all).size,1189)
  assert.equal(all.length,1189)
  assert.equal(all.at(-1),'REV:22')
})
test('new year, repeated chapters, out of range dates and estimation',()=>{
  const p=courseProgress({start:'2026-12-31',days:90},{2026:{'GEN:1':'2026-12-31T21:55:00','GEN:3':'2026-12-30'},2027:{'GEN:1':'2027-01-01','GEN:2':'2027-01-01','GEN:4':'2027-01-02'}},'2027-01-01')
  assert.equal(p.count,2)
  assert.equal(p.arrears.length,12)
  assert.equal(p.next.key,'GEN:3')
  assert.equal(p.estimate,datePlus('2027-01-01',1187))
  assert.equal(validCourse({start:'2026-02-29',days:90}),false)
})
test('merging a backup keeps the local plan and avoids duplicate sermon folders',()=>{
  const folders=[{title:'A',items:[{code:'GEN',chapter:1,verses:[1,2]}]}]
  const course={start:'2026-12-21',days:180}
  const storage={getItem:key=>JSON.stringify(key===folderKey?folders:key===courseKey?course:null)}
  assert.ok(validFolders(folders))
  assert.equal(validFolders([{title:'A',items:[{code:'GEN',chapter:51,verses:[1]}]}]),false)
  assert.deepEqual(mergeExtras(storage,{folders,course:null}),{folders,course})
})
