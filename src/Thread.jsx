import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp as Up, Check, CircleDashed, History, X } from 'lucide-react'
import { motion } from 'motion/react'
import { Markdown } from './components/Markdown.jsx'
import { Button } from './components/ui/button.jsx'
import { cn } from './lib.js'

const VERDICT = {
  pass: ['Correct', Check, 'bg-grow-soft text-grow'],
  partial: ['Partly there', CircleDashed, 'bg-warn-soft text-warn'],
  fail: ['Not yet', X, 'bg-miss-soft text-miss'],
}
const rise = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } }

const Pill = ({ className, ...props }) => <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium [&_svg]:size-3.5', className)} {...props} />

const Bubble = ({ children }) => (
  <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-raised px-4 py-2.5 break-words whitespace-pre-wrap">{children}</p>
)

function Reply({ turn, skills }) {
  const [label, Icon, tone] = VERDICT[turn.result] ?? []
  return (
    <div className="grid gap-3">
      {(label || turn.reviewed) && (
        <div className="flex flex-wrap gap-2">
          {label && (
            <Pill className={tone}>
              <Icon strokeWidth={2.5} />
              {label}
            </Pill>
          )}
          {turn.changes?.map((c) => (
            <Pill key={c.skill} className={c.to > c.from ? 'bg-grow text-card' : 'bg-miss text-card'}>
              {c.to > c.from ? <Up strokeWidth={2.5} /> : <ArrowDown strokeWidth={2.5} />}
              {skills[c.skill].name} {c.to > c.from ? 'up' : 'down'} to level {c.to}
            </Pill>
          ))}
          {turn.reviewed && (
            <Pill className="bg-raised text-muted">
              <History />
              Surprise review: {skills[turn.skill]?.name}
            </Pill>
          )}
        </div>
      )}
      {turn.say && <Markdown className="leading-relaxed">{turn.say}</Markdown>}
    </div>
  )
}

/** The lesson so far: the last turn, the pending question, and earlier turns on request. */
export default function Thread({ course, sending, busy, children }) {
  const { history, question, intro, skills } = course
  const [showAll, setShowAll] = useState(false)
  const latest = useRef(null)
  const mine = useRef(null)
  const shown = showAll ? history : history.slice(-1)
  const hidden = history.length - shown.length

  useEffect(() => {
    const el = busy ? mine.current : latest.current
    el?.scrollIntoView({ block: busy ? 'nearest' : 'start', behavior: 'smooth' })
  }, [busy, course])

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-7 px-5 pt-6 pb-10" aria-live="polite">
      {history.length > 1 && (
        <Button variant="outline" size="sm" className="self-center text-muted" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          <History />
          {showAll ? 'Hide earlier questions' : `Show ${hidden} earlier question${hidden > 1 ? 's' : ''}`}
        </Button>
      )}
      {shown.map((turn, i) => {
        const last = i === shown.length - 1
        return (
          <article key={hidden + i} className="flex flex-col gap-5">
            <Markdown className="text-muted">{turn.question}</Markdown>
            <Bubble>{turn.answer}</Bubble>
            <div ref={last ? latest : null} className="scroll-mt-6">
              <motion.div {...(last ? rise : { initial: false })}>
                <Reply turn={turn} skills={skills} />
              </motion.div>
            </div>
          </article>
        )
      })}
      {intro && <Markdown className="leading-relaxed">{intro}</Markdown>}
      {question ? (
        <motion.div
          key={question}
          {...rise}
          transition={{ ...rise.transition, delay: history.length ? 0.12 : 0 }}
          className={cn(!sending && 'rounded-[28px] border bg-card p-6 shadow-float sm:p-7', sending && 'text-muted')}
        >
          <Markdown className={sending ? '' : 'text-[21px] leading-[1.4] font-medium tracking-[-0.015em] text-pretty sm:text-2xl sm:leading-[1.38]'}>{question}</Markdown>
        </motion.div>
      ) : (
        !busy && children
      )}
      {sending && <Bubble>{sending}</Bubble>}
      <div ref={mine} role="status" className="scroll-mb-8">
        {busy && (
          <span className="flex items-center gap-1.5 py-2">
            <span className="sr-only">Claude is thinking</span>
            {[0, 1, 2].map((n) => (
              <motion.i key={n} className="size-2.5 rounded-full bg-grow" animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1, 0.8] }} transition={{ duration: 1.1, repeat: Infinity, delay: n * 0.16 }} />
            ))}
          </span>
        )}
      </div>
    </div>
  )
}
