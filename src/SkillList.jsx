import { Check, TriangleAlert } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { LevelRing } from './components/LevelRing.jsx'
import { Button } from './components/ui/button.jsx'
import { cn, LEVELS } from './lib.js'

const Need = ({ done, children }) => (
  <li className={cn('flex items-center gap-2.5', !done && 'text-muted')}>
    <span className={cn('grid size-4.5 place-items-center rounded-full border', done && 'border-grow bg-grow text-card')}>{done && <Check className="size-3" strokeWidth={3} />}</span>
    {children}
    <span className="sr-only">{done ? '(done)' : '(not yet)'}</span>
  </li>
)

export default function SkillList({ course, open, onOpen, busy, onWork }) {
  const { phase, skills, focus, target, percent, misconceptions } = course
  const canWork = !['diagnostic', 'final'].includes(phase)
  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="px-2">
        <div className="flex items-baseline justify-between">
          <span className="text-muted">Course progress</span>
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{percent}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised">
          <motion.div className="h-full rounded-full bg-grow" initial={false} animate={{ width: `${percent}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
        </div>
      </div>
      <ul className="grid gap-1">
        {skills.map((s, i) => {
          const expanded = open === i
          const ev = s.evidence
          return (
            <li key={i} className={cn('rounded-2xl transition-colors', expanded && 'bg-canvas')}>
              <button aria-expanded={expanded} onClick={() => onOpen(expanded ? null : i)} className={cn('flex w-full items-center gap-3 rounded-2xl p-2 text-left', !expanded && 'hover:bg-raised')}>
                <LevelRing level={s.level} target={target} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.name}</span>
                  <span className="block text-sm text-muted">{phase === 'diagnostic' ? 'Not placed yet' : LEVELS[s.level]}</span>
                </span>
                {i === focus && ['teach', 'next'].includes(phase) && <span className="rounded-full bg-grow-soft px-2.5 py-0.5 text-[13px] font-medium text-grow">Now</span>}
              </button>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                    <div className="grid justify-items-start gap-3 px-3 pt-1 pb-4 text-[15px]">
                      <p className="text-muted">{s.about}</p>
                      {phase !== 'diagnostic' && s.level < 5 && (
                        <>
                          <p className="font-medium">To reach level {s.level + 1}</p>
                          <ul className="grid gap-2">
                            <Need done={ev.pass >= 1}>Pass one question</Need>
                            <Need done={ev.pass >= 2}>Pass a second one</Need>
                            <Need done={ev.recall >= 1}>Answer one from recall</Need>
                            {s.level === 4 && <Need done={ev.edge >= 1}>Handle an edge case</Need>}
                            {s.level === 4 && <Need done={ev.teach >= 1}>Explain it well enough to teach</Need>}
                          </ul>
                        </>
                      )}
                      {canWork && (phase !== 'teach' || i !== focus) && (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => onWork(i)}>
                          Work on this
                        </Button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
      {misconceptions.length > 0 && (
        <section className="px-2">
          <h2 className="font-medium">Misconceptions to fix</h2>
          <ul className="mt-2 grid gap-2 text-[15px] text-muted">
            {misconceptions.slice(-5).reverse().map((m) => (
              <li key={m} className="flex gap-2.5">
                <TriangleAlert className="mt-1 size-4 shrink-0 text-warn" />
                {m}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
