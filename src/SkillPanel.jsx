const LEVELS = ['unaware', 'heard of it', 'can follow along', 'can do with help', 'can do independently', 'can teach it']

const Check = ({ done, children }) => (
  <li className={done ? 'check done' : 'check'}>
    {children}
    <span className="hidden">{done ? ' (done)' : ' (not yet)'}</span>
  </li>
)

export default function SkillPanel({ course, index, busy, onWork }) {
  const { phase, focus, misconceptions } = course
  const i = index < course.skills.length ? index : focus // the last final question covers every skill
  const s = course.skills[i]
  const ev = s.evidence
  const canWork = !['diagnostic', 'final'].includes(phase) && (phase !== 'teach' || i !== focus)
  return (
    <aside>
      <section>
        <h2>{s.name}</h2>
        <p className="soft">{s.about}</p>
        {phase === 'diagnostic' ? (
          <p className="small soft">Levels are set when the diagnostic ends.</p>
        ) : (
          <>
            <p>
              <b>{s.level}/5</b>, {LEVELS[s.level]}
            </p>
            {s.level < 5 && (
              <>
                <h3>To reach level {s.level + 1}</h3>
                <ul className="checks">
                  <Check done={ev.pass >= 1}>One answer passed</Check>
                  <Check done={ev.pass >= 2}>A second, separate one passed</Check>
                  <Check done={ev.recall >= 1}>At least one from recall</Check>
                  {s.level === 4 && <Check done={ev.edge >= 1}>An edge case handled</Check>}
                  {s.level === 4 && <Check done={ev.teach >= 1}>Explained well enough to teach</Check>}
                </ul>
              </>
            )}
          </>
        )}
        {canWork && (
          <button disabled={busy} onClick={() => onWork(i)}>
            Work on this
          </button>
        )}
      </section>
      <section>
        <h2>Misconceptions</h2>
        {misconceptions.length ? (
          <ul>
            {misconceptions.slice(-5).reverse().map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        ) : (
          <p className="soft">None caught yet. Wrong beliefs that show up in your answers are listed here.</p>
        )}
      </section>
    </aside>
  )
}
