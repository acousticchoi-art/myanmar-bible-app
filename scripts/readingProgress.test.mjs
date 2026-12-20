import { test } from 'node:test'
import assert from 'node:assert/strict'
import { books } from '../src/data/burmeseBible.js'
import { bibleChapterTotal, toggleAnnualReading, normalizeAnnualReading, mergeAnnualReading, loadReadingProgress, loadReadingGoal, readingDateKey, monthReadingStats, remainingDailyChapters, readingGoalKey, planUnreadChapters, readingActivity } from '../src/data/readingProgress.js'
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
