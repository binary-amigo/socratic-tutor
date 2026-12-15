// The skill's "levels are earned" rules, enforced in code rather than left to the model.

export const newEvidence = () => ({ pass: 0, recall: 0, edge: 0, teach: 0 })

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(n)) || 0))

/**
 * Applies one graded answer to a skill and returns its level change, or null.
 * Going up takes two passed checks, at least one from recall. Level 5 also takes
 * an edge case and a teachable explanation. Failing a surprise review costs a level.
 */
export function applyCheck(skill, check, { review = false, told = false } = {}) {
  const from = skill.level
  if (check.result === 'pass') {
    const ev = skill.evidence
    skill.fails = 0
    ev.pass++
    if (check.unprompted && !told) ev.recall++
    if (check.edge) ev.edge++
    if (check.teach) ev.teach++
    const earned = ev.pass >= 2 && ev.recall >= 1
    if (from === 4 && earned && ev.edge && ev.teach) skill.level = 5
    if (from < 4 && earned) skill.level = clamp(Math.min(Math.max(from + 1, check.level), from + 2), 0, 4)
    if (skill.level !== from) skill.evidence = newEvidence()
  } else {
    skill.fails++
    if (check.result === 'fail') {
      skill.missed++
      skill.evidence = newEvidence()
      if (review && from > 0) skill.level--
    }
  }
  return skill.level === from ? null : { from, to: skill.level }
}

export const unfinished = (course) => course.skills.flatMap((s, i) => (s.level < course.target ? [i] : []))

/** Every fourth turn, the least recently tested skill that has something to lose. */
export function reviewDue(course) {
  if (course.turn % 4) return null
  const due = course.skills
    .map((s, i) => ({ i, level: s.level, seen: s.seen }))
    .filter((s) => s.i !== course.focus && s.level >= 2)
    .sort((a, b) => a.seen - b.seen)[0]
  return due ? due.i : null
}

export const percent = (course) =>
  Math.round((100 * course.skills.reduce((sum, s) => sum + Math.min(s.level, course.target), 0)) / (course.skills.length * course.target))
