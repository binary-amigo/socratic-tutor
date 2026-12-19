import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createOpenRouterAsk, readJson } from '../server/openrouter.js'
import { siteAsk } from '../server/providers.js'
import { QUICK } from '../server/schemas.js'

const reply = (content, status = 200) => async () => Response.json(status === 200 ? { choices: [{ message: { content } }] } : { error: { code: status, message: 'nope' } }, { status })

test('the request asks for the schema, and only from providers that can follow it', async () => {
  let sent
  const fetch = async (url, init) => {
    sent = { url, headers: init.headers, body: JSON.parse(init.body) }
    return reply('{"answer":"hi"}')()
  }
  const ask = createOpenRouterAsk({ apiKey: 'sk-or-x', model: 'maker/model', referer: 'https://site.example', fetch })
  assert.deepEqual(await ask('Hello', QUICK), { answer: 'hi' })
  assert.equal(sent.url, 'https://openrouter.ai/api/v1/chat/completions')
  assert.equal(sent.headers.authorization, 'Bearer sk-or-x')
  assert.equal(sent.headers['HTTP-Referer'], 'https://site.example')
  assert.equal(sent.body.model, 'maker/model')
  assert.equal(sent.body.messages[0].role, 'system')
  assert.deepEqual(sent.body.response_format.json_schema.schema, QUICK)
  assert.equal(sent.body.provider.require_parameters, true)
})

test('JSON wrapped in a fence or a sentence still reads', () => {
  assert.deepEqual(readJson('```json\n{"a":1}\n```'), { a: 1 })
  assert.deepEqual(readJson('Sure! {"a":{"b":2}} Hope that helps.'), { a: { b: 2 } })
  assert.throws(() => readJson('no json here'))
})

test('errors say whose key and what to do', async () => {
  const mine = (status) => createOpenRouterAsk({ apiKey: 'k', own: true, fetch: reply('', status) })('x', QUICK)
  await assert.rejects(mine(401), { status: 400, message: /your OpenRouter key/ })
  await assert.rejects(mine(402), { status: 400, message: /Your OpenRouter account is out of credits/ })
  await assert.rejects(mine(429), { status: 429 })
  await assert.rejects(mine(404), { status: 400, message: /Pick another/ })
  await assert.rejects(createOpenRouterAsk({ apiKey: 'k', fetch: reply('not json') })('x', QUICK), { status: 502 })
})

test('OPENROUTER_API_KEY wins over ANTHROPIC_API_KEY for the site', async () => {
  const realFetch = globalThis.fetch
  let used
  globalThis.fetch = async (url, init) => ((used = JSON.parse(init.body).model), reply('{"answer":"ok"}')())
  try {
    await siteAsk({ OPENROUTER_API_KEY: 'sk-or-x', ANTHROPIC_API_KEY: 'sk-ant-x', OPENROUTER_MODEL: 'maker/chosen' })('x', QUICK)
    assert.equal(used, 'maker/chosen')
    await siteAsk({ OPENROUTER_API_KEY: 'sk-or-x' })('x', QUICK)
    assert.equal(used, 'openrouter/free')
  } finally {
    globalThis.fetch = realFetch
  }
})
