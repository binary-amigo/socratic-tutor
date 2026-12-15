import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, resumeCourse, startCourse, view } from '../server/tutor.js'
import { fakeAsk } from './fake.js'

async function placed(ask) {
  let c = await startCourse(ask, { topic: 'Go concurrency' })
  for (let i = 0; i < 5; i++) c = await act(ask, c, { type: 'answer', text: 'ok' })
  assert.equal(c.phase, 'place')
  return c
}
const taught = async (ask) => act(ask, await placed(ask), { type: 'focus', skill: 1 })
const next = { place: 'focus', next: 'focus', ready: 'final' }

async function finish(ask, c, text = () => 'ok') {
  for (let i = 0; i < 200 && c.phase !== 'done'; i++)
    c = await act(ask, c, { type: next[c.phase] ?? 'answer', skill: c.focus, text: text(c) })
  return c
}

test('a one-off question does not start a course', async () => {
  const ask = fakeAsk()
  assert.equal(await startCourse(ask, { topic: 'what is a mutex?' }), null)
  assert.ok(await startCourse(ask, { topic: 'what is a mutex?', confirmed: true }))
})

test('the diagnostic hides verdicts until it ends', async () => {
  const ask = fakeAsk()
  const c = await act(ask, await startCourse(ask, { topic: 'Go' }), { type: 'answer', text: 'wrong' })
  assert.equal(view(c).history[0].result, null)
})

test('a full course reaches mastery and can go on to 5/5', async () => {
  const ask = fakeAsk()
  let c = await finish(ask, await placed(ask))
  assert.equal(c.phase, 'done')
  assert.ok(c.skills.every((s) => s.level >= 4))
  assert.equal(c.finals.length, 7)
  c = await finish(ask, await act(ask, c, { type: 'raise' }))
  assert.ok(c.phase === 'done' && c.skills.every((s) => s.level === 5))
})

test('the third miss in a row gets an explanation, then a re-test', async () => {
  const log = []
  const ask = fakeAsk(log)
  let c = await taught(ask)
  for (const explained of [false, false, true]) {
    c = await act(ask, c, { type: 'answer', text: 'wrong' })
    assert.equal(log.at(-1).includes('explain it directly'), explained)
  }
  assert.equal(c.told, true)
  assert.equal(c.pending.skill, 1)
})

test('a surprise review is hidden, then costs a level when failed', async () => {
  const ask = fakeAsk()
  let c = await taught(ask)
  for (let i = 0; i < 30 && !c.pending?.review; i++) c = await act(ask, c, { type: next[c.phase] ?? 'answer', skill: c.focus, text: 'ok' })
  assert.ok(c.pending.review)
  assert.ok(!('pending' in view(c)))
  assert.equal(view(c).asking, c.focus)
  const { skill } = c.pending
  const before = c.skills[skill].level
  c = await act(ask, c, { type: 'answer', text: 'clarify' })
  assert.ok(c.pending.review, 'asking for clarification keeps the review going')
  c = await act(ask, c, { type: 'answer', text: 'wrong' })
  assert.equal(c.skills[skill].level, before - 1)
  assert.equal(c.log.at(-1).reviewed, true)
  assert.deepEqual(c.log.at(-1).changes, [{ skill, from: before, to: before - 1 }])
})

test('missing a final question sends that skill back to teaching', async () => {
  const ask = fakeAsk()
  let c = await placed(ask)
  while (c.phase !== 'final') c = await act(ask, c, { type: next[c.phase] ?? 'answer', skill: c.focus, text: 'ok' })
  for (let i = 0; i < 7; i++) c = await act(ask, c, { type: 'answer', text: i === 2 ? 'wrong' : 'ok' })
  assert.equal(c.phase, 'next')
  assert.equal(c.focus, 2)
  assert.equal(c.skills[2].level, 3)
})

test('undo restores the state before the last answer', async () => {
  const ask = fakeAsk()
  const before = await taught(ask)
  const after = await act(ask, before, { type: 'answer', text: 'wrong' })
  const undone = await act(ask, after, { type: 'undo' })
  assert.deepEqual({ ...undone, previous: null }, { ...before, previous: null })
  await assert.rejects(act(ask, undone, { type: 'undo' }), { status: 409 })
})

test('a saved block resumes with the same levels', async () => {
  const ask = fakeAsk()
  const c = await act(ask, await taught(ask), { type: 'answer', text: 'wrong' })
  const back = await resumeCourse(ask, view(c).block)
  assert.deepEqual(back.skills.map((s) => [s.name, s.level]), c.skills.map((s) => [s.name, s.level]))
  assert.deepEqual(back.misconceptions, c.misconceptions)
  assert.equal(back.focus, c.focus)
  await assert.rejects(resumeCourse(ask, 'hello'), { status: 422 })
})
