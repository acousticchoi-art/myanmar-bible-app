import { test } from 'node:test'
import assert from 'node:assert/strict'
import { books } from '../src/data/burmeseBible.js'
import { bibleChapterTotal, toggleAnnualReading, normalizeAnnualReading, mergeAnnualReading, loadReadingProgress, loadReadingGoal, readingDateKey, monthReadingStats, remainingDailyChapters, readingGoalKey, planUnreadChapters, readingActivity, recordReadingRange, formatReadingDate, loadReadingOrder, normalizeReadingOrder, readingBookCounts, filterReadingBooks, currentReadingGoal, annualReadingStats, readingBookSummary, editReadingRecord, formatReadingSummary } from '../src/data/readingProgress.js'
test('a new year never clears prior completion dates',()=>{
  assert.equal(bibleChapterTotal,1189)
  let a=toggleAnnualReading({},'GEN:1',new Date(2026,11,31,23,59,59))
  a=toggleAnnualReading(a,'GEN:1',new Date(2027,0,1,0,0,0))
  assert.deepEqual(a,{'2026':{'GEN:1':'2026-12-31T23:59:59'},'2027':{'GEN:1':'2027-01-01T00:00:00'}})
  a=toggleAnnualReading(a,'GEN:1',new Date(2027,0,1))
  assert.deepEqual(a['2027'],{})
  assert.equal(a['2026']['GEN:1'],'2026-12-31T23:59:59')
})
test('legacy dates are unknown, and goal defaults to 4',()=>{
  const storage={getItem:k=>k==='kyanza-reading-progress-v1'?'["GEN:1","GEN:1","GEN:51"]':null}
  assert.deepEqual(loadReadingProgress(storage),{'2026':{'GEN:1':null}})
  assert.equal(loadReadingGoal(storage),4)
  assert.equal(loadReadingGoal({getItem:k=>k===readingGoalKey?'7':null}),7)
  assert.equal(loadReadingGoal({getItem:()=>'-2'}),4)
})
test('monthly counts exclude undated or other-month records and handle leap years',()=>{
  const records={'GEN:1':'2028-02-01T08:00:00','GEN:2':'2028-02-01T08:01:00','GEN:3':'2028-02-29T12:00:00','GEN:4':'2028-03-01T12:00:00','GEN:5':null}
  const stats=monthReadingStats(records,2028,2)
  assert.equal(stats.numDays,29);assert.equal(stats.days,2);assert.equal(stats.chapters,3);assert.equal(stats.unknown,1)
  assert.equal(stats.dates.get('2028-02-01').length,2)
  assert.equal(readingDateKey(new Date(2028,1,29)),'2028-02-29')
  assert.equal(remainingDailyChapters(0,new Date(2026,0,1)),4)
  assert.equal(remainingDailyChapters(1186,new Date(2026,11,31)),3)
  assert.equal(remainingDailyChapters(1189,new Date(2026,11,31)),0)
})
test('strict import rejects impossible day, year mismatch and unknown chapter',()=>{
  for(const records of [{'GEN:1':'2026-02-30T12:00:00'},{'GEN:1':'2027-01-01T12:00:00'},{'GEN:51':null},{'GEN:1':'2026-01-01T24:00:00'}])
    assert.throws(()=>normalizeAnnualReading({'2026':records},true))
})
test('merge retains both years and prefers the earliest known duplicate date',()=>{
  const local={'2026':{'GEN:1':null,'GEN:2':'2026-01-04T12:00:00','GEN:3':'2026-01-02T12:00:00'}}
  const incoming={'2026':{'GEN:1':'2026-01-03T01:00:00','GEN:2':'2026-01-02T12:00:00','GEN:3':null},'2027':{'GEN:1':null}}
  const merged=mergeAnnualReading(local,incoming)
  assert.deepEqual(merged,{'2026':{'GEN:1':'2026-01-03T01:00:00','GEN:2':'2026-01-02T12:00:00','GEN:3':'2026-01-02T12:00:00'},'2027':{'GEN:1':null}})
  assert.deepEqual(mergeAnnualReading(merged,incoming),merged)
})

