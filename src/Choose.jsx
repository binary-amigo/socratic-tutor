import { ArrowRight } from 'lucide-react'
import { motion } from 'motion/react'
import { LevelRing, ProgressRing } from './components/LevelRing.jsx'
import { Button } from './components/ui/button.jsx'
import { LEVELS } from './lib.js'

const Panel = ({ title, children, text }) => (
  <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="rounded-[28px] border bg-card p-6 shadow-float sm:p-7">
    <h2 className="text-2xl font-semibold tracking-tight text-balance">{title}</h2>
    {text && <p className="mt-2 leading-relaxed text-muted">{text}</p>}
    {children}
  </motion.section>
)

/** What shows between questions: picking a skill, the final assessment, and mastery. */
export default function Choose({ course, act }) {
  const { phase, skills, focus, target, title, why } = course
  if (phase === 'ready')
    return (
      <Panel title="Time for the final assessment" text={`Every skill is at its target. You get ${skills.length + 1} questions: one for each skill, then one problem that combines them.`}>
        <Button className="mt-5" onClick={() => act({ type: 'final' })}>
          Start the assessment
        </Button>
      </Panel>
    )
  if (phase === 'done') {
    const weakest = skills.filter((s) => s.missed).sort((a, b) => b.missed - a.missed).slice(0, 3)
    return (
      <motion.section initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', bounce: 0.35, duration: 0.8 }} className="flex flex-col items-center rounded-[28px] border bg-card p-8 text-center shadow-float">
        <ProgressRing percent={100} className="size-36 text-3xl tracking-tight" />
        <h2 className="mt-6 text-3xl font-semibold tracking-tight text-balance">You’ve mastered {title}</h2>
        <p className="mt-2 max-w-md leading-relaxed text-muted">
          {weakest.length ? `Worth another look: ${weakest.map((s) => `${s.name} (${s.missed} missed)`).join(', ')}.` : 'No missed answers while teaching.'}
        </p>
        {target < 5 && (
          <Button className="mt-6" onClick={() => act({ type: 'raise' })}>
            Go for 5/5
          </Button>
        )}
      </motion.section>
    )
  }
  const options = skills
    .map((s, i) => ({ ...s, i }))
    .filter((s) => phase === 'place' || s.level < target)
    .sort((a, b) => (b.i === focus) - (a.i === focus))
  return (
    <Panel title={phase === 'place' ? 'Pick where to start' : 'What’s next?'} text={phase === 'place' ? why : ''}>
      <ul className="-mx-3 mt-4 grid gap-1">
        {options.map((s) => (
          <li key={s.i}>
            <button onClick={() => act({ type: 'focus', skill: s.i })} className="group flex w-full items-center gap-4 rounded-2xl p-3 text-left transition-colors hover:bg-raised">
              <LevelRing level={s.level} target={target} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{s.name}</span>
                <span className="block text-sm text-muted">{LEVELS[s.level]}</span>
              </span>
              {s.i === focus && <span className="rounded-full bg-grow-soft px-2.5 py-0.5 text-[13px] font-medium text-grow">Suggested</span>}
              <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
