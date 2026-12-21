
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { createOfflineBuild } from './offline-shell-build.mjs'
import { hasCompleteOfflineShell } from '../src/data/offlineShell.js'

const origin='https://myanmar-bible-app.vercel.app'
const template=readFileSync(new URL('./service-worker.template.js',import.meta.url),'utf8')
const bundles=['assets/index-abc123.js','assets/index-css111.css','assets/Backup-xyz9.js']
const index=extra=>`<!doctype html><script type="module" src="/assets/index-abc123.js"></script><link href="/assets/index-css111.css" rel="stylesheet"><main>${extra}</main>`
const build=createOfflineBuild(template,bundles,'index')
const key=input=>new URL(typeof input==='string'?input:input.url,origin).pathname
function fakeCaches(){
  const stores=new Map()
  const open=async name=>{
    if(!stores.has(name))stores.set(name,new Map())
    const items=stores.get(name)
    return {
      async put(request,response){items.set(key(request),response.clone())},
      async match(request){return items.get(key(request))?.clone()},
      async delete(request){return items.delete(key(request))}
    }
  }
  return {stores,open,keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name),async match(request){for(const name of stores.keys()){const result=await (await open(name)).match(request);if(result)return result}}}
}
function worker(cacheStorage,route,compiled=build){
  const handlers={}
  let activated=false,claimed=false
  const self={location:{origin},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>{activated=true},clients:{claim:async()=>{claimed=true}}}
  class RelativeRequest extends Request{constructor(url,options){super(new URL(url,origin),options)}}
  vm.runInNewContext(compiled.worker,{self,caches:cacheStorage,fetch:route,Request:RelativeRequest,Response,URL,AbortController,setTimeout,clearTimeout,Promise,Error,JSON})
  return {install:()=>{let promise;handlers.install({waitUntil:p=>{promise=p}});return promise},activate:()=>{let promise;handlers.activate({waitUntil:p=>{promise=p}});return promise},navigate:()=>{let promise;handlers.fetch({request:{url:origin+'/',mode:'navigate',method:'GET'},respondWith:p=>{promise=p}});return promise},get activated(){return activated},get claimed(){return claimed}}
}
function server({html=index('version A'),fail=null,offline=false}={}){
  return async request=>{
    if(offline)throw Error('offline')
    const path=key(request)
    if(path===fail)return new Response('missing',{status:404})
    if(path==='/')return new Response(html,{headers:{'Content-Type':'text/html'}})
    if(build.assets.includes(path))return new Response(path)
    return new Response('missing optional asset',{status:404})
  }
}
test('offline shell identity changes with app bundles, worker code or page template',()=>{
  assert.equal(createOfflineBuild(template,[...bundles].reverse(),'index').version,build.version)
  assert.notEqual(createOfflineBuild(template,[...bundles,'assets/Worship-new.js'],'index').version,build.version)
  assert.notEqual(createOfflineBuild(template,bundles,'changed index').version,build.version)
  assert.notEqual(createOfflineBuild(template+'\n// change',bundles,'index').version,build.version)
  assert.equal(build.assets.length,3)
  assert.doesNotMatch(build.worker,/__KYANZA_/)
})
test('install caches every required bundle and page, including deferred modules',async()=>{
  const caches=fakeCaches(),sw=worker(caches,server())
  await sw.install()
  assert.equal(sw.activated,true)
  const cache=await caches.open(build.version)
  for(const path of build.assets)assert.ok(await cache.match(path))
  assert.equal(await hasCompleteOfflineShell(caches),true)
  await cache.delete('/assets/Backup-xyz9.js')
  assert.equal(await hasCompleteOfflineShell(caches),false)
})
test('interrupted bundle installation or mismatched HTML preserves the prior shell',async()=>{
  const caches=fakeCaches(),previous=await caches.open('kyanza-shell-v24')
  await previous.put('/',new Response(index('old version')))
  await previous.put('/assets/index-abc123.js',new Response('old script'))
  await previous.put('/assets/index-css111.css',new Response('old style'))
  const sw=worker(caches,server({fail:'/assets/Backup-xyz9.js'}))
  await assert.rejects(sw.install(),/Incomplete/)
  assert.equal(sw.activated,false)
  assert.equal((await caches.keys()).includes(build.version),false)
  assert.match(await (await previous.match('/')).text(),/old version/)
  const wrong=worker(caches,server({html:'<script src="/assets/index-new.js"></script>'}))
  await assert.rejects(wrong.install(),/does not match/)
  assert.deepEqual(await caches.keys(),['kyanza-shell-v24'])
})
test('offline navigation and mixed-build navigation use the known-good shell',async()=>{
  const caches=fakeCaches()
  await worker(caches,server()).install()
  const offline=worker(caches,server({offline:true}))
  assert.match(await (await offline.navigate()).text(),/version A/)
  const changed=worker(caches,server({html:'<script src="/assets/index-new.js"></script><main>version B</main>'}))
  assert.match(await (await changed.navigate()).text(),/version A/)
  const same=worker(caches,server({html:index('same assets updated HTML')}))
  assert.match(await (await same.navigate()).text(),/same assets updated HTML/)
})
test('activation keeps the immediately previous shell and never deletes unrelated caches',async()=>{
  const caches=fakeCaches()
  await caches.open('kyanza-shell-v22')
  await caches.open('kyanza-shell-v24')
  await caches.open('kyanza-static-v1')
  await caches.open('other-application')
  const sw=worker(caches,server())
  await sw.install();await sw.activate()
  assert.equal(sw.claimed,true)
  assert.deepEqual(await caches.keys(),['kyanza-shell-v24','kyanza-static-v1','other-application',build.version])
})
