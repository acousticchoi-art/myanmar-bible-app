import { test } from 'node:test'
import assert from 'node:assert/strict'
import { books } from '../src/data/bookMetadata.js'
import { isCompleteBookData, storedBibleKey, verifiedBibleKey, collectVerifiedBookCodes, collectVerifiedBookVersions } from '../src/data/bookIntegrity.js'
import { downloadBible, retryableDownloadError, selectOfflineBooks, offlineDownloadStatus, navigatorSavedBookList, chooseSavedNavigatorBook } from '../src/data/downloadBible.js'
import { readSource } from '../src/data/bibleSource.js'

const book=code=>books.find(b=>b.code===code)
function complete(b){return {bookCode:b.code,bookName:b.en,chapters:Object.fromEntries(Array.from({length:b.chapters},(_,i)=>[i+1,[{number:1,text:'sample'},{number:'3-4',text:'combined verse'}]]))}}
test('integrity validates every chapter and verse shape without demanding identical verse numbers',()=>{
  const ruth=book('RUT'),data=complete(ruth)
  assert.equal(books.length,66)
  assert.equal(books.reduce((n,b)=>n+b.chapters,0),1189)
  assert.ok(isCompleteBookData(ruth,data))
  assert.equal(isCompleteBookData(ruth,{...data,bookCode:'GEN'}),false)
  assert.equal(isCompleteBookData(ruth,{...data,chapters:{1:data.chapters[1],2:data.chapters[2],3:data.chapters[3],5:data.chapters[4]}}),false)
  assert.equal(isCompleteBookData(ruth,{...data,chapters:{...data.chapters,4:[]}}),false)
  assert.equal(isCompleteBookData(ruth,{...data,chapters:{...data.chapters,4:[{number:1,text:null}]}}),false)
  assert.equal(isCompleteBookData(ruth,{...data,chapters:{...data.chapters,4:[{number:1,text:''}]}}),false)
})
test('legacy downloads are checked once and only complete books receive markers',async()=>{
  const version='niv',ruth=book('RUT'),jude=book('JUD'),jonah=book('JON')
  const data=new Map([[storedBibleKey(version,ruth.code),{data:complete(ruth)}],[storedBibleKey(version,jude.code),{data:{bookCode:'JUD',chapters:{1:[]}}}],[storedBibleKey(version,jonah.code),{data:complete(jonah)}],[verifiedBibleKey(version,jonah.code),{}]])
  const checked=[]
  const options={version,books:[ruth,jude,jonah],keys:new Set(data.keys()),read:async id=>{checked.push(id);return data.get(id)},mark:async id=>data.set(id,{}),unmark:async id=>data.delete(id)}
  const saved=await collectVerifiedBookCodes(options)
  assert.deepEqual([...saved],['RUT','JON'])
  assert.deepEqual(checked,['niv:RUT','niv:JUD'])
  assert.ok(data.has(verifiedBibleKey(version,'RUT')))
  assert.equal(data.has(verifiedBibleKey(version,'JUD')),false)
  assert.ok(data.has(storedBibleKey(version,'JUD')),'incomplete original text is not deleted')
  checked.length=0
  await collectVerifiedBookCodes({...options,keys:new Set(data.keys())})
  assert.deepEqual(checked,['niv:JUD'])
})
test('forced verification corrects stale markers and metadata failures do not invalidate complete text',async()=>{
  const version='my',ruth=book('RUT'),jude=book('JUD'),data=new Map([[storedBibleKey(version,ruth.code),{data:complete(ruth)}],[storedBibleKey(version,jude.code),{data:{bookCode:'JUD',chapters:{}}}],[verifiedBibleKey(version,jude.code),{}]])
  const result=await collectVerifiedBookCodes({version,books:[ruth,jude],keys:new Set(data.keys()),forceVerify:true,read:async id=>data.get(id),mark:async()=>{throw Error('quota')},unmark:async id=>data.delete(id)})
  assert.deepEqual([...result],['RUT'])
  assert.equal(data.has(verifiedBibleKey(version,'JUD')),false)
  assert.ok(data.has(storedBibleKey(version,'JUD')))
})
test('interrupted verification can be cancelled without counting the remaining books',async()=>{
  const controller=new AbortController(),version='my',ruth=book('RUT')
  await assert.rejects(collectVerifiedBookCodes({version,books:[ruth],keys:new Set([storedBibleKey(version,ruth.code)]),signal:controller.signal,read:async()=>{controller.abort();return {data:complete(ruth)}},mark:async()=>assert.fail('must not mark after cancellation'),unmark:async()=>{}}),{name:'AbortError'})
})
test('download resumes verified books and retries transient failures without duplicate counts',async()=>{
  const list=[book('RUT'),book('JON'),book('JUD')],calls=[],waits=[],progress=[]
  const controller=new AbortController()
  let failures=0
  await downloadBible({version:'my',books:list,signal:controller.signal,onProgress:n=>progress.push(n),getSavedCodes:async()=>new Set(['RUT']),wait:async ms=>waits.push(ms),load:async(b,opts)=>{
    calls.push(b.code);assert.equal(opts.requireOfflineSave,true)
    if(b.code==='JON'&&failures++===0)throw new TypeError('network')
    return complete(b)
  }})
  assert.deepEqual(calls,['JON','JON','JUD'])
  assert.deepEqual(waits,[750]);assert.deepEqual(progress,[1,2,3])
})
test('incomplete data and storage failures are not retried or counted as saved',async()=>{
  const ruth=book('RUT'),progress=[]
  let count=0
  await assert.rejects(downloadBible({version:'my',books:[ruth],signal:new AbortController().signal,onProgress:n=>progress.push(n),getSavedCodes:async()=>new Set(),wait:async()=>assert.fail('must not retry invalid text'),load:async()=>{count++;return {...complete(ruth),chapters:{1:[{number:1,text:'partial'}]}}}}),/Incomplete book/)
  assert.deepEqual(progress,[0]);assert.equal(count,1)
  await assert.rejects(downloadBible({version:'my',books:[ruth],signal:new AbortController().signal,onProgress:()=>{},getSavedCodes:async()=>new Set(),wait:async()=>assert.fail('must not retry quota'),load:async()=>{throw new DOMException('storage full','QuotaExceededError')}}),{name:'QuotaExceededError'})
  assert.equal(retryableDownloadError({status:404}),false)
  assert.equal(retryableDownloadError({status:429}),true)
})
test('pause during backoff stops download without recording completion',async()=>{
  const controller=new AbortController(),progress=[]
  let calls=0
  await downloadBible({version:'my',books:[book('RUT')],signal:controller.signal,onProgress:n=>progress.push(n),getSavedCodes:async()=>new Set(),wait:async()=>controller.abort(),load:async()=>{calls++;throw new TypeError('offline')}})
  assert.equal(calls,1);assert.deepEqual(progress,[0])
})
test('source abort propagates during body download and HTTP status is retained',async t=>{
  const controller=new AbortController()
  t.mock.method(globalThis,'fetch',async(url,{signal})=>({ok:true,json:()=>new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason),{once:true});controller.abort()})}))
  await assert.rejects(readSource('/sample.json','json',controller.signal),{name:'AbortError'})
  t.mock.restoreAll()
  t.mock.method(globalThis,'fetch',async()=>({ok:false,status:404}))
  await assert.rejects(readSource('/missing.json','json'),error=>error.status===404&&!retryableDownloadError(error))
})

