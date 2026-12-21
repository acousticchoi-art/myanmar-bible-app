import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeBackup, parseBackup, mergeBackup, writeRecords } from '../src/data/backup.js'

const note={id:'note:one',book:'PSA',chapter:119,verses:['99','100'],text:'မှတ်စု',createdAt:123}
const legacy={id:'legacy:PSA:119:101',book:'PSA',chapter:119,verses:['101'],text:'기존 메모'}
const mark={book:'PSA',chapter:119,verse:'100',key:'PSA:119:100',bookName:'시편',text:'sample'}
const empty={notes:[],bookmarks:[],highlights:[]}
test('personal backups round-trip grouped and legacy notes without duplicate records',()=>{
  const file=makeBackup([note,legacy],[mark],[mark.key])
  const parsed=parseBackup(JSON.stringify(file))
  const merged=mergeBackup(empty,parsed,[])
  assert.equal(merged.notes.length,2)
  assert.equal(merged.notes[0].text,note.text)
  assert.deepEqual(merged.notes[0].verses,['99','100'])
  assert.ok(!merged.notes[1].id.startsWith('legacy:'))
  assert.deepEqual(mergeBackup(merged,parsed,merged.notes),merged)
})
test('conflicting edits keep both notes, including when a legacy key exists',()=>{
  const incoming=makeBackup([{...note,text:'edited'},legacy],[mark],[mark.key])
  const result=mergeBackup({...empty,notes:[note]},incoming,[note,legacy])
  assert.deepEqual(result.notes.map(item=>item.text),[note.text,'edited'])
  assert.notEqual(result.notes[0].id,result.notes[1].id)
})
test('rejects invalid data instead of writing arbitrary storage keys',()=>{
  assert.throws(()=>parseBackup('{}'))
  assert.throws(()=>makeBackup([{...note,chapter:200}],[],[]))
  assert.throws(()=>makeBackup([],[],['bible-primary-version']))
  assert.throws(()=>makeBackup([],[{...mark,verse:'101'}],[]))
})
test('if storage fills up midway the previous records are restored',()=>{
  const records=new Map([['bible-verse-notes-v2','old notes']])
  const storage={
    getItem:key=>records.get(key)??null,
    setItem(key,value){
      if(key==='bible-highlights')throw Error('quota')
      records.set(key,value)
    },
    removeItem:key=>records.delete(key)
  }
  assert.throws(()=>writeRecords(storage,empty),/quota/)
  assert.deepEqual([...records],[['bible-verse-notes-v2','old notes']])
})

test('reading history and goals are backward compatible and merge without duplicates',()=>{
  const old=parseBackup(JSON.stringify({format:'kyanza-personal-v1',...empty}))
  const current={...empty,readingProgress:{2026:{'GEN:1':null}},readingGoal:6}
  assert.deepEqual(mergeBackup(current,old,[]),current)
  const file=makeBackup([],[],[],{2026:{'GEN:1':'2026-12-20T15:00:00'},2025:{'MAT:1':'2025-11-02T12:00:00'}},4)
  const parsed=parseBackup(JSON.stringify(file))
  const result=mergeBackup(current,parsed,[])
  assert.equal(result.readingGoal,4)
  assert.deepEqual(result.readingProgress,file.readingProgress)
  assert.deepEqual(mergeBackup(result,parsed,[]),result)
  assert.throws(()=>makeBackup([],[],[],{},101))
})
test('quota failure during goal restore rolls back reading history and other records',()=>{
  const prior=new Map([['kyanza-reading-progress-v2','{"2026":{"GEN:2":null}}'],['bible-bookmarks','[]']])
  const original=new Map(prior)
  const storage={getItem:k=>prior.get(k)??null,setItem(k,v){if(k==='kyanza-reading-goal-v1')throw Error('quota');prior.set(k,v)},removeItem:k=>prior.delete(k)}
  assert.throws(()=>writeRecords(storage,{...empty,readingProgress:{2026:{'GEN:1':null}},readingGoal:5}),/quota/)
  assert.deepEqual(prior,original)
})

test('date-only completion survives backup serialization and merge',()=>{
  const file=makeBackup([],[],[],{2026:{'GEN:1':'2026-12-19'}},4)
  const parsed=parseBackup(JSON.stringify(file))
  assert.equal(mergeBackup(empty,parsed,[]).readingProgress[2026]['GEN:1'],'2026-12-19')
})

test('plan mode and repeated-reading checklist survive backup and merge',()=>{
  const plan={2026:{'01-01:0':'2026-01-01','01-01:1':'2026-01-01'}}
  const file=makeBackup([],[],[],{},4,'mcheyne',plan)
  const parsed=parseBackup(JSON.stringify(file))
  assert.equal(parsed.readingOrder,'mcheyne')
  assert.deepEqual(parsed.mcheyneProgress,plan)
  const old=parseBackup(JSON.stringify(makeBackup([],[],[])))
  assert.equal(mergeBackup({...empty,readingOrder:'parallel'},old,[]).readingOrder,'parallel')
  assert.deepEqual(mergeBackup(empty,parsed,[]).mcheyneProgress,plan)
  assert.throws(()=>makeBackup([],[],[],{},4,'bogus',plan))
  assert.throws(()=>makeBackup([],[],[],{},4,'mcheyne',{2026:{'01-01:9':'2026-01-01'}}))
})

test('bookmark translation and save date round-trip through backups without changing old records',()=>{
  const fresh={...mark,version:'msb',createdAt:1797828341234}
  const parsed=parseBackup(JSON.stringify(makeBackup([],[fresh],[])))
  assert.deepEqual(parsed.bookmarks,[fresh])
  const legacy=parseBackup(JSON.stringify(makeBackup([],[mark],[])))
  assert.deepEqual(legacy.bookmarks,[mark])
  assert.deepEqual(mergeBackup({...empty,bookmarks:[mark]},parsed,[]).bookmarks,[fresh])
  assert.deepEqual(mergeBackup({...empty,bookmarks:[fresh]},legacy,[]).bookmarks,[fresh])
  const conflict={...fresh,text:'other version',version:'my'}
  assert.deepEqual(mergeBackup({...empty,bookmarks:[fresh]},makeBackup([],[conflict],[]),[]).bookmarks,[fresh])
})
