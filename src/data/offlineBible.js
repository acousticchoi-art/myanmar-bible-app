import { restoreJudson } from './restoreJudson.js'
import { books, getBookMetadata } from './bookMetadata.js'
import { isCompleteBookData, storedBibleKey, verifiedBibleKey, collectVerifiedBookCodes, collectVerifiedBookVersions } from './bookIntegrity.js'
// Kyanza offline Bible storage. Uses IndexedDB so full-book text does not fill localStorage.
const DB_NAME = 'kyanza-offline-bible';
const STORE = 'books';
// Share one open request across translations and successive book reads.
let connection;
function database() {
  if (connection) return connection;
  const pending = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Offline storage unavailable')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      // A blocked request can succeed after a retry has already started.
      if (connection !== pending) { db.close(); return; }
      const release = () => {
        if (connection === pending) connection = undefined;
      };
      db.onclose = release;
      db.onversionchange = () => { release(); db.close(); };
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('Unable to open offline storage'));
    request.onblocked = () => reject(new Error('Offline storage is blocked'));
  });
  connection = pending;
  pending.catch(() => { if (connection === pending) connection = undefined; });
  return pending;
}
async function transaction(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    let result;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error || new Error('Offline storage request failed'));
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('Offline storage write failed'));
    tx.onerror = () => {};
  });
}
export async function readOfflineBible(version, code) {
  const entry = await transaction('readonly', store => store.get(storedBibleKey(version, code)));
  const data=entry?.data || null;
  if(!isCompleteBookData(getBookMetadata(code),data)){
    // Retain old text until a complete replacement is downloaded; remove only
    // its verification marker so an incomplete book can be downloaded again.
    if(entry)try{await transaction('readwrite',store=>store.delete(verifiedBibleKey(version,code)))}catch{}
    return null;
  }
  return version==='my'?restoreJudson(data):data;
}
export async function saveOfflineBible(version, code, data) {
  if(!isCompleteBookData(getBookMetadata(code),data))throw Error('Incomplete Bible data: '+version+':'+code);
  // The data and its verified marker commit together in one transaction.
  await transaction('readwrite', store => {
    store.put({id:storedBibleKey(version,code),data});
    return store.put({id:verifiedBibleKey(version,code)});
  });
}
export async function getSavedBibleCodes(version,{forceVerify=false,signal}={}) {
  const keys=new Set(await transaction('readonly',store=>store.getAllKeys()));
  return collectVerifiedBookCodes({
    version,books,keys,forceVerify,signal,
    read:id=>transaction('readonly',store=>store.get(id)),
    mark:id=>transaction('readwrite',store=>store.put({id})),
    unmark:id=>transaction('readwrite',store=>store.delete(id))
  });
}

export async function getSavedBibleVersionsForBook(code,versions,{signal}={}){
  const book=getBookMetadata(code)
  if(!book)return []
  const keys=new Set(await transaction('readonly',store=>store.getAllKeys()))
  return collectVerifiedBookVersions({
    versions,book,keys,signal,
    read:id=>transaction('readonly',store=>store.get(id)),
    mark:id=>transaction('readwrite',store=>store.put({id})),
    unmark:id=>transaction('readwrite',store=>store.delete(id))
  })
}

export const readBurmeseOffline = code => readOfflineBible('my', code);
export const saveBurmeseOffline = (code, data) => saveOfflineBible('my', code, data);
export const getSavedBurmeseCodes = options => getSavedBibleCodes('my',options);
