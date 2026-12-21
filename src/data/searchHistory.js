import { getBookMetadata } from './bookMetadata.js'

export const searchHistoryKey='kyanza-search-history-v1'
export const searchHistoryLimit=8
const versions=new Set(['my','msb','ko','kjv','niv','all'])
const ranges=new Set(['all','OT','NT','book'])

// Only store submitted searches, never partially typed queries or results.
// Explicit resolved translations and book codes let a search be repeated
// even after the reader's default translation or current book has changed.
export function normalizeSearchHistoryEntry(entry){
  if(!entry||typeof entry.query!=='string')return null
  const query=entry.query.trim()
  if(!query||query.length>200||!query.replace(/[\s\u200b-\u200d\ufeff]/g,''))return null
  const kind=entry.kind==='reference'?'reference':entry.kind==='text'?'text':null
  if(!kind||!versions.has(entry.version)||kind==='reference'&&entry.version==='all')return null
  const range=kind==='reference'?'all':entry.range
  if(!ranges.has(range))return null
  const code=range==='book'?entry.code:null
  if(range==='book'&&!getBookMetadata(code))return null
  return {query,kind,version:entry.version,range,code}
}

export function searchHistoryId(entry){
  // Preserve meaningful English spaces; ignore case, repeated whitespace and
  // invisible Myanmar spacing marks when recognizing a repeated search.
  const query=entry.query.normalize('NFC').toLowerCase().replace(/[\u200b-\u200d\ufeff]/g,'').replace(/\s+/g,' ').trim()
  return JSON.stringify([query,entry.kind,entry.version,entry.range,entry.code])
}

export function normalizeSearchHistory(entries){
  if(!Array.isArray(entries))return []
  const seen=new Set(),result=[]
  for(const raw of entries){
    const entry=normalizeSearchHistoryEntry(raw)
    if(!entry)continue
    const id=searchHistoryId(entry)
    if(seen.has(id))continue
    seen.add(id)
    result.push(entry)
    if(result.length===searchHistoryLimit)break
  }
  return result
}

export function rememberSearch(entries,entry){
  return normalizeSearchHistory([entry,...normalizeSearchHistory(entries)])
}
export function forgetSearch(entries,id){
  return normalizeSearchHistory(entries).filter(entry=>searchHistoryId(entry)!==id)
}
export function loadSearchHistory(storage){
  try{return normalizeSearchHistory(JSON.parse((storage??globalThis.localStorage).getItem(searchHistoryKey)||'[]'))}catch{return []}
}
export function saveSearchHistory(entries,storage){
  try{
    const target=storage??globalThis.localStorage
    const clean=normalizeSearchHistory(entries)
    if(clean.length)target.setItem(searchHistoryKey,JSON.stringify(clean))
    else target.removeItem(searchHistoryKey)
    return true
  }catch{return false}
}
