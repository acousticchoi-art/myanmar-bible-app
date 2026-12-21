import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeReaderVersions, chooseReaderVersion, toggleReaderComparison } from '../src/data/readerVersions.js'

test('a legacy duplicate comparison is disabled without changing the selected translation',()=>{
  assert.deepEqual(normalizeReaderVersions({primary:'my',secondary:'my',compare:true}),{primary:'my',secondary:'my',compare:false})
  assert.deepEqual(normalizeReaderVersions({primary:'bad',secondary:'bad',compare:true}),{primary:'my',secondary:'niv',compare:true})
})
test('choosing the existing second translation as primary swaps the two translations',()=>{
  const state={primary:'my',secondary:'msb',compare:true}
  assert.deepEqual(chooseReaderVersion(state,'primary','msb'),{primary:'msb',secondary:'my',compare:true})
  assert.deepEqual(chooseReaderVersion(state,'primary','ko'),{primary:'ko',secondary:'msb',compare:true})
  assert.deepEqual(chooseReaderVersion(state,'secondary','my'),state)
  assert.deepEqual(chooseReaderVersion(state,'secondary','niv'),{primary:'my',secondary:'niv',compare:true})
})
test('enabling comparison uses a distinct secondary without changing the primary',()=>{
  const state={primary:'niv',secondary:'niv',compare:false}
  assert.deepEqual(toggleReaderComparison(state),{primary:'niv',secondary:'my',compare:true})
  assert.deepEqual(toggleReaderComparison({primary:'my',secondary:'ko',compare:true}),{primary:'my',secondary:'ko',compare:false})
  assert.deepEqual(chooseReaderVersion({primary:'msb',secondary:'ko',compare:false},'secondary','niv'),{primary:'msb',secondary:'niv',compare:true})
  assert.deepEqual(chooseReaderVersion({primary:'msb',secondary:'ko',compare:false},'primary','ko'),{primary:'ko',secondary:'ko',compare:false})
})
