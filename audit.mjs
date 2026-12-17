import fs from 'node:fs'
import {gunzipSync,inflateRawSync} from 'node:zlib'
import {books} from './src/data/burmeseBible.js'
const msb=JSON.parse(gunzipSync(fs.readFileSync('scripts/msb/1391.json.gz')))
const report={errors:[],my:{},msb:{},diff:[],odd:[],src:{}}
function unzip(b){
 let i=b.readUInt32LE(b.lastIndexOf(Buffer.from('504b0506','hex'))+16),out={}
 while(b.readUInt32LE(i)===0x02014b50){
 let n=b.readUInt16LE(i+28),name=b.toString('utf8',i+46,i+46+n),off=b.readUInt32LE(i+42),start=off+30+b.readUInt16LE(off+26)+b.readUInt16LE(off+28)
 let d=b.subarray(start,start+b.readUInt32LE(i+20))
 out[name]=(b.readUInt16LE(i+10)===8?inflateRawSync(d):d).toString('utf8')
 i+=46+n+b.readUInt16LE(i+30)+b.readUInt16LE(i+32)
 }return out
}
const raw={}
try{
 const r=await fetch('https://ebible.org/Scriptures/myajvb_usfm.zip',{signal:AbortSignal.timeout(22000)})
 report.src.status=r.status
 const z=unzip(Buffer.from(await r.arrayBuffer()))
 report.src.names=Object.keys(z).slice(0,4)
 for(const src of Object.values(z)){
 const code=src.match(/\\id\s+(\w+)/)?.[1];if(!code)continue
 let c,v
 for(const line of src.split(/\r?\n/)){
 const m=line.match(/^\\c\s+(\d+)/);if(m){c=+m[1];v=null;continue}
 const x=line.match(/^\\v\s+(\S+)\s*(.*)/)
 if(x){v=code+'.'+c+'.'+x[1];raw[v]=x[2].trim()}
 else if(v&&/^\\(q\d?|m|p|pi\d?|li\d?)\s+./.test(line))raw[v]+=' '+line.replace(/^\\\w+\s+/,'').trim()
 }
 }
 report.src.count=Object.keys(raw).length
report.src.sample=Object.keys(raw).filter(k=>/^GEN\.8\.1[567]|^JOS\.10\.1$|^LEV\.10\.(8|9|10|11|12)$/.test(k)).map(k=>[k,raw[k].slice(-180)])
for(const k in raw)raw[k]=raw[k].replace(/\\w ([^|]*?)\|[^\\]*?\\w\*/g,'$1').replace(/\\[a-z0-9]+\*? ?/g,'').replace(/\s+/g,' ').trim()
}catch(e){report.src.error=e.message}
const jobs=books.flatMap(b=>['my','msb'].map(id=>[b,id]))
const clean=s=>s.replace(/[\s\u200b-\u200d\ufeff]/g,'')
async function worker(){
while(jobs.length){
 const [b,id]=jobs.shift()
 try{
 const r=await fetch('https://myanmar-bible-app.vercel.app/bible/'+id+'/'+b.code+'.json',{signal:AbortSignal.timeout(18000)})
 if(!r.ok)throw Error(r.status)
 const book=await r.json()
 if(book.bookCode!==b.code||Object.keys(book.chapters).length!==b.chapters)throw Error('book')
 let t={entries:0,chapters:0,spaces:0,chars:0,zw:0,exact:0,spacing:0,different:0,missing:0}
 for(let i=1;i<=b.chapters;i++){
 const key=b.code+'.'+i,rows=book.chapters[i]
 if(!rows?.length)throw Error(key)
 if(id==='msb'&&JSON.stringify(rows)!==JSON.stringify(msb[key]))report.errors.push([id,key,'content'])
 t.chapters++;let last=0
 for(let {number,text} of rows){
 const k=key+'.'+number,[a,end=a]=String(number).split('-').map(Number)
 if(!text.trim()||a<=last||!Number.isInteger(a)||/[<>\\\uFFFD]|svg|&\w+;/.test(text))report.errors.push([id,k,'invalid',text.slice(0,70),raw[k]?.slice(0,65)])
 if(a!==last+1)report.odd.push([id,k,last])
 last=end;t.entries++;t.spaces+=text.split(' ').length-1;t.chars+=text.length;t.zw+=text.split('\u200b').length-1
 if(id==='my'){
 let orig=raw[k]
 if(orig===undefined)t.missing++
 else if(orig===text)t.exact++
 else if(clean(orig)===clean(text))t.spacing++
 else{t.different++;if(report.diff.length<180)report.diff.push([k,orig.startsWith(text),orig.length,text.length,book.chapters[i].some(v=>v.text.includes(orig.slice(text.length).trim())),orig.slice(text.length).trim().slice(0,12)])}
 }
 }
 }
 report[id][b.code]=t
 }catch(e){report.errors.push([id,b.code,e.message])}
}}
await Promise.all(Array.from({length:5},worker))
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/audit.json',JSON.stringify(report))
for(let id of ['my','msb']){
let total={};for(let v of Object.values(report[id]))for(let k in v)total[k]=(total[k]||0)+v[k]
console.log('CHECK',id,JSON.stringify(total))}
console.log('CHECK',report.src.count,report.errors.length,report.odd.length)
