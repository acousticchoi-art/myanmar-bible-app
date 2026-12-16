// Keep the original catalog and files available for older installed app versions.
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const root = 'public/worship'
const output = join(root, 'compact')
const catalog = JSON.parse(await readFile(join(root, 'catalog.json'), 'utf8'))
const builtAfter = (await stat(new URL(import.meta.url))).mtimeMs
for (const section of ['hymns','readings','korean']) await mkdir(join(output,section), {recursive:true})

let before=0, after=0, converted=0
async function prepare(item, korean) {
  const path = korean
    ? `korean-scores/${Math.floor((item.number-1)/12)}/${item.number}.json` : item.url
  const source = join(root,path)
  const file = await stat(source)
  const dest = korean ? `korean/${item.number}.png` : path.replace(/\.jpg$/, '.webp')
  const target = join(output,dest)
  const cached = await stat(target).catch(()=>null)
  if (!cached || cached.mtimeMs < Math.max(builtAfter,file.mtimeMs)) {
    if (korean) {
      const {image} = JSON.parse(await readFile(source,'utf8'))
      const png = Buffer.from(image,'base64')
      if ((await sharp(png).metadata()).format !== 'png') throw Error('Invalid score: '+source)
      await writeFile(target,png)
    } else {
      await sharp(source).webp({quality:86,effort:4}).toFile(target)
    }
  }
  const size = (await stat(target)).size
  before += file.size
  if (korean || size < file.size) {
    item.url = join('compact',dest).replaceAll('\\','/')
    item.bytes = size
    converted++
    after += size
  } else after += file.size
}

const queue = [...catalog.hymns,...catalog.readings]
await Promise.all(Array.from({length:3},async()=>{
  while (queue.length) await prepare(queue.pop(),false)
}))
for (const item of catalog.korean) await prepare(item,true)
await writeFile(join(output,'catalog.json'),JSON.stringify(catalog))
console.log(`Worship: ${converted} optimized files, ${before} -> ${after} bytes`)
