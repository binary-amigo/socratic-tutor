import { useEffect, useState } from 'react'
import { api } from './api.js'
import Markdown from './Markdown.jsx'
import Temple from './Temple.jsx'
import { useTask } from './useTask.js'

const IDEAS = ['Go goroutines and channels', 'SQL window functions', 'Conditional probability']
const EXAMPLE = { phase: 'teach', focus: 3, target: 4, percent: 70, skills: [4, 4, 3, 2, 1].map((level) => ({ name: '', level })) }

function status({ phase, focus, percent }) {
  const at = { done: 'Mastered', diagnostic: 'In the diagnostic', final: 'In the final assessment', ready: 'Ready for the final assessment' }
  return `${at[phase] ?? `Working on ${focus}`}, ${percent}% built`
}

export default function Home({ onOpen }) {
  const [form, setForm] = useState({ topic: '', known: '', target: 4 })
  const [oneoff, setOneoff] = useState(false)
  const [quick, setQuick] = useState('')
  const start = useTask()
  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value })
    setOneoff(false)
  }

  const begin = (confirmed) =>
    start.run(async () => {
      setOneoff(false)
      const course = await api.start({ ...form, target: Number(form.target), confirmed })
      if (course.oneoff) setOneoff(true)
      else onOpen(course)
    })
  const answerQuickly = () =>
    start.run(async () => {
      setOneoff(false)
      setQuick((await api.quick(form.topic)).answer)
    })

  return (
    <main>
      <section className="stage">
        <div className="in">
          <div className="bar">
            <b>Socratic tutor</b>
          </div>
          <div className="hero">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                begin(false)
              }}
            >
              <h1>What do you want to master?</h1>
              <p>You get questions, one at a time, until you can teach it yourself. A level only goes up when your answers earn it.</p>
              <label>
                Topic
                <input required maxLength={300} autoComplete="off" value={form.topic} onChange={set('topic')} />
              </label>
              <div className="row ideas">
                {IDEAS.map((topic) => (
                  <button key={topic} type="button" onClick={() => set('topic')({ target: { value: topic } })}>
                    {topic}
                  </button>
                ))}
              </div>
              <div className="two">
                <label>
                  What you already know (optional)
                  <input maxLength={400} autoComplete="off" value={form.known} onChange={set('known')} />
                </label>
                <label>
                  Finish at
                  <select value={form.target} onChange={set('target')}>
                    <option value={4}>4/5, works unaided</option>
                    <option value={5}>5/5, can teach it</option>
                  </select>
                </label>
              </div>
              <div className="row">
                <button className="go" disabled={start.busy}>
                  Start the diagnostic
                </button>
                <span role="status">{start.busy ? 'Claude is thinking…' : start.error}</span>
              </div>
              {oneoff && (
                <div>
                  <p>That sounds like a one-off question. Do you want a quick answer, or to be taught it properly?</p>
                  <div className="row choice">
                    <button type="button" onClick={answerQuickly}>
                      Quick answer
                    </button>
                    <button type="button" onClick={() => begin(true)}>
                      Teach me properly
                    </button>
                  </div>
                </div>
              )}
            </form>
            <Temple course={EXAMPLE} />
          </div>
        </div>
      </section>
      <section className="in saved">
        {quick && (
          <div className="quick">
            <h2>Quick answer</h2>
            <Markdown>{quick}</Markdown>
          </div>
        )}
        <Courses onOpen={onOpen} />
        <Resume onOpen={onOpen} />
      </section>
    </main>
  )
}

function Courses({ onOpen }) {
  const [courses, setCourses] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [loadError, setLoadError] = useState('')
  const task = useTask()

  useEffect(() => {
    const stop = new AbortController()
    api.list(stop.signal).then(setCourses, (e) => e.name !== 'AbortError' && setLoadError(e.message))
    return () => stop.abort()
  }, [])

  const remove = (id) => {
    if (deleting !== id) return setDeleting(id)
    task.run(async () => {
      await api.remove(id)
      setDeleting(null)
      setCourses((all) => all.filter((c) => c.id !== id))
    })
  }

  return (
    <>
      <h2>Your courses</h2>
      {(task.error || loadError) && <p role="alert">{task.error || loadError}</p>}
      {!courses && !loadError && <p className="soft empty">Loading your courses…</p>}
      {courses?.length === 0 && <p className="soft empty">No courses yet. Type a topic above and the first question arrives in a moment.</p>}
      {courses?.map((c) => (
        <div className="course" key={c.id}>
          <button className="open" onClick={() => task.run(async () => onOpen(await api.open(c.id)))}>
            {c.title}
            <small>{status(c)}</small>
          </button>
          <div className="meter">
            <i style={{ width: `${c.percent}%` }} />
          </div>
          <button onClick={() => remove(c.id)} onBlur={() => setDeleting(null)}>
            {deleting === c.id ? 'Delete for good?' : 'Delete'}
          </button>
        </div>
      ))}
    </>
  )
}

function Resume({ onOpen }) {
  const [text, setText] = useState('')
  const task = useTask()
  return (
    <details>
      <summary>Resume from a saved state block</summary>
      <form
        className="resume"
        onSubmit={(e) => {
          e.preventDefault()
          task.run(async () => onOpen(await api.resume(text)))
        }}
      >
        <label>
          <span className="small soft">Paste a block from this app, or one the skill gave you in a chat.</span>
          <textarea required rows={7} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="row">
          <button disabled={task.busy}>Resume course</button>
          <span role="status">{task.busy ? 'Reading the block…' : task.error}</span>
        </div>
      </form>
    </details>
  )
}
