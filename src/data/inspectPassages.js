// Read only persisted books; a warm reader cache must never count as offline data.
export async function inspectPassages(items,read,signal){
  const groups=new Map()
  const rows=items.map(()=>({}))
  const missing=[],gaps=[]
  items.forEach((item,i)=>{
    if(!groups.has(item.code))groups.set(item.code,[])
    groups.get(item.code).push(i)
  })
  for(const [code,indices] of groups){
    for(const version of ['ko','my']){
      if(signal?.aborted)throw signal.reason
      const data=await read(version,code)
      if(!data){missing.push({version,code});continue}
      for(const i of indices){
        const entry=items[i]
        const result=matchingComparisonEntries((data.chapters[entry.chapter]||[]).filter(r=>r.text?.trim()),entry.verses)
        rows[i][version]=result.matches
        if(result.missing.length)gaps.push({version,i,verses:result.missing})
      }
    }
  }
  return {rows,missing,gaps,total:groups.size*2,ready:items.length>0&&!missing.length&&!gaps.length}
}

export function matchingComparisonEntries(entries,requested){
  const found=new Set()
  const matches=entries.filter(item=>{
    const [start,end=start]=String(item.number).split(/[-~]/).map(Number)
    if(!Number.isInteger(start)||!Number.isInteger(end)||end<start)return false
    const overlap=requested.filter(n=>n>=start&&n<=end)
    overlap.forEach(n=>found.add(n))
    return overlap.length>0
  })
  return {matches,missing:requested.filter(n=>!found.has(n))}
}
