import test from 'node:test'
import assert from 'node:assert/strict'
import {paint,readInk,inkKey,myClean,slow} from '../src/data/enhance.js'
import {books} from '../src/data/bookMetadata.js'
import {validFolders} from '../src/data/readerTools.js'
import {overview,topics,pairs} from '../src/data/study.js'
function storage(){
 const m=new Map([['bible-highlights','["GEN:1:1"]']])
 return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
}
test('highlights preserve older keys',()=>{
 const s=storage()
 paint(s,['GEN:1:2','GEN:1:3'],'blue')
 assert.deepEqual(paint(s,['GEN:1:2'],null).marked,['GEN:1:1','GEN:1:3'])
 assert.deepEqual(readInk(s),{'GEN:1:3':'blue'})
})
test('quota rollback',()=>{
 const s=storage(),put=s.setItem
 s.setItem=(k,v)=>{if(k===inkKey)throw Error('full');put(k,v)}
 assert.throws(()=>paint(s,['GEN:1:2'],'pink'))
 assert.equal(s.getItem('bible-highlights'),'["GEN:1:1"]')
})
test('Burmese punctuation and numbers',()=>assert.equal(myClean('အလင်း၊\u200b ၁၂။'),'အလင်း12'))
test('network preference',()=>{assert.ok(slow({effectiveType:'3g'}));assert.ok(slow({saveData:true}));assert.ok(!slow(null))})
test('sermon notes',()=>{
 const valid=note=>validFolders([{title:'a',items:[{code:'GEN',chapter:1,verses:[1],note}]}])
 assert.ok(valid(undefined)&&valid('abc')&&!valid({}))
})
test('66 overviews and chapter links',()=>{
 assert.equal(overview.length,66)
 assert.ok(overview.every(([k,m])=>k&&m))
 assert.equal(pairs.length,34);assert.equal(topics.length,12)
 for(const s of [...pairs.flatMap(x=>x.slice(0,2)),...topics.flatMap(x=>x[2].split(' '))]){
   const b=books.find(x=>x.code===s.slice(0,3)),[c,v]=s.slice(3).split(':').map(Number)
   assert.ok(b&&c>0&&c<=b.chapters&&v>0,s)
 }
})
