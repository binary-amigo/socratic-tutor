/** The skill map as a temple: one column per subskill, one drum per level. */
export default function Temple({ course, fresh = [], onPick }) {
  const { skills, target, phase, percent } = course
  const focus = phase === 'diagnostic' || phase === 'final' ? -1 : course.focus
  return (
    <div className={phase === 'done' ? 'temple done' : 'temple'} aria-hidden={onPick ? undefined : true}>
      <div className="roof">{percent}%</div>
      <div className="beam" />
      <div className="cols">
        {skills.map((s, i) => (
          <button
            key={i}
            type="button"
            className={[i === focus && 'focus', s.level >= target && 'full'].filter(Boolean).join(' ')}
            aria-label={`${s.name}, level ${s.level} of 5`}
            tabIndex={onPick ? undefined : -1}
            onClick={() => onPick?.(i)}
          >
            {Array.from({ length: target }, (_, n) => {
              const on = n < s.level
              const isNew = on && n === s.level - 1 && fresh.includes(i)
              return <i key={`${n}${on}`} className={on ? (isNew ? 'on new' : 'on') : ''} />
            })}
            <i className="top" />
          </button>
        ))}
      </div>
      <div className="base" />
      <div className="base" />
      {onPick && (
        <div className="names" aria-hidden="true">
          {skills.map((s, i) => (
            <span key={i} className={i === focus ? 'focus' : ''}>
              {s.name}
              <br />
              {s.level}/5
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
