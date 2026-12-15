import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCheck, newEvidence, reviewDue } from '../server/levels.js'

const skill = (level) => ({ level, evidence: newEvidence(), fails: 0, missed: 0, seen: 0 })
const pass = { result: 'pass', unprompted: true, edge: false, teach: false, level: 0 }

test('one passed answer is never enough to go up', () => {
  const s = skill(2)
  assert.equal(applyCheck(s, { ...pass, level: 5 }), null)
  assert.deepEqual(applyCheck(s, pass), { from: 2, to: 3 })
})

test('two passes without recall do not count', () => {
  const s = skill(2)
  applyCheck(s, { ...pass, unprompted: false })
  assert.equal(applyCheck(s, pass, { told: true }), null)
  assert.deepEqual(applyCheck(s, pass), { from: 2, to: 3 })
})

test('a level rises by two at most', () => {
  const s = skill(0)
  applyCheck(s, { ...pass, level: 5 })
  assert.deepEqual(applyCheck(s, { ...pass, level: 5 }), { from: 0, to: 2 })
})

test('level 5 needs an edge case and a teachable explanation', () => {
  const s = skill(4)
  for (let i = 0; i < 3; i++) assert.equal(applyCheck(s, pass), null)
  applyCheck(s, { ...pass, edge: true })
  assert.deepEqual(applyCheck(s, { ...pass, teach: true }), { from: 4, to: 5 })
})

test('a miss wipes the evidence, and costs a level only in a review', () => {
  const s = skill(3)
  applyCheck(s, pass)
  assert.equal(applyCheck(s, { ...pass, result: 'fail' }), null)
  assert.equal(s.evidence.pass, 0)
  assert.deepEqual(applyCheck(s, { ...pass, result: 'fail' }, { review: true }), { from: 3, to: 2 })
})

test('reviews pick the least recently tested earlier skill', () => {
  const skills = [{ level: 3, seen: 5 }, { level: 3, seen: 2 }, { level: 1, seen: 0 }, { level: 2, seen: 0 }]
  assert.equal(reviewDue({ turn: 8, focus: 3, skills }), 1)
  assert.equal(reviewDue({ turn: 9, focus: 3, skills }), null)
})
