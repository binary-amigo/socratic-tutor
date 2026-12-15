import { useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import Markdown from './Markdown.jsx'
import SkillPanel from './SkillPanel.jsx'
import Temple from './Temple.jsx'
import { useTask } from './useTask.js'

const VERDICT = { pass: 'Correct.', partial: 'Partly there.', fail: 'Not yet.' }
const TYPED = { harder: 'harder', easier: 'easier', 'just tell me': 'tell', 'show progress': 'map', 'save state': 'block' }

export default function Course({ initial, onBack }) {
  const [course, setCourse] = useState(initial)
  const [answer, setAnswer] = useState('')
  const [picked, setPicked] = useState(null)
  const [panel, setPanel] = useState(null) // 'map' | 'block'
  const { busy, error, run, retry } = useTask()
  const top = useRef(null)
  const mounted = useRef(false)

  const { phase, skills, question, feedback } = course
  const total = skills.length + 1
  const commands = [
    ['diagnostic', 'teach'].includes(phase) && ['harder', 'Harder'],
    ['diagnostic', 'teach'].includes(phase) && ['easier', 'Easier'],
    phase === 'teach' && ['tell', 'Just tell me'],
    ['map', 'Show progress'],
    ['block', 'Save state'],
  ].filter(Boolean)

  // After each turn, bring the new feedback and question into view, or the finished temple.
  useEffect(() => {
    if (mounted.current && phase === 'done') window.scrollTo(0, 0)
    else if (mounted.current) top.current.scrollIntoView({ block: 'nearest' })
    mounted.current = true
  }, [course])

  const act = (body) =>
    run(async () => {
      const next = await api.act(course.id, body)
      setCourse(next)
      setPicked(null)
      if (body.type === 'answer') setAnswer('')
      if (body.type === 'undo') setAnswer(course.history.at(-1)?.answer ?? '')
    })

  const command = (name) => (name === 'map' || name === 'block' ? setPanel(panel === name ? null : name) : act({ type: name }))

  const submit = (e) => {
    e.preventDefault()
    const typed = TYPED[answer.trim().toLowerCase()]
    if (typed && commands.some(([name]) => name === typed)) {
      setAnswer('')
      return command(typed)
    }
    if (answer.trim()) act({ type: 'answer', text: answer })
  }

  return (
    <main>
      <section className="stage">
        <div className="in">
          <div className="bar">
            <b>{course.title}</b>
            <button onClick={onBack}>All courses</button>
          </div>
          <Temple course={course} fresh={feedback?.changes.filter((c) => c.to > c.from).map((c) => c.skill)} onPick={setPicked} />
          <p className="now">
            {{ diagnostic: 'Placing your starting levels', final: 'Final assessment' }[phase] ??
              `${skills[course.focus].name}, ${skills[course.focus].level}/5`}
          </p>
        </div>
      </section>
      <div className="in work">
        <div ref={top}>
          <div className="say" aria-live="polite">
            {feedback && <Feedback feedback={feedback} skills={skills} />}
          </div>
          {phase === 'diagnostic' && <p className="soft small">Diagnostic, question {course.asked + 1} of 3 to 5</p>}
          {phase === 'final' && (
            <p className="soft small">
              Final assessment, question {course.asked + 1} of {total}
            </p>
          )}
          {question ? (
            <>
              <div className="question">
                <Markdown>{question}</Markdown>
              </div>
              <form onSubmit={submit}>
                <textarea
                  rows={4}
                  aria-label="Your answer"
                  placeholder="Reason it out in your own words"
                  value={answer}
                  readOnly={busy}
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && submit(e)}
                />
                <div className="row">
                  <button className="go" disabled={busy}>
                    Answer
                  </button>
                  <span className="soft small">Ctrl or ⌘ + Enter also sends</span>
                </div>
              </form>
            </>
          ) : (
            <Choose course={course} busy={busy} act={act} total={total} />
          )}
          <p role="status" className="soft">
            {busy && 'Claude is thinking…'}
          </p>
          {error && (
            <div className="error" role="alert">
              <p>{error}</p>
              <button onClick={retry}>Try again</button>
            </div>
          )}
          <div className="row commands">
            {commands.map(([name, label]) => (
              <button key={name} disabled={busy} aria-expanded={name === 'map' || name === 'block' ? panel === name : undefined} onClick={() => command(name)}>
                {label}
              </button>
            ))}
            <button disabled={busy || !course.canUndo} onClick={() => act({ type: 'undo' })}>
              Undo last answer
            </button>
          </div>
          {panel === 'map' && (
            <>
              <h2>Skill map</h2>
              <pre>{course.map}</pre>
            </>
          )}
          {panel === 'block' && <SavedState block={course.block} />}
          {course.history.length > 0 && <History course={course} />}
        </div>
        <SkillPanel course={course} index={picked ?? course.asking} busy={busy} onWork={(skill) => act({ type: 'focus', skill })} />
      </div>
    </main>
  )
}

