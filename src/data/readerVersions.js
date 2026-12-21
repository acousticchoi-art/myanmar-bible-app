// A comparison always contains two different supported translations.
export const readerVersionIds=['my','msb','ko','kjv','niv']
const supported=id=>readerVersionIds.includes(id)
export function normalizeReaderVersions({primary,secondary,compare}){
  const first=supported(primary)?primary:'my'
  const second=supported(secondary)?secondary:'niv'
  return {primary:first,secondary:second,compare:Boolean(compare)&&first!==second}
}
export function chooseReaderVersion(state,which,id){
  const current=normalizeReaderVersions(state)
  if(!supported(id))return current
  if(which==='secondary'){
    if(id===current.primary)return current
    return {...current,secondary:id,compare:true}
  }
  if(which!=='primary')return current
  // Selecting the other visible translation swaps their order instead of
  // duplicating it or silently removing the comparison.
  if(current.compare&&id===current.secondary)return {primary:id,secondary:current.primary,compare:true}
  return {...current,primary:id}
}
export function toggleReaderComparison(state){
  const current=normalizeReaderVersions(state)
  if(current.compare)return {...current,compare:false}
  const secondary=current.secondary===current.primary
    ? (current.primary==='niv'?'my':'niv')
    : current.secondary
  return {...current,secondary,compare:true}
}
