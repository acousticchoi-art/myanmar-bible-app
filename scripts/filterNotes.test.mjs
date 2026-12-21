import test from 'node:test'
import assert from 'node:assert/strict'
import {filterNotes} from '../src/data/filterNotes.js'
const a={book:'JHN',chapter:3,verses:['1','15-17'],text:'하나님 사랑'}
const b={book:'GEN',chapter:1,verses:['10'],text:'ဘုရား\u200b သခင်'}
const items=[a,b]
test('grouped references use exact verses and preserve one note',()=>{
 assert.deepEqual(filterNotes(items,'요 3:16','all',()=>['요']),[a])
 assert.deepEqual(filterNotes(items,'John ၃:၁၇','NT'),[a])
 assert.deepEqual(filterNotes(items,'창세기 1:1','all'),[])
 assert.deepEqual(filterNotes(items,'John 3:2','all'),[])
})
test('multilingual notes and testament filters preserve order',()=>{
 assert.deepEqual(filterNotes(items,'하나님사랑','NT'),[a])
 assert.deepEqual(filterNotes(items,'ဘုရားသခင်','OT'),[b])
 assert.deepEqual(filterNotes(items,'John','OT'),[])
 assert.deepEqual(filterNotes(items,'','all'),[a,b])
})
