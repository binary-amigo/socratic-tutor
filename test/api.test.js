import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createHandler } from '../server/app.js'
import { createStore } from '../server/store.js'
import { fakeAsk } from './fake.js'

let dir, server, base
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'tutor-'))
  server = createServer(createHandler({ ask: fakeAsk(), storeFor: () => createStore(dir) }))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}/api/`
})
after(async () => {
  server.close()
  await rm(dir, { recursive: true })
})

const call = async (method, path, body) => {
  const res = await fetch(base + path, { method, headers: body && { 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  return { status: res.status, data: await res.json() }
}

test('courses can be started, answered, listed, reopened and deleted', async () => {
  const { data: c } = await call('POST', 'courses', { topic: 'Go' })
  const acted = await call('POST', `courses/${c.id}/actions`, { type: 'answer', text: 'ok' })
  assert.equal(acted.data.asked, 1)
  assert.equal((await call('GET', 'courses')).data.length, 1)
  assert.deepEqual((await call('GET', `courses/${c.id}`)).data, acted.data)
  await call('DELETE', `courses/${c.id}`)
  assert.equal((await call('GET', `courses/${c.id}`)).status, 404)
})

test('bad requests are refused', async () => {
  assert.equal((await call('POST', 'courses', { topic: ' ' })).status, 400)
  assert.equal((await call('GET', 'courses/..%2f..%2fpackage')).status, 404)
  const form = await fetch(`${base}courses`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{"topic":"Go"}' })
  assert.equal(form.status, 415)
})
