import {version} from './release.js'
export const palette=['yellow','green','blue','pink','purple'],inkKey='kyansar-ink-v1'
export function clean(o){return Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>/^[A-Z0-9]{3}:\d+:\d+(-\d+)?$/.test(k)&&palette.includes(v)))}
export function readInk(store=localStorage){return clean(JSON.parse(store.getItem(inkKey)||'{}'))}
export function paint(store,keys,color){
 const old=store.getItem('bible-highlights'),set=new Set(JSON.parse(old||'[]')),ink=readInk(store)
 for(const k of keys){
   if(palette.includes(color)){set.add(k);ink[k]=color}
   else{set.delete(k);delete ink[k]}
 }
 const marked=[...set]
 store.setItem('bible-highlights',JSON.stringify(marked))
 try{store.setItem(inkKey,JSON.stringify(ink))}catch(e){
   if(old===null)store.removeItem('bible-highlights')
   else store.setItem('bible-highlights',old)
   throw e
 }
 return {marked,ink}
}
export function slow(c=globalThis.navigator?.connection){return !!(c?.saveData||['slow-2g','2g','3g'].includes(c?.effectiveType))}
export const myClean=s=>s.replace(/[\s\u200b-\u200f\u2060\ufeff၊။]/gu,'').replace(/[၀-၉]/g,c=>String(c.charCodeAt(0)-4160))
export function read(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
export const logKey='kyansar-errors'
export function log(kind){try{localStorage.setItem(logKey,JSON.stringify([[Date.now(),kind,version,globalThis.navigator?.onLine===false?'offline':'online'],...read(logKey,[])].slice(0,30)))}catch{}}
