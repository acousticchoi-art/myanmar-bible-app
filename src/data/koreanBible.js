import { readSource, sharedSource } from './bibleSource.js'
import { readOfflineBible, saveOfflineBible } from './offlineBible.js'
// Korean Revised Version (개역개정, NKRV)
// Authorized source data is stored in seven lazy-loaded JSON partitions.
const ABBR = {
  GEN:'창',EXO:'출',LEV:'레',NUM:'민',DEU:'신',JOS:'수',JDG:'삿',RUT:'룻','1SA':'삼상','2SA':'삼하','1KI':'왕상','2KI':'왕하','1CH':'대상','2CH':'대하',EZR:'스',NEH:'느',EST:'에',JOB:'욥',PSA:'시',PRO:'잠',ECC:'전',SNG:'아',
  ISA:'사',JER:'렘',LAM:'애',EZK:'겔',DAN:'단',HOS:'호',JOL:'욜',AMO:'암',OBA:'옵',JON:'욘',MIC:'미',NAM:'나',HAB:'합',ZEP:'습',HAG:'학',ZEC:'슥',MAL:'말',
  MAT:'마',MRK:'막',LUK:'눅',JHN:'요',ACT:'행',ROM:'롬','1CO':'고전','2CO':'고후',GAL:'갈',EPH:'엡',PHP:'빌',COL:'골','1TH':'살전','2TH':'살후','1TI':'딤전','2TI':'딤후',TIT:'딛',PHM:'몬',HEB:'히',JAS:'약','1PE':'벧전','2PE':'벧후','1JN':'요일','2JN':'요이','3JN':'요삼',JUD:'유',REV:'계'
};
const PARTS = {
  GEN:[1],EXO:[1],LEV:[1],NUM:[1],DEU:[1,2],JOS:[2],JDG:[2],RUT:[2],'1SA':[2],'2SA':[2],'1KI':[2],'2KI':[2,3],
  '1CH':[3],'2CH':[3],EZR:[3],NEH:[3],EST:[3],JOB:[3],PSA:[3,4],PRO:[4],ECC:[4],SNG:[4],ISA:[4],JER:[4,5],
  LAM:[5],EZK:[5],DAN:[5],HOS:[5],JOL:[5],AMO:[5],OBA:[5],JON:[5],MIC:[5],NAM:[5],HAB:[5],ZEP:[5],HAG:[5],ZEC:[5],MAL:[5],MAT:[5],MRK:[5],LUK:[5,6],
  JHN:[6],ACT:[6],ROM:[6],'1CO':[6],'2CO':[6],GAL:[6],EPH:[6],PHP:[6],COL:[6],'1TH':[6],'2TH':[6],'1TI':[6],'2TI':[6],TIT:[6],PHM:[6],HEB:[6,7],
  JAS:[7],'1PE':[7],'2PE':[7],'1JN':[7],'2JN':[7],'3JN':[7],JUD:[7],REV:[7]
};
const cache = new Map();
// Index only the partitions requested, retaining reference keys across split books.
function indexPart(verses) {
  const byBook = new Map();
  for (const [reference, text] of Object.entries(verses)) {
    const match = reference.match(/^(.+?)(\d+):(\d+(?:-\d+)?)$/);
    if (!match) continue;
    const [, name, chapter, number] = match;
    if (!byBook.has(name)) byBook.set(name, {});
    byBook.get(name)[reference] = {
      chapter: Number(chapter),
      verse: { number: number.includes('-') ? number : Number(number), text: String(text) }
    };
  }
  return byBook;
}

function loadPart(n, failedSources) {
  return sharedSource(n, failedSources, () => {
    if (!cache.has(n)) {
      cache.set(n, readSource(`/bible/ko/part-${n}.json`, 'json').then(indexPart).catch(error => {
        cache.delete(n);
        throw error;
      }));
    }
    return cache.get(n);
  });
}
export async function loadKoreanBook(book, { requireOfflineSave = false, failedSources } = {}) {
  let cached = null;
  try { cached = await readOfflineBible('ko', book.code); } catch { /* Reading online remains possible. */ }
  if (cached?.chapters?.[1]?.length) return cached;
  const abbreviation = ABBR[book.code];
  if (!abbreviation) throw new Error('지원하지 않는 성경입니다: ' + book.code);
  const partitions = await Promise.all((PARTS[book.code] || []).map(n => loadPart(n, failedSources)));
  const verses = Object.assign({}, ...partitions.map(part => part.get(abbreviation)));
  const chapters = {};
  for (const { chapter, verse } of Object.values(verses)) {
    (chapters[chapter] ??= []).push(verse);
  }
  for (const list of Object.values(chapters)) list.sort((a,b) => Number(String(a.number).split('-')[0]) - Number(String(b.number).split('-')[0]));
  const data = { bookCode: book.code, bookName: book.ko || book.en, chapters };
  if (!data.chapters[1]?.length) throw new Error('Incomplete Korean Bible book: ' + book.code);
  try { await saveOfflineBible('ko', book.code, data); }
  catch (error) { if (requireOfflineSave) throw error; }
  return data;
}