test('today plan skips completed or undated chapters, groups only consecutive chapters',()=>{
  const rec={'GEN:1':null,'GEN:3':'2026-01-01T09:00:00','GEN:5':null}
  assert.deepEqual(planUnreadChapters(rec,4).map(r=>[r.book.code,r.start,r.end]),[['GEN',2,2],['GEN',4,4],['GEN',6,7]])
  assert.deepEqual(planUnreadChapters(rec,0),[])
})
test('plan crosses from one book to the next and stops on total completion',()=>{
  const rec=Object.fromEntries(Array.from({length:49},(_,i)=>['GEN:'+(i+1),null]))
  assert.deepEqual(planUnreadChapters(rec,4).map(r=>[r.book.code,r.start,r.end]),[['GEN',50,50],['EXO',1,3]])
  const all=Object.fromEntries(books.flatMap(b=>Array.from({length:b.chapters},(_,i)=>[b.code+':'+(i+1),null])))
  assert.deepEqual(planUnreadChapters(all,4),[])
})
test('reading streak and Monday week cross a new year without losing history',()=>{
  const annual={2026:{'GEN:1':'2026-12-30T08:00:00','GEN:2':'2026-12-31T09:00:00','GEN:3':null},2027:{'GEN:1':'2027-01-01T08:00:00','GEN:2':'2027-01-01T09:00:00','GEN:3':'2027-01-03T09:00:00'}}
  const stats=readingActivity(annual,'2027-01-01')
  assert.equal(stats.todayCount,2);assert.equal(stats.streak,3)
  assert.equal(stats.weekDays,3);assert.equal(stats.weekChapters,4)
  assert.equal(stats.week[0].day,'2026-12-28')
  assert.equal(readingActivity(annual,'2027-01-02').streak,3)
  assert.equal(readingActivity(annual,'2027-01-05').streak,0)
  assert.equal(readingActivity(annual,'2027-01-04').weekDays,0)
})

test('bulk reading records preserve existing timestamps and register chosen dates only',()=>{
  const annual={2026:{'GEN:1':'2026-12-18T09:15:00','GEN:2':null},2025:{'GEN:1':null}}
  const input={bookCode:'GEN',start:1,end:4,date:'2026-12-19',today:'2026-12-20'}
  const saved=recordReadingRange(annual,input)
  assert.deepEqual([saved.added,saved.updated,saved.skipped],[2,0,2])
  assert.deepEqual(saved.annual[2026],{'GEN:1':'2026-12-18T09:15:00','GEN:2':null,'GEN:3':'2026-12-19','GEN:4':'2026-12-19'})
  assert.deepEqual(saved.annual[2025],annual[2025])
  assert.equal(Object.keys(annual[2026]).length,2)
  assert.equal(formatReadingDate('2026-12-19','ko'),'2026.12.19')
  const again=recordReadingRange(saved.annual,input)
  assert.equal(again.annual,saved.annual)
  const edited=recordReadingRange(saved.annual,{...input,updateExisting:true})
  assert.deepEqual([edited.added,edited.updated,edited.skipped],[0,2,2])
  assert.deepEqual(Object.values(edited.annual[2026]),Array(4).fill('2026-12-19'))
  assert.equal(monthReadingStats(edited.annual[2026],2026,12).chapters,4)
  assert.equal(readingActivity(edited.annual,'2026-12-19').todayCount,4)
})
test('bulk record validates chapter bounds, calendar dates and current year',()=>{
  const input={bookCode:'GEN',start:1,end:4,date:'2026-12-19',today:'2026-12-20'}
  for(const invalid of [{start:0},{end:51},{start:5,end:4},{bookCode:'NEVER'},{date:'2027-01-01'},{date:'2026-12-21'},{date:'2026-02-30'},{date:'2025-12-19'},{date:'2026-12-19T00:00:00'}])
    assert.throws(()=>recordReadingRange({}, {...input,...invalid}))
})
test('same-day manual correction retains a known time and backup merges prefer it',()=>{
  const a={2026:{'GEN:1':'2026-12-19T09:30:00'}}
  const b={2026:{'GEN:1':'2026-12-19'}}
  assert.deepEqual(mergeAnnualReading(a,b),a)
  assert.deepEqual(mergeAnnualReading(b,a),a)
  assert.deepEqual(recordReadingRange(a,{bookCode:'GEN',start:1,end:1,date:'2026-12-19',today:'2026-12-20',updateExisting:true}).annual,a)
  assert.deepEqual(normalizeAnnualReading(b,true),b)
  assert.throws(()=>normalizeAnnualReading({2026:{'GEN:1':'2026-02-29'}},true))
})

