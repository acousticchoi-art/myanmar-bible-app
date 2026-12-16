import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { books } from '../src/data/burmeseBible.js'

const ABBR = {
  GEN:'창',EXO:'출',LEV:'레',NUM:'민',DEU:'신',JOS:'수',JDG:'삿',RUT:'룻','1SA':'삼상','2SA':'삼하','1KI':'왕상','2KI':'왕하','1CH':'대상','2CH':'대하',EZR:'스',NEH:'느',EST:'에',JOB:'욥',PSA:'시',PRO:'잠',ECC:'전',SNG:'아',
  ISA:'사',JER:'렘',LAM:'애',EZK:'겔',DAN:'단',HOS:'호',JOL:'욜',AMO:'암',OBA:'옵',JON:'욘',MIC:'미',NAM:'나',HAB:'합',ZEP:'습',HAG:'학',ZEC:'슥',MAL:'말',
  MAT:'마',MRK:'막',LUK:'눅',JHN:'요',ACT:'행',ROM:'롬','1CO':'고전','2CO':'고후',GAL:'갈',EPH:'엡',PHP:'빌',COL:'골','1TH':'살전','2TH':'살후','1TI':'딤전','2TI':'딤후',TIT:'딛',PHM:'몬',HEB:'히',JAS:'약','1PE':'벧전','2PE':'벧후','1JN':'요일','2JN':'요이','3JN':'요삼',JUD:'유',REV:'계'
};

const root = 'public/bible/ko'
await mkdir(root+'/books', {recursive:true})
const verses = {}
for (let part=1;part<=7;part++) {
  Object.assign(verses,JSON.parse(await readFile(root+'/part-'+part+'.json','utf8')))
}
const byName = new Map(books.map(book=>[ABBR[book.code],{}]))
for (const [reference,text] of Object.entries(verses)) {
  const match = reference.match(/^(.+?)(\d+):(\d+(?:-\d+)?)$/)
  if (!match || !byName.has(match[1])) throw Error('Unknown verse: '+reference)
  const [,name,chapter,number]=match
  const chapters=byName.get(name)
  ;(chapters[Number(chapter)] ??= []).push({
    number:number.includes('-') ? number : Number(number), text:String(text)
  })
}
for (const book of books) {
  const chapters=byName.get(ABBR[book.code])
  if (Object.keys(chapters).length!==book.chapters) throw Error('Missing chapters: '+book.code)
  for (const verses of Object.values(chapters)) {
    verses.sort((a,b)=>parseInt(a.number,10)-parseInt(b.number,10))
  }
  const data={bookCode:book.code,bookName:book.ko||book.en,chapters}
  await writeFile(root+'/books/'+book.code+'.json',JSON.stringify(data))
}
