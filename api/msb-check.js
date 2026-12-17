export default async function handler(req,res){
const r=await fetch("https://www.bible.com/bible/1391/GEN.1.MSBU",{signal:AbortSignal.timeout(12000)})
const s=await r.text()
const i=s.indexOf('data-usfm=')
res.json({status:r.status,size:s.length,i,usfm:s.match(/data-usfm=/g)?.length, sample:i>0?s.slice(i-65,i+610).replace(/[\u1000-\u109f]+/g,'_'):s.match(/<title>(.*?)<\/title>/)?.[1],next:s.includes('__NEXT_DATA__')})
}