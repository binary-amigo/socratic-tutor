import { motion } from 'motion/react'
import { cn } from '../lib.js'

const arc = (i, count, gap, r) => {
  const at = (turn) => [50 + r * Math.sin(turn * 2 * Math.PI), 50 - r * Math.cos(turn * 2 * Math.PI)].map((n) => n.toFixed(2)).join(' ')
  return `M ${at((i + gap) / count)} A ${r} ${r} 0 0 1 ${at((i + 1 - gap) / count)}`
}

/** A skill's level as a ring of five segments. */
export function LevelRing({ level, target = 5, className, children }) {
  return (
    <span className={cn('relative grid size-11 shrink-0 place-items-center', className)}>
      <svg viewBox="0 0 100 100" fill="none" strokeWidth="11" strokeLinecap="round" className="absolute inset-0 size-full" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i}>
            <path d={arc(i, 5, 0.12, 43)} className={i < target ? 'stroke-line' : 'stroke-line opacity-45'} />
            <motion.path
              d={arc(i, 5, 0.12, 43)}
              className="stroke-grow"
              initial={false}
              animate={{ pathLength: i < level ? 1 : 0, opacity: i < level ? 1 : 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </g>
        ))}
      </svg>
      <span className="relative text-sm font-semibold tabular-nums">{children ?? level}</span>
    </span>
  )
}

/** Progress through a whole course. */
export function ProgressRing({ percent, className }) {
  return (
    <span className={cn('relative grid size-14 shrink-0 place-items-center', className)}>
      <svg viewBox="0 0 100 100" fill="none" strokeWidth="9" strokeLinecap="round" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="44" className="stroke-line" />
        <motion.circle
          cx="50"
          cy="50"
          r="44"
          className="stroke-grow"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: percent / 100, opacity: percent ? 1 : 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </svg>
      <span className="relative font-semibold tabular-nums">{percent}%</span>
    </span>
  )
}
