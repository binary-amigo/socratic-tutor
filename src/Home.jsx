import { useEffect, useRef, useState } from 'react'
import Account, { signIn, takeDraft } from './Account.jsx'
import { ArrowUp, ClipboardPaste, LoaderCircle, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { api } from './api.js'
import { LevelRing, ProgressRing } from './components/LevelRing.jsx'
import { Markdown } from './components/Markdown.jsx'
import { Button } from './components/ui/button.jsx'
import { Dialog } from './components/ui/dialog.jsx'
import { Menu, MenuItem } from './components/ui/menu.jsx'
import { Segmented } from './components/ui/segmented.jsx'
import { useTask } from './useTask.js'

const IDEAS = ['Go goroutines and channels', 'SQL window functions', 'Conditional probability', 'How TCP handles loss']
const GOALS = [
  ['4', 'Use it unaided'],
  ['5', 'Teach it'],
]

export default function Home({ me, problem, onOpen, onSignedOut }) {
  const [resuming, setResuming] = useState(false)
  const allowed = Boolean(me && (!me.login || me.user))
  const signedOut = Boolean(me?.login && !me.user)
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <Rings />
      <div className="relative mx-auto flex max-w-5xl flex-col px-5">
        <header className="flex h-16 items-center justify-between">
          <span className="flex items-center gap-2.5 font-semibold tracking-tight">
            <LevelRing level={3} className="size-6">
              {' '}
            </LevelRing>
            Socratic tutor
          </span>
          <div className="flex items-center gap-1">
            {allowed && (
              <Button variant="ghost" size="sm" onClick={() => setResuming(true)}>
                <ClipboardPaste />
                Resume
              </Button>
            )}
            {me?.login && <Account me={me} onSignedOut={onSignedOut} />}
          </div>
        </header>
        <main>
          {problem && (
            <p role="alert" className="mx-auto mt-4 max-w-2xl rounded-2xl bg-miss-soft px-4 py-3 text-miss">
              {problem}
            </p>
          )}
          <Start signedOut={signedOut} onOpen={onOpen} />
          {allowed && <Courses onOpen={onOpen} />}
        </main>
        <footer className="mt-auto py-10 text-sm text-muted">
          Runs the{' '}
          <a className="underline underline-offset-4" href="https://github.com/janestreet/agent_skills">
            socratic-tutor skill
          </a>{' '}
          that Jane Street published under the MIT license. This app is independent and not made by Jane Street.
          {me?.login && ' Signing in saves your name, email and courses. What you type is sent to Claude, made by Anthropic, to run your lessons.'}
        </footer>
      </div>
      <Resume open={resuming} onOpenChange={setResuming} onOpen={onOpen} />
    </div>
  )
}