test('New Testament first and parallel recommendations honor completed chapters',()=>{
  assert.deepEqual(planUnreadChapters({},4,'new-testament').map(r=>[r.book.code,r.start,r.end]),[['MAT',1,4]])
  const today='2026-12-20'
  const ranges=planUnreadChapters({},4,'parallel',today)
  assert.deepEqual(new Set(ranges.map(r=>r.book.code)),new Set(['GEN','MAT']))
  const next=planUnreadChapters({'GEN:1':today,'GEN:2':today},2,'parallel',today)
  assert.deepEqual(next.map(r=>[r.book.code,r.start,r.end]),[['MAT',1,2]])
  assert.equal(loadReadingOrder({getItem:()=>'"mcheyne"'}),'mcheyne')
  assert.equal(normalizeReadingOrder('invalid'),'canonical')
})

test('book completion counts and search distinguish whole-book completion across languages',()=>{
  const records=Object.fromEntries(Array.from({length:4},(_,i)=>['RUT:'+(i+1),'2026-12-20']))
  records['MAT:1']=null;records['MAT:99']=null
  const counts=readingBookCounts(records)
  assert.deepEqual(counts,{RUT:4,MAT:1})
  assert.deepEqual(filterReadingBooks(books,counts,'finished').map(b=>b.code),['RUT'])
  assert.equal(filterReadingBooks(books,counts,'unfinished').some(b=>b.code==='RUT'),false)
  assert.deepEqual(filterReadingBooks(books,counts,'all','마태').map(b=>b.code),['MAT'])
  assert.deepEqual(filterReadingBooks(books,counts,'all','mat').map(b=>b.code),['MAT'])
  assert.deepEqual(filterReadingBooks(books,counts,'all','မဿဲ',b=>b.code==='MAT'?'မဿဲ':'').map(b=>b.code),['MAT'])
  assert.deepEqual(filterReadingBooks(books,counts,'finished','마태'),[])
})
test('reader daily goal counts only dated chapters and recommends next unfinished according to order',()=>{
  const records={'GEN:1':'2026-12-20T08:00:00','GEN:2':null,'GEN:3':'2026-12-19'}
  let stats=currentReadingGoal(records,'2026-12-20',4,'canonical')
  assert.equal(stats.count,1);assert.equal(stats.remaining,3)
  assert.equal(stats.next.book.code,'GEN');assert.equal(stats.next.start,4)
  stats=currentReadingGoal(records,'2026-12-20',1,'new-testament')
  assert.equal(stats.remaining,0);assert.equal(stats.next.book.code,'MAT');assert.equal(stats.next.start,1)
  assert.equal(currentReadingGoal(records,'2026-12-20',4,'mcheyne').next,null)
})

test('annual statistics split testament progress and collect only dated activity',()=>{
  const records={'GEN:1':'2028-01-31T09:30:00','GEN:2':'2028-02-01','GEN:3':'2028-02-01','GEN:4':null,'MAT:1':'2028-02-02','MAT:2':'2028-02-04','JUD:1':'2028-12-31'}
  const stats=annualReadingStats(records,2028)
  assert.deepEqual(stats.old,{chapters:4,total:929,finished:0,books:39})
  assert.deepEqual(stats.newer,{chapters:3,total:260,finished:1,books:27})
  assert.equal(stats.completed,7);assert.equal(stats.remaining,1182)
  assert.equal(stats.days,5);assert.equal(stats.longest,3);assert.equal(stats.undated,1)
  assert.deepEqual(stats.months[0],{month:1,days:1,chapters:1})
  assert.deepEqual(stats.months[1],{month:2,days:3,chapters:4})
  assert.deepEqual(stats.months[11],{month:12,days:1,chapters:1})
  assert.equal(stats.months.length,12)
})
test('empty year and leap-day consecutive activity',()=>{
  const empty=annualReadingStats({},2027)
  assert.equal(empty.remaining,1189);assert.equal(empty.longest,0);assert.equal(empty.days,0)
  assert.ok(empty.months.every(m=>m.days===0&&m.chapters===0))
  const leap=annualReadingStats({'GEN:1':'2028-02-28','GEN:2':'2028-02-29','GEN:3':'2028-03-01'},2028)
  assert.equal(leap.days,3);assert.equal(leap.longest,3)
})

test('navigator book progress treats dated and undated chapters as completed and skips both',()=>{
  const book=books.find(b=>b.code==='RUT')
  assert.deepEqual(readingBookSummary(book,{}),{count:0,total:4,next:1,finished:false})
  const records={'RUT:1':null,'RUT:2':'2026-12-21','RUT:4':'2026-12-20','GEN:1':null,'RUT:5':null}
  assert.deepEqual(readingBookSummary(book,records),{count:3,total:4,next:3,finished:false})
  assert.deepEqual(readingBookSummary(book,{...records,'RUT:3':'2026-12-21'}),{count:4,total:4,next:null,finished:true})
})

