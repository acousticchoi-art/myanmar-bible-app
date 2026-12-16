// Run with the usfm directory of digitalbiblesociety/Archive-Bible-Burmese.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { books } from '../src/data/burmeseBible.js'

function cleanUsfmText(value) {
  return value
    .replace(/\\w\s+([^|]+)\|[^\\]*?\\w\*/g, "$1")
    .replace(/\\[a-zA-Z0-9]+\*?/g, " ")
    .replace(/\|strong="[^"]*"/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseBook(book, source) {
  const chapterMap = {};
  let currentChapter = 0;
  let burmeseName = book.en;

  for (const line of source.split(/\r?\n/)) {
    const heading = line.match(/^\\h\s+(.+)/);
    if (heading) burmeseName = cleanUsfmText(heading[1]);
    const chapterMatch = line.match(/^\\c\s+(\d+)/);
    if (chapterMatch) {
      currentChapter = Number(chapterMatch[1]);
      chapterMap[currentChapter] = [];
      continue;
    }
    const verseMatch = line.match(/^\\v\s+(\d+[a-z]?)\s+(.+)/);
    if (verseMatch && currentChapter) {
      const verseNumber = Number.parseInt(verseMatch[1], 10);
      chapterMap[currentChapter].push({ number: verseNumber, text: cleanUsfmText(verseMatch[2]) });
    }
  }

  const data = { bookCode: book.code, bookName: burmeseName, chapters: chapterMap };
  if (!data.chapters[1]?.length) throw new Error('Bible download is incomplete: ' + book.code);
  return data;
}

const input = process.argv[2]
if (!input) throw Error('Expected path to Judson USFM directory')
await mkdir('public/bible/my', { recursive:true })
for (const book of books) {
  const source = await readFile(join(input,book.file),'utf8')
  const data = parseBook(book,source)
  if (Object.keys(data.chapters).length !== book.chapters) throw Error('Missing chapters: '+book.code)
  await writeFile('public/bible/my/'+book.code+'.json',JSON.stringify(data))
}
