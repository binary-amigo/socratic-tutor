import { percent } from './levels.js'

const LEVELS = ['unaware', 'heard of it', 'can follow along', 'can do with help', 'can do independently', 'can teach it']
const oneLine = (s) => s.replace(/\s+/g, ' ').trim()
const bar = (n, total) => '█'.repeat(n) + '░'.repeat(total - n)

/** The ASCII skill map from the skill. */
export function skillMap(course) {
  const width = Math.min(26, Math.max(...course.skills.map((s) => s.name.length)))
  const rule = '-'.repeat(width + 42)
  const pct = percent(course)
  const rows = course.skills.map((s, i) => {
    const note = i === course.focus && course.phase !== 'done' ? '<- current focus' : LEVELS[s.level]
    return `${s.name.slice(0, width).padEnd(width)}  [${bar(s.level * 2, 10)}]  ${s.level}/5  ${note}`
  })
  return [`Topic: ${course.title}   overall: ${bar(Math.round(pct / 10), 10)} ${pct}%`, rule, ...rows, rule].join('\n')
}

/** The "save state" block. It also works pasted into a chat that has the skill. */
export function saveBlock(course) {
  const covered = course.log.slice(-12).map((l) => `- ${course.skills[l.skill]?.name ?? 'Combined'}: ${oneLine(l.question).slice(0, 110)} (${l.result ?? 'not graded'})`)
  return [
    'resume from:',
    `Topic: ${oneLine(course.topic)}`,
    `Target: ${course.target}/5`,
    `Focus: ${course.skills[course.focus].name}`,
    'Skills:',
    ...course.skills.map((s) => `- ${s.name} | ${s.level}/5 | ${s.about}`),
    'Misconceptions:',
    ...(course.misconceptions.length ? course.misconceptions.map((m) => `- ${m}`) : ['- none noted']),
    'Covered:',
    ...(covered.length ? covered : ['- nothing yet']),
  ].join('\n')
}

/** Reads a block written by saveBlock. Returns null for anything else. */
export function parseBlock(text) {
  const t = text.replace(/\r\n/g, '\n')
  const field = (name) => t.match(new RegExp(`^\\s*${name}:[ \\t]*(.+)$`, 'mi'))?.[1].trim()
  const skills = [...t.matchAll(/^- (.+?) \| (\d)\/5 \| ?(.*)$/gm)].map((m) => ({ name: m[1], level: Number(m[2]), about: m[3] }))
  if (!field('Topic') || !skills.length) return null
  const wrong = (t.split(/^Misconceptions:$/m)[1] ?? '').split(/^Covered:$/m)[0].match(/^- .+$/gm) ?? []
  return {
    topic: field('Topic'),
    target: parseInt(field('Target')) || 4,
    focus: field('Focus') ?? '',
    skills,
    misconceptions: wrong.map((m) => m.slice(2)).filter((m) => m !== 'none noted'),
  }
}
