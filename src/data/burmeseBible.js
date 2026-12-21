import { readSource } from './bibleSource.js'
import { shareBookRequest, abortError } from './sharedBookRequest.js'
import { loadLocalBook } from './localBook.js'
import { getSavedBurmeseCodes, readOfflineBible, saveOfflineBible } from './offlineBible.js'
import { books } from './bookMetadata.js'
import { isCompleteBookData } from './bookIntegrity.js'
export { books } from './bookMetadata.js'


export function loadBurmeseBook(book, options) {
  return loadLocalBook('my', book, options);
}

export async function countOfflineBurmeseBooks() {
  const saved = await getSavedBurmeseCodes();
  return books.filter(item => saved.has(item.code)).length;
}
export async function downloadOfflineBurmeseBible(onProgress) {
  const saved = await getSavedBurmeseCodes();
  let completed = books.filter(book => saved.has(book.code)).length;
  onProgress?.(completed, books.length);
  // Sequential requests work more reliably on slow and intermittent mobile networks.
  for (const book of books) {
    if (saved.has(book.code)) continue;
    await loadBurmeseBook(book, { requireOfflineSave: true });
    saved.add(book.code);
    completed += 1;
    onProgress?.(completed, books.length);
  }
  return completed;
}

// King James Version (1769) — Public Domain / Unlicense.
// Source: farskipper/kjv, json/verses-1769.json; same normalized text, served by book.
export function loadKJVBook(book, options) {
  return loadLocalBook('kjv', book, options);
}

// New International Version (NIV) — loaded one book at a time.
// Source: aruljohn/Bible-niv JSON mirror. Text use is based on the user's confirmation of permission.
const NIV_BASE = import.meta.env?.PROD ? "/bible-source/niv/" : "https://raw.githubusercontent.com/aruljohn/Bible-niv/main/";
const NIV_BOOK_NAMES = { SNG: "Song Of Solomon" };
function shareNIV(book,signal){
  const fileName=(NIV_BOOK_NAMES[book.code]||book.en)+".json";
  return shareBookRequest('niv:'+book.code,signal,async requestSignal=>{
    const source=await readSource(NIV_BASE+encodeURIComponent(fileName),'json',requestSignal);
    const chapters={};
    for(const item of source.chapters||[]){
      chapters[Number(item.chapter)]=(item.verses||[]).map(verse=>({
        number:Number(verse.verse),text:String(verse.text||"").trim()
      }));
    }
    const data={bookCode:book.code,bookName:source.book||book.en,chapters};
    if(!isCompleteBookData(book,data))throw Error('Incomplete NIV book: '+book.code);
    return data;
  });
}
export async function loadNIVBook(book, { requireOfflineSave = false, reader=false, signal } = {}) {
  let cached = null;
  try { cached = await readOfflineBible('niv', book.code); } catch { /* Reading online remains possible. */ }
  if(signal?.aborted)throw abortError(signal);
  if (isCompleteBookData(book,cached)) return cached;
  const data = await shareNIV(book,signal);
  if(signal?.aborted)throw abortError(signal);
  const saving=saveOfflineBible('niv',book.code,data)
  if(reader&&!requireOfflineSave){saving.catch(()=>{});return data}
  try { await saving }
  catch (error) { if (requireOfflineSave) throw error; }
  return data;
}
