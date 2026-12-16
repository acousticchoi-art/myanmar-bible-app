function normalizeTitle(value) {
  return String(value).normalize('NFKC').toLowerCase()
    .replace(/[၀-၉]/g, digit=>String(digit.charCodeAt(0)-0x1040))
    .replace(/[^\p{L}\p{M}\p{N}]/gu,'')
}

// Catalog objects are immutable and released when the worship tab closes.
const normalizedTitles=new WeakMap()
function titlesFor(item) {
  if(!normalizedTitles.has(item)){
    const fields=item.entries?.flat()||[item.title,...(item.myAliases||[]),item.en,item.kr?.[1],item.krAlias,item.krCandidate?.[1]]
    normalizedTitles.set(item,fields.filter(Boolean).map(normalizeTitle))
  }
  return normalizedTitles.get(item)
}

export function findItems(list,value,koreanCatalog=false) {
  const query=normalizeTitle(value)
  if(!query)return []
  const native=query.match(/^(\d+)(?:장|쪽)?$/)
  const korean=query.match(/^(?:한국(?:새)?찬송가|새찬송가|한국|새|kr)(\d+)장?$/)
  const legacy=query.match(/^(?:통일찬송가|통일|통|구찬송가|구|old)(\d+)장?$/)
  const results=[]
  list.forEach((item,i)=>{
    if(item.additional)return
    if(native){
      if(item.number===Number(native[1]))results.push(i)
      return
    }
    if(legacy){
      if((koreanCatalog?item.old:item.krOld)===Number(legacy[1]))results.push(i)
      return
    }
    if(korean){
      if((koreanCatalog?item.number:(item.kr||item.krCandidate)?.[0])===Number(korean[1]))results.push(i)
      return
    }
    if(titlesFor(item).some(title=>{
      if(/\d$/.test(query))return title.replace(/[편장]$/,'')===query
      return title.includes(query)
    }))results.push(i)
  })
  return results
}