test('offline targets select exactly the 66, 39, 27 or one requested book',()=>{
  assert.equal(selectOfflineBooks(books,'all').length,66)
  const ot=selectOfflineBooks(books,'OT'),nt=selectOfflineBooks(books,'NT')
  assert.equal(ot.length,39);assert.equal(nt.length,27)
  assert.equal(ot[0].code,'GEN');assert.equal(nt[0].code,'MAT')
  assert.deepEqual([...ot,...nt],books)
  assert.deepEqual(selectOfflineBooks(books,'book','JUD'),[book('JUD')])
  assert.deepEqual(selectOfflineBooks(books,'book','INVALID'),[])
  assert.deepEqual(selectOfflineBooks(books,'unknown'),[])
  assert.deepEqual(offlineDownloadStatus(books,new Set(['GEN','JUD']),'book','JUD'),{target:[book('JUD')],total:1,completed:1})
  assert.equal(offlineDownloadStatus(books,new Set(['GEN','JUD']),'NT').completed,1)
})
test('partial download progress preserves previously verified books outside the selected range',async()=>{
  const progress=[],calls=[]
  await downloadBible({version:'my',books:[book('JUD'),book('3JN')],onProgress:(n,saved)=>progress.push([n,saved]),getSavedCodes:async()=>new Set(['GEN','JUD']),load:async b=>{calls.push(b.code);return complete(b)}})
  assert.deepEqual(calls,['3JN'])
  assert.deepEqual(progress,[[1,new Set(['GEN','JUD'])],[2,new Set(['GEN','JUD','3JN'])]])
})

