import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {parseChapter} from './parse-msb.mjs'
const books=[{"code":"GEN","chapters":50,"en":"Genesis"},{"code":"EXO","chapters":40,"en":"Exodus"},{"code":"LEV","chapters":27,"en":"Leviticus"},{"code":"NUM","chapters":36,"en":"Numbers"},{"code":"DEU","chapters":34,"en":"Deuteronomy"},{"code":"JOS","chapters":24,"en":"Joshua"},{"code":"JDG","chapters":21,"en":"Judges"},{"code":"RUT","chapters":4,"en":"Ruth"},{"code":"1SA","chapters":31,"en":"1 Samuel"},{"code":"2SA","chapters":24,"en":"2 Samuel"},{"code":"1KI","chapters":22,"en":"1 Kings"},{"code":"2KI","chapters":25,"en":"2 Kings"},{"code":"1CH","chapters":29,"en":"1 Chronicles"},{"code":"2CH","chapters":36,"en":"2 Chronicles"},{"code":"EZR","chapters":10,"en":"Ezra"},{"code":"NEH","chapters":13,"en":"Nehemiah"},{"code":"EST","chapters":10,"en":"Esther"},{"code":"JOB","chapters":42,"en":"Job"},{"code":"PSA","chapters":150,"en":"Psalms"},{"code":"PRO","chapters":31,"en":"Proverbs"},{"code":"ECC","chapters":12,"en":"Ecclesiastes"},{"code":"SNG","chapters":8,"en":"Song of Solomon"},{"code":"ISA","chapters":66,"en":"Isaiah"},{"code":"JER","chapters":52,"en":"Jeremiah"},{"code":"LAM","chapters":5,"en":"Lamentations"},{"code":"EZK","chapters":48,"en":"Ezekiel"},{"code":"DAN","chapters":12,"en":"Daniel"},{"code":"HOS","chapters":14,"en":"Hosea"},{"code":"JOL","chapters":3,"en":"Joel"},{"code":"AMO","chapters":9,"en":"Amos"},{"code":"OBA","chapters":1,"en":"Obadiah"},{"code":"JON","chapters":4,"en":"Jonah"},{"code":"MIC","chapters":7,"en":"Micah"},{"code":"NAM","chapters":3,"en":"Nahum"},{"code":"HAB","chapters":3,"en":"Habakkuk"},{"code":"ZEP","chapters":3,"en":"Zephaniah"},{"code":"HAG","chapters":2,"en":"Haggai"},{"code":"ZEC","chapters":14,"en":"Zechariah"},{"code":"MAL","chapters":4,"en":"Malachi"},{"code":"MAT","chapters":28,"en":"Matthew"},{"code":"MRK","chapters":16,"en":"Mark"},{"code":"LUK","chapters":24,"en":"Luke"},{"code":"JHN","chapters":21,"en":"John"},{"code":"ACT","chapters":28,"en":"Acts"},{"code":"ROM","chapters":16,"en":"Romans"},{"code":"1CO","chapters":16,"en":"1 Corinthians"},{"code":"2CO","chapters":13,"en":"2 Corinthians"},{"code":"GAL","chapters":6,"en":"Galatians"},{"code":"EPH","chapters":6,"en":"Ephesians"},{"code":"PHP","chapters":4,"en":"Philippians"},{"code":"COL","chapters":4,"en":"Colossians"},{"code":"1TH","chapters":5,"en":"1 Thessalonians"},{"code":"2TH","chapters":3,"en":"2 Thessalonians"},{"code":"1TI","chapters":6,"en":"1 Timothy"},{"code":"2TI","chapters":4,"en":"2 Timothy"},{"code":"TIT","chapters":3,"en":"Titus"},{"code":"PHM","chapters":1,"en":"Philemon"},{"code":"HEB","chapters":13,"en":"Hebrews"},{"code":"JAS","chapters":5,"en":"James"},{"code":"1PE","chapters":5,"en":"1 Peter"},{"code":"2PE","chapters":3,"en":"2 Peter"},{"code":"1JN","chapters":5,"en":"1 John"},{"code":"2JN","chapters":1,"en":"2 John"},{"code":"3JN","chapters":1,"en":"3 John"},{"code":"JUD","chapters":1,"en":"Jude"},{"code":"REV","chapters":22,"en":"Revelation"}]
const out='public/msb-export/'
fs.mkdirSync(out,{recursive:true})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const tasks=books.flatMap(b=>Array.from({length:b.chapters},(_,i)=>b.code+'.'+(i+1)))
const failures=[], results={},gaps=[]
let done=0,stop=false
async function worker(){
while(tasks.length&&!stop){
const key=tasks.shift()
try{
const r=await fetch('https://www.bible.com/bible/1391/'+key+'.MSBU',{signal:AbortSignal.timeout(15000)})
if(!r.ok){if([403,429].includes(r.status))stop=true;throw Error('http '+r.status)}
const rows=parseChapter(await r.text(),key)
let n=0
for(const v of rows){const [a,b=a]=String(v.number).split('-').map(Number);if(a!==n+1)gaps.push([key,n,a]);n=b}
results[key]=rows
if(++done%50===0||done<=3)console.log('MSB progress',done,key,rows.length,n)
}catch(e){failures.push(key);if(failures.length<=12)console.log('MSB error',key,e.message);if(!done&&failures.length>=3)stop=true}
await wait(360)
}}
await Promise.all([worker(),worker()])
const data=gzipSync(JSON.stringify(results),{level:9}).toString('base64')
const size=48000
for(let i=0;i<data.length;i+=size)fs.writeFileSync(out+(i/size)+'.txt',data.slice(i,i+size))
fs.writeFileSync(out+'report.json',JSON.stringify({done,failures,gaps,parts:Math.ceil(data.length/size)}))
console.log('MSB summary',done,failures.length,gaps.length,data.length)
