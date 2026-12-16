import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const script = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')

function navigate(fetch) {
  const origin = 'https://bible.example'
  const listeners = {}
  const self = { location:{ origin }, addEventListener(type, listener) { listeners[type] = listener } }
  const caches = { open:async () => ({ match:async path => path === '/' && new Response('stored') }) }
  vm.runInNewContext(script, { self, caches, fetch, AbortController, URL, Response, setTimeout, clearTimeout })
  let response
  listeners.fetch({
    request:{ url:origin+'/', method:'GET', mode:'navigate' },
    respondWith(promise) { response = promise }
  })
  return response
}

test('installed reader uses fresh HTML on a responsive network', async () => {
  const response = await navigate(async () => new Response('fresh'))
  assert.equal(await response.text(), 'fresh')
})

test('installed reader falls back on an HTTP failure', async () => {
  const response = await navigate(async () => new Response(null, { status:503 }))
  assert.equal(await response.text(), 'stored')
})

test('stalled navigation aborts and returns the installed reader', { timeout:5000 }, async () => {
  let aborted = false
  const response = await navigate((request, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => {
      aborted = true
      reject(signal.reason)
    }, { once:true })
  }))
  assert.equal(aborted, true)
  assert.equal(await response.text(), 'stored')
})