/** The level ring, large, behind the hero. */
function Rings() {
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[640px] overflow-hidden [mask-image:linear-gradient(#000_35%,transparent)]">
      {[560, 860, 1180].map((size, i) => (
        <motion.div
          key={size}
          className="absolute top-[290px] left-1/2"
          style={{ width: size, height: size, x: '-50%', y: '-50%' }}
          initial={{ opacity: 0, scale: 0.92, rotate: -30 }}
          animate={{ opacity: 1, scale: 1, rotate: 20 * i }}
          transition={{ duration: 1.2, delay: i * 0.1, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <svg viewBox="0 0 200 200" fill="none" className="size-full" strokeLinecap="round">
            {[0, 1, 2, 3, 4].map((n) => (
              <circle
                key={n}
                cx="100"
                cy="100"
                r="98"
                pathLength="100"
                strokeWidth="1.6"
                strokeDasharray="16 84"
                strokeDashoffset={-20 * n}
                className={n < 3 - i ? 'stroke-grow' : 'stroke-line'}
              />
            ))}
          </svg>
        </motion.div>
      ))}
    </div>
  )
}

function Start({ signedOut, onOpen }) {
  const [topic, setTopic] = useState(takeDraft)
  const [known, setKnown] = useState('')
  const [showKnown, setShowKnown] = useState(false)
  const [target, setTarget] = useState('4')
  const [oneoff, setOneoff] = useState(false)
  const [quick, setQuick] = useState('')
  const input = useRef(null)
  const { busy, error, run } = useTask()

  const begin = (confirmed) =>
    run(async () => {
      setOneoff(false)
      setQuick('')
      const course = await api.start({ topic, known, target: Number(target), confirmed })
      if (course.oneoff) setOneoff(true)
      else onOpen(course)
    })

  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center pt-[clamp(48px,11vh,120px)] pb-20 text-center">
      <h1 className="text-[clamp(38px,7vw,64px)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance">What do you want to master?</h1>
      <p className="mt-4 max-w-md text-[17px] leading-relaxed text-pretty text-muted">
        One question at a time, until you could teach it. Levels only go up when your answers earn it.
      </p>
      <form
        className="mt-9 w-full rounded-[28px] border bg-card p-3 text-left shadow-float transition-colors focus-within:border-grow"
        onSubmit={(e) => {
          e.preventDefault()
          if (!topic.trim()) return
          if (signedOut) signIn(topic)
          else begin(false)
        }}
      >
        <input
          ref={input}
          aria-label="Topic"
          maxLength={300}
          autoComplete="off"
          placeholder="Type any topic"
          value={topic}
          readOnly={busy}
          onChange={(e) => {
            setTopic(e.target.value)
            setOneoff(false)
          }}
          className="h-14 w-full bg-transparent px-3 text-xl outline-none placeholder:text-muted"
        />
        {showKnown && (
          <input
            autoFocus
            aria-label="What you already know"
            maxLength={400}
            autoComplete="off"
            placeholder="What do you already know about it?"
            value={known}
            readOnly={busy}
            onChange={(e) => setKnown(e.target.value)}
            className="mb-2 h-11 w-full rounded-2xl bg-canvas px-3 text-base outline-none placeholder:text-muted"
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Goal" value={target} onChange={setTarget} options={GOALS} />
          {!showKnown && (
            <Button variant="ghost" size="sm" className="text-muted" onClick={() => setShowKnown(true)}>
              <Plus />
              What I know
            </Button>
          )}
          <Button type="submit" size="icon" aria-label="Start the diagnostic" className="ml-auto" disabled={busy || !topic.trim()}>
            {busy ? <LoaderCircle className="animate-spin" /> : <ArrowUp />}
          </Button>
        </div>
      </form>
      <div role="status" className="w-full">
        {signedOut && <p className="mt-4 text-[15px] text-muted">You’ll sign in with Google first. It’s free, and it keeps your courses.</p>}
        {busy && <p className="mt-4 text-muted">Planning your course…</p>}
        {error && <p className="mt-4 rounded-2xl bg-miss-soft px-4 py-3 text-miss">{error}</p>}
      </div>
      {oneoff && (
        <div className="mt-4 w-full animate-in rounded-3xl border bg-card p-5 text-left">
          <p>That sounds like a one-off question. Want a quick answer, or to be taught it properly?</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => begin(true)}>
              Teach me properly
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(async () => {
                  setOneoff(false)
                  setQuick((await api.quick(topic)).answer)
                })
              }
            >
              Quick answer
            </Button>
          </div>
        </div>
      )}
      {quick && <Markdown className="mt-4 w-full animate-in rounded-3xl border bg-card p-5 text-left">{quick}</Markdown>}
      {!busy && !oneoff && !quick && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {IDEAS.map((idea) => (
            <Button
              key={idea}
              variant="outline"
              size="sm"
              className="font-normal"
              onClick={() => {
                setTopic(idea)
                input.current.focus()
              }}
            >
              {idea}
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}

function status({ phase, focus }) {
  return { done: 'Mastered', diagnostic: 'In the diagnostic', final: 'In the final assessment', ready: 'Ready for the final assessment' }[phase] ?? `Working on ${focus}`
}

function Courses({ onOpen }) {
  const [courses, setCourses] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [deleting, setDeleting] = useState(null)
  const { busy, error, run } = useTask()

  useEffect(() => {
    const stop = new AbortController()
    api.list(stop.signal).then(setCourses, (e) => e.name !== 'AbortError' && setLoadError(e.message))
    return () => stop.abort()
  }, [])

  const remove = () =>
    run(async () => {
      await api.remove(deleting.id)
      setCourses((all) => all.filter((c) => c.id !== deleting.id))
      setDeleting(null)
      toast('Course deleted')
    })

  if (courses?.length === 0) return null
  return (
    <section>
      <h2 className="text-xl font-semibold tracking-tight">Continue learning</h2>
      {(loadError || error) && (
        <p role="alert" className="mt-3 text-miss">
          {loadError || error}
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {!courses && !loadError && [0, 1].map((i) => <div key={i} className="h-[92px] animate-pulse rounded-3xl bg-raised" />)}
        {courses?.map((c) => (
          <article key={c.id} className="relative flex items-center gap-4 rounded-3xl border bg-card p-4 transition-[border-color,box-shadow] hover:border-muted hover:shadow-float">
            <ProgressRing percent={c.percent} className="text-sm" />
            <div className="min-w-0 flex-1">
              <button
                disabled={busy}
                onClick={() => run(async () => onOpen(await api.open(c.id)))}
                className="block max-w-full truncate text-left text-[17px] font-semibold tracking-tight after:absolute after:inset-0 after:rounded-3xl"
              >
                {c.title}
              </button>
              <p className="truncate text-[15px] text-muted">{status(c)}</p>
            </div>
            <Menu
              trigger={
                <Button variant="ghost" size="icon" className="relative" aria-label={`Options for ${c.title}`}>
                  <MoreHorizontal />
                </Button>
              }
            >
              <MenuItem className="text-miss" onSelect={() => setDeleting(c)}>
                <Trash2 />
                Delete course
              </MenuItem>
            </Menu>
          </article>
        ))}
      </div>
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.title ?? ''}?`}
        description="Your levels and answers in this course will be gone for good."
      >
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>
            Keep it
          </Button>
          <Button variant="danger" disabled={busy} onClick={remove}>
            Delete course
          </Button>
        </div>
      </Dialog>
    </section>
  )
}

function Resume({ open, onOpenChange, onOpen }) {
  const [text, setText] = useState('')
  const { busy, error, run } = useTask()
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Resume a saved course" description="Paste a state block from this app, or one the skill gave you in a chat.">
      <form
        className="mt-4 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => onOpen(await api.resume(text)))
        }}
      >
        <textarea
          required
          rows={8}
          aria-label="Saved state"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full resize-none rounded-2xl border bg-canvas p-3 font-mono text-base outline-none focus:border-grow"
        />
        {error && (
          <p role="alert" className="text-miss">
            {error}
          </p>
        )}
        <Button type="submit" className="justify-self-end" disabled={busy}>
          {busy ? 'Reading the block…' : 'Resume course'}
        </Button>
      </form>
    </Dialog>
  )
}
