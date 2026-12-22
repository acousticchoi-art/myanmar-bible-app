export const version='1.2.0'
export const reminderKey='ky-backup-reminder-v1'
const day=86400000
export function remindAt(store,days,now=Date.now()){
  store.setItem(reminderKey,String(now+days*day))
}
export function reminderDue(store,now=Date.now()){
  const at=Number(store.getItem(reminderKey))
  if(!Number.isFinite(at)||at<=0){remindAt(store,7,now);return false}
  return now>=at
}
export function frequent(history){
  const seen=new Map()
  for(const row of history){
    if(!row?.book)continue
    const entry=seen.get(row.book)||{...row,count:0}
    entry.count++
    seen.set(row.book,entry)
  }
  return [...seen.values()].filter(x=>x.count>=2).sort((a,b)=>b.count-a.count).slice(0,3)
}
export function missingDays(today,records,day,plus){
  const result=[]
  for(let d=today.slice(0,4)+'-01-01';d<=today;d=plus(d,1)){
    const slots=[]
    day(d).forEach((_,i)=>{if(!Object.prototype.hasOwnProperty.call(records,d.slice(5)+':'+i))slots.push(i)})
    if(slots.length)result.push([d,slots.length,slots[0]])
  }
  return result
}