test('calendar edits move exactly one chapter without inventing a completion time or changing other years',()=>{
  const a={2026:{'GEN:1':'2026-12-21T10:30:00','GEN:2':'2026-12-21'},2025:{'GEN:1':'2025-01-01'}}
  const args={key:'GEN:1',previousStamp:'2026-12-21T10:30:00',today:'2026-12-21',date:'2026-11-30'}
  const changed=editReadingRecord(a,args)
  assert.equal(changed.annual[2026]['GEN:1'],'2026-11-30')
  assert.equal(changed.annual[2026]['GEN:2'],'2026-12-21')
  assert.equal(changed.annual[2025],a[2025])
  assert.equal(a[2026]['GEN:1'],'2026-12-21T10:30:00')
  assert.equal(monthReadingStats(changed.annual[2026],2026,11).chapters,1)
  assert.equal(monthReadingStats(changed.annual[2026],2026,12).chapters,1)
  assert.equal(annualReadingStats(changed.annual[2026],2026).completed,2)
  const same=editReadingRecord(a,{...args,date:'2026-12-21'})
  assert.equal(same.annual,a);assert.equal(same.changed,false)
})
test('calendar removal rejects stale, nonexistent, other-year or invalid edits and preserves remaining records',()=>{
  const a={2026:{'GEN:1':'2026-12-21','GEN:2':'2026-12-20'},2025:{'GEN:1':null}}
  const args={key:'GEN:1',previousStamp:'2026-12-21',today:'2026-12-21',date:'2026-12-20'}
  for(const invalid of [{date:'2026-12-22'},{date:'2025-12-21'},{date:'2026-02-30'},{key:'GEN:50'},{previousStamp:null},{today:'2027-01-01'}])assert.throws(()=>editReadingRecord(a,{...args,...invalid}))
  const removed=editReadingRecord(a,{...args,remove:true})
  assert.deepEqual(removed.annual[2026],{'GEN:2':'2026-12-20'})
  assert.deepEqual(removed.annual[2025],a[2025])
  assert.equal(removed.removed,true)
  assert.throws(()=>editReadingRecord(removed.annual,{...args,remove:true}))
})

test('shared annual progress includes aggregate totals and excludes detailed completion timestamps',()=>{
  const stats=annualReadingStats({'GEN:1':'2026-12-21T09:30:00','MAT:1':null,'JUD:1':'2026-11-20'},2026)
  const report=formatReadingSummary(stats,2026,'ko')
  assert.equal(report.title,'2026년 성경 통독 현황')
  assert.match(report.text,/전체: 3 \/ 1,189장 \(0\.3%\)/)
  assert.match(report.text,/구약: 1 \/ 929장/)
  assert.match(report.text,/신약: 2 \/ 260장/)
  assert.match(report.text,/완독한 성경: 1 \/ 66권/)
  assert.match(report.text,/날짜 미상 1장/)
  assert.doesNotMatch(report.text,/GEN:1|MAT:1|2026-12-21|09:30:00/)
  assert.match(report.text,/https:\/\/myanmar-bible-app\.vercel\.app\//)
})
test('shared monthly progress is limited to the selected month and supports both languages',()=>{
  const stats=annualReadingStats({'GEN:1':'2026-12-21','GEN:2':'2026-12-21','MAT:1':'2026-11-20','MAT:2':null},2026)
  const monthly=formatReadingSummary(stats,2026,'ko',12)
  assert.equal(monthly.title,'2026년 12월 성경 통독 현황')
  assert.match(monthly.text,/읽은 장: 2장/)
  assert.match(monthly.text,/읽은 날: 1일/)
  assert.doesNotMatch(monthly.text,/날짜 미상|전체:|2026-12-21/)
  const my=formatReadingSummary(stats,2026,'my',11)
  assert.match(my.title,/2026 ခုနှစ် 11 လ/)
  assert.match(my.text,/ဖတ်ပြီးသော အခန်း: 1 အခန်း/)
  assert.match(my.text,/ဖတ်ခဲ့သောရက်: 1 ရက်/)
  assert.match(formatReadingSummary(annualReadingStats({},2027),2027,'ko',2).text,/읽은 장: 0장/)
})
