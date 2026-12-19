import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { createHandler } from '../server/app.js'
import { createAuth, createSigner } from '../server/auth.js'
import { createDatabase } from '../server/database.js'
import { createHosted } from '../server/hosted.js'
import { ownAsk } from '../server/providers.js'
import { fakeAsk } from './fake.js'

const secret = 'a'.repeat(32)
let pg, server, base, db, claims
let failNext = false
const ownKeysUsed = []
const KEY = `sk-ant-api03-${'k'.repeat(40)}`
const OR_KEY = `sk-or-v1-${'a'.repeat(64)}`

before(async () => {
  pg = new PGlite()
  db = createDatabase(pg, { setup: (sql) => pg.transaction((tx) => tx.exec(sql)) })
  server = createServer()
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
  const google = async (url, { body }) => {
    assert.equal(url, 'https://oauth2.googleapis.com/token')
    assert.ok(body.get('code_verifier'))
    return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.x` })
  }
  const fake = fakeAsk()
  server.on(
    'request',
    createHandler({
      ask: async (...args) => {
        if (failNext) throw ((failNext = false), new Error('Claude is down'))
        return fake(...args)
      },
      askWith: (key, model) => {
        ownAsk({})(key, model) // the real checks on what was pasted in
        ownKeysUsed.push([key, model])
        return fake
      },
      storeFor: (user) => db.courses(user.id),
      auth: createAuth({ clientId: 'client', clientSecret: 'shh', secret, baseUrl: base, users: db.users, fetch: google }),
      limits: db.limits({ daily: 3, site: 8 }),
    }),
  )
})
after(async () => {
  server.close()
  await pg.close()
})

async function signIn(id, change = {}, changeState = (s) => s) {
  const start = await fetch(`${base}/api/auth/login`, { redirect: 'manual' })
  const to = new URL(start.headers.get('location'))
  assert.equal(to.searchParams.get('redirect_uri'), `${base}/api/auth/callback`)
  claims = {
    iss: 'https://accounts.google.com',
    aud: 'client',
    sub: id,
    name: id,
    email: `${id}@example.com`,
    nonce: to.searchParams.get('nonce'),
    exp: Date.now() / 1000 + 60,
    ...change,
  }
  const back = await fetch(`${base}/api/auth/callback?code=c&state=${changeState(to.searchParams.get('state'))}`, {
    redirect: 'manual',
    headers: { cookie: start.headers.getSetCookie()[0].split(';')[0] },
  })
  return { to: back.headers.get('location'), cookie: back.headers.getSetCookie().find((c) => c.startsWith('session='))?.split(';')[0] }
}

async function call(cookie, method, path, body, key, model) {
  const headers = { ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json' }), ...(key && { 'x-own-key': key }), ...(model && { 'x-own-model': model }) }
  const res = await fetch(`${base}/api/${path}`, { method, headers, body: body && JSON.stringify(body) })
  return { status: res.status, data: await res.json() }
}

test('nothing works without signing in', async () => {
  assert.deepEqual((await call(null, 'GET', 'me')).data, { login: true, user: null })
  for (const [method, path, body] of [['GET', 'courses'], ['POST', 'courses', { topic: 'Go' }], ['POST', 'quick', { topic: 'Go' }], ['DELETE', 'me']])
    assert.equal((await call(null, method, path, body)).status, 401)
  const forged = createSigner('b'.repeat(32)).sign('session', { id: 'ann' }, 60)
  assert.equal((await call(`session=${forged}`, 'GET', 'courses')).status, 401)
})

test('a sign-in that does not check out is refused', async () => {
  for (const attempt of [signIn('eve', { nonce: 'other' }), signIn('eve', { aud: 'other' }), signIn('eve', { iss: 'https://evil.example' }), signIn('eve', {}, () => 'other')]) {
    const { to, cookie } = await attempt
    assert.equal(to, '/?login=failed')
    assert.equal(cookie, undefined)
  }
})

test('people only see and change their own courses', async () => {
  const ann = (await signIn('ann')).cookie
  const bob = (await signIn('bob')).cookie
  const { data: course } = await call(ann, 'POST', 'courses', { topic: 'Go' })
  assert.equal((await call(ann, 'GET', 'courses')).data.length, 1)
  assert.equal((await call(bob, 'GET', 'courses')).data.length, 0)
  assert.equal((await call(bob, 'GET', `courses/${course.id}`)).status, 404)
  assert.equal((await call(bob, 'POST', `courses/${course.id}/actions`, { type: 'answer', text: 'ok' })).status, 404)
  await call(bob, 'DELETE', `courses/${course.id}`)
  assert.equal((await call(ann, 'GET', `courses/${course.id}`)).status, 200)
})

test('two tabs cannot overwrite each other, and undo still saves', async () => {
  const store = db.courses('ann')
  const [listed] = await store.list()
  const [one, two] = [await store.get(listed.id), await store.get(listed.id)]
  await store.save(one)
  await assert.rejects(store.save(two), { status: 409 })
  const ann = (await signIn('ann')).cookie
  assert.equal((await call(ann, 'POST', `courses/${listed.id}/actions`, { type: 'answer', text: 'ok' })).status, 200)
  assert.equal((await call(ann, 'POST', `courses/${listed.id}/actions`, { type: 'undo' })).data.asked, 0)
})

test('the daily limit holds, and a failed request is not counted', async () => {
  const cy = (await signIn('cy')).cookie
  failNext = true
  assert.equal((await call(cy, 'POST', 'quick', { topic: 'x' })).status, 500)
  assert.equal((await call(cy, 'GET', 'me')).data.used, 0)
  const tries = await Promise.all(Array.from({ length: 5 }, () => call(cy, 'POST', 'quick', { topic: 'x' })))
  assert.deepEqual(tries.map((t) => t.status).sort(), [200, 200, 200, 429, 429])
  await call(cy, 'DELETE', 'me')
  const again = (await signIn('cy')).cookie
  assert.equal((await call(again, 'POST', 'quick', { topic: 'x' })).status, 429)
})

test('the site limit stops everyone', async () => {
  const dee = (await signIn('dee')).cookie
  const statuses = []
  for (let i = 0; i < 3; i++) statuses.push((await call(dee, 'POST', 'quick', { topic: 'x' })).status)
  assert.ok(statuses.includes(429))
  assert.equal((await pg.query("select count from usage where user_id = '*'")).rows[0].count, 8)
})

test('your own API key skips the daily limit, and a bad one is turned away', async () => {
  const eve = (await signIn('eve')).cookie
  // The site limit was used up by the test before, so only an own key gets through now.
  assert.equal((await call(eve, 'POST', 'quick', { topic: 'x' })).status, 429)
  const before = (await call(eve, 'GET', 'me')).data.used
  for (let i = 0; i < 5; i++) assert.equal((await call(eve, 'POST', 'quick', { topic: 'x' }, KEY)).status, 200)
  assert.equal((await call(eve, 'POST', 'courses', { topic: 'Go' }, KEY)).status, 200)
  assert.equal((await call(eve, 'GET', 'me')).data.used, before)
  assert.ok(ownKeysUsed.every(([key]) => key === KEY))
  const bad = await call(eve, 'POST', 'quick', { topic: 'x' }, 'not-a-key')
  assert.equal(bad.status, 400)
  assert.match(bad.data.error, /sk-ant-.*sk-or-/)
  // An OpenRouter key brings its own model along.
  assert.equal((await call(eve, 'POST', 'quick', { topic: 'x' }, OR_KEY, 'some-maker/some-model:free')).status, 200)
  assert.deepEqual(ownKeysUsed.at(-1), [OR_KEY, 'some-maker/some-model:free'])
  assert.equal((await call(eve, 'POST', 'quick', { topic: 'x' }, OR_KEY, 'not a model')).status, 400)
  assert.equal((await call(null, 'POST', 'quick', { topic: 'x' }, KEY)).status, 401) // a key doesn't stand in for signing in
  await call(eve, 'DELETE', 'me')
})

test('deleting an account removes its courses and ends its session', async () => {
  const ann = (await signIn('ann')).cookie
  assert.equal((await call(ann, 'DELETE', 'me')).status, 200)
  assert.equal((await call(ann, 'GET', 'courses')).status, 401)
  assert.equal((await pg.query("select 1 from courses where user_id = 'ann'")).rows.length, 0)
})

test('the hosted app stays shut until every setting is there', () => {
  let status, body
  const res = { writeHead: (s) => (status = s), end: (b) => (body = b) }
  createHosted({ ANTHROPIC_API_KEY: 'x' })({}, res)
  assert.equal(status, 503)
  for (const name of ['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'APP_URL']) assert.ok(body.includes(name))
  createHosted({ DATABASE_URL: 'x', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x', APP_URL: 'https://x.example' })({}, res)
  assert.ok(body.includes('ANTHROPIC_API_KEY or OPENROUTER_API_KEY'))
})
