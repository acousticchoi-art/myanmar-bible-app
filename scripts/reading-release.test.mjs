import test from 'node:test'
import assert from 'node:assert/strict'
import {reminderDue,remindAt,frequent,missingDays} from '../src/data/release.js'
import {datePlus,courseProgress} from '../src/data/readerTools.js'
import {mcheyneDay} from '../src/data/mcheyne.js'
import {makeBackup,parseBackup,writeRecords} from '../src/data/backup.js'
import {hasCompleteOfflineShell} from '../src/data/offlineShell.js'
const day=86400000
test('postpone and export reminders',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}
 assert.equal(reminderDue(store,day),false)
 assert.equal(reminderDue(store,8*day),true)
 remindAt(store,30,8*day)
 assert.equal(reminderDue(store,37*day),false)
 assert.equal(reminderDue(store,38*day),true)
})
test('frequent books keep the latest chapter',()=>{
 assert.deepEqual(frequent([{book:'GEN',chapter:4},{book:'EXO',chapter:1},{book:'GEN',chapter:2}]),[{book:'GEN',chapter:4,count:2}])
})
test('Mcheyne missed portions distinguish today and reset in January',()=>{
 const rows=missingDays('2026-01-02',{'01-01:0':1},mcheyneDay,datePlus)
 assert.deepEqual(rows,[['2026-01-01',3,1],['2026-01-02',4,0]])
 assert.equal(missingDays('2028-02-29',{},mcheyneDay,datePlus).length,59)
})
test('timed plan excludes today from arrears',()=>{
 const plan=courseProgress({start:'2026-01-01',days:365},{2026:{'GEN:1':'2026-01-01'}},'2026-01-02')
 assert.equal(plan.arrears.length,3)
 assert.equal(plan.todayList.length,3)
})
test('personal data round trip and quota rollback',()=>{
 const data=makeBackup([{id:'a',book:'GEN',chapter:1,verses:['1'],text:'test'}],[],['GEN:1:1'],{2026:{'GEN:1':'2026-01-01'}},4,'canonical')
 assert.deepEqual(parseBackup(JSON.stringify(data)),data)
 const m=new Map([['bible-verse-notes-v2','old']])
 const store={getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(k==='bible-highlights')throw Error('quota');m.set(k,v)},removeItem:k=>m.delete(k)}
 assert.throws(()=>writeRecords(store,data),/quota/)
 assert.deepEqual([...m],[['bible-verse-notes-v2','old']])
})
test('offline shell requires every deferred asset',async()=>{
 const files=new Map([['/',new Response('<script src="/assets/main-123.js"></script>')],['/assets/main-123.js',true]])
 const storage={keys:async()=>['kyanza-shell-test'],open:async()=>({match:async p=>p==='/offline-assets.json'?Response.json(['/assets/main-123.js','/assets/notes-234.js']):files.get(p)})}
 assert.equal(await hasCompleteOfflineShell(storage),false)
 files.set('/assets/notes-234.js',true)
 assert.equal(await hasCompleteOfflineShell(storage),true)
})