test('reader recovery checks only the requested book and lists verified alternative translations',async()=>{
  const ruth=book('RUT'), data=new Map([
    [storedBibleKey('my','RUT'),{data:complete(ruth)}],
    [verifiedBibleKey('my','RUT'),{}],
    [storedBibleKey('ko','RUT'),{data:complete(ruth)}],
    [storedBibleKey('msb','RUT'),{data:{bookCode:'RUT',chapters:{}}}],
    [storedBibleKey('niv','GEN'),{data:complete(book('GEN'))}],
    [verifiedBibleKey('niv','RUT'),{}]
  ])
  const reads=[]
  const found=await collectVerifiedBookVersions({versions:['my','msb','ko','niv','my'],book:ruth,keys:new Set(data.keys()),read:async id=>{reads.push(id);return data.get(id)},mark:async id=>data.set(id,{}),unmark:async id=>data.delete(id)})
  assert.deepEqual(found,['my','ko'])
  assert.deepEqual(reads,['msb:RUT','ko:RUT'])
  assert.ok(data.has(verifiedBibleKey('ko','RUT')))
  assert.equal(data.has(verifiedBibleKey('msb','RUT')),false)
})
test('reader recovery ignores aborted book selection checks',async()=>{
  const controller=new AbortController(),ruth=book('RUT')
  await assert.rejects(collectVerifiedBookVersions({versions:['my','ko'],book:ruth,keys:new Set([storedBibleKey('my','RUT')]),signal:controller.signal,read:async()=>{controller.abort();return {data:complete(ruth)}},mark:async()=>assert.fail('must not mark cancelled data'),unmark:async()=>{}}),{name:'AbortError'})
})

test('navigator saved-only filter preserves canonical ordering and testament boundaries',()=>{
  const saved=new Set(['ROM','PSA','GEN','MAT'])
  assert.equal(navigatorSavedBookList(books,'OT',saved,false).length,39)
  assert.equal(navigatorSavedBookList(books,'NT',saved,false).length,27)
  assert.deepEqual(navigatorSavedBookList(books,'OT',saved,true).map(b=>b.code),['GEN','PSA'])
  assert.deepEqual(navigatorSavedBookList(books,'NT',saved,true).map(b=>b.code),['MAT','ROM'])
  assert.deepEqual(navigatorSavedBookList(books,'NT',new Set(['GEN']),true),[])
  assert.deepEqual(navigatorSavedBookList(books,'OT',null,true),[])
})
test('saved-only passage selection retains an available selected book or chooses the nearest testament',()=>{
  const saved=new Set(['GEN','PSA','ROM'])
  assert.equal(chooseSavedNavigatorBook(books,saved,'PSA').code,'PSA')
  assert.equal(chooseSavedNavigatorBook(books,saved,'MAT').code,'ROM')
  assert.equal(chooseSavedNavigatorBook(books,saved,'RUT').code,'GEN')
  assert.equal(chooseSavedNavigatorBook(books,new Set(['ROM']),'GEN').code,'ROM')
  assert.equal(chooseSavedNavigatorBook(books,new Set(['PSA']),'MAT').code,'PSA')
  assert.equal(chooseSavedNavigatorBook(books,new Set(),'GEN'),null)
})
