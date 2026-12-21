import { readingProgressKey, readingGoalKey, readingOrderKey, readStoredAnnualReading, setAnnualReadingCompletion, loadReadingGoal, loadReadingOrder } from './readingProgress.js'
import { mcheyneProgressKey, readStoredMcheyneProgress, toggleMcheynePortion, saveMcheyneRecords } from './mcheyne.js'

export const readingStorageLock='kyanza-reading-records-v1'
const readingKeys=new Set([readingProgressKey,readingGoalKey,readingOrderKey,mcheyneProgressKey])
export const isReadingStorageKey=key=>key===null||readingKeys.has(key)

/** Use browser-wide serialization when the Web Locks capability is available.
 * The fallback still reads the latest storage immediately before each write. */
export async function withReadingStorageLock(work,locks=typeof navigator==='undefined'?null:navigator.locks){
  if(typeof locks?.request==='function')return locks.request(readingStorageLock,work)
  return work()
}

export function readReadingSnapshot(storage){
  return {
    annual:readStoredAnnualReading(storage),
    progress:readStoredMcheyneProgress(storage),
    goal:loadReadingGoal(storage),
    order:loadReadingOrder(storage)
  }
}

/** Call from within the reading storage lock. Persist before exposing success. */
export function updateStoredAnnualReading(storage,mutate){
  const annual=readStoredAnnualReading(storage)
  const result=mutate(annual)
  if(result.annual!==annual)storage.setItem(readingProgressKey,JSON.stringify(result.annual))
  return result
}
export function setStoredChapterCompletion(storage,key,now,desired){
  return updateStoredAnnualReading(storage,annual=>({annual:setAnnualReadingCompletion(annual,key,now,desired)}))
}
export function setStoredMcheyneCompletion(storage,date,slot,now,desired){
  const annual=readStoredAnnualReading(storage),progress=readStoredMcheyneProgress(storage)
  const next=toggleMcheynePortion(progress,annual,date,slot,now,desired)
  if(next.annual!==annual||next.progress!==progress)saveMcheyneRecords(storage,next)
  return next
}
