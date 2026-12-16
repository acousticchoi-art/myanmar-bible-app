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