function Feedback({ feedback, skills }) {
  return (
    <>
      {feedback.reviewed != null && <p className="soft">That was a surprise review of {skills[feedback.reviewed].name}.</p>}
      {feedback.result && <b className={`verdict ${feedback.result}`}>{VERDICT[feedback.result]} </b>}
      <Markdown>{feedback.say}</Markdown>
      {feedback.changes.map((c) => (
        <p key={c.skill} className="change">
          {skills[c.skill].name} {c.to > c.from ? 'rose' : 'dropped'} from {c.from} to {c.to}.
        </p>
      ))}
    </>
  )
}

function Choose({ course, busy, act, total }) {
  const { phase, skills, focus, target } = course
  if (phase === 'ready')
    return (
      <>
        <p className="question">Every skill is at its target. Time for the final assessment.</p>
        <p>It has {total} questions: one for each skill, then one problem that combines them.</p>
        <div className="row choice">
          <button className="go" disabled={busy} onClick={() => act({ type: 'final' })}>
            Start the assessment
          </button>
        </div>
      </>
    )
  if (phase === 'done') {
    const weakest = skills.filter((s) => s.missed).sort((a, b) => b.missed - a.missed).slice(0, 3)
    return (
      <>
        <p className="question">You’ve mastered {course.title}</p>
        <p>
          {weakest.length
            ? `Weakest areas, by missed answers: ${weakest.map((s) => `${s.name} (${s.missed})`).join(', ')}.`
            : 'No missed answers while teaching.'}
        </p>
        {target < 5 && (
          <div className="row choice">
            <button className="go" disabled={busy} onClick={() => act({ type: 'raise' })}>
              Go for 5/5
            </button>
          </div>
        )}
      </>
    )
  }
  const options = skills
    .map((s, i) => ({ ...s, i }))
    .filter((s) => phase === 'place' || s.level < target)
    .sort((a, b) => (b.i === focus) - (a.i === focus))
  return (
    <>
      <p className="question">{phase === 'place' ? 'Pick where to start' : 'Choose what to work on next'}</p>
      {phase === 'place' && <p>{course.why}</p>}
      <div className="row choice">
        {options.map((s) => (
          <button key={s.i} className={s.i === focus ? 'go' : ''} disabled={busy} onClick={() => act({ type: 'focus', skill: s.i })}>
            {s.i === focus && 'Start with '}
            {s.name}, {s.level}/5
          </button>
        ))}
      </div>
    </>
  )
}

function SavedState({ block }) {
  const [label, setLabel] = useState('Copy block')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(block)
      setLabel('Copied')
    } catch {
      setLabel('Couldn’t copy, select it instead')
    }
    setTimeout(() => setLabel('Copy block'), 2000)
  }
  return (
    <>
      <h2>Saved state</h2>
      <p className="soft small">Paste this into a new chat with the skill, or back into this app, to continue.</p>
      <pre tabIndex={0}>{block}</pre>
      <button onClick={copy}>{label}</button>
    </>
  )
}

function History({ course }) {
  return (
    <details>
      <summary>Earlier questions ({course.history.length})</summary>
      {[...course.history].reverse().map((h, i) => (
        <div className="log" key={course.history.length - i}>
          <b>
            <Markdown>{h.question}</Markdown>
          </b>
          <p className="text">{h.answer}</p>
          <div className="soft">
            {h.result && `${VERDICT[h.result]} `}
            <Markdown>{h.say}</Markdown>
          </div>
        </div>
      ))}
    </details>
  )
}
