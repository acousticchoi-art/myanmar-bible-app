import { loadLocalBook } from './localBook.js'

export function loadKoreanBook(book, options) {
  return loadLocalBook('ko', book, options)
}
