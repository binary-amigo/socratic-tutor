import { useRef, useState } from 'react'
import { ArrowLeft, ArrowUp, Copy, Map, MoreHorizontal, Save, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from './api.js'
import Choose from './Choose.jsx'
import { LevelRing } from './components/LevelRing.jsx'
import { Button } from './components/ui/button.jsx'
import { Dialog } from './components/ui/dialog.jsx'
import { Menu, MenuItem } from './components/ui/menu.jsx'
import SkillList from './SkillList.jsx'
import Thread from './Thread.jsx'
import { useTask } from './useTask.js'

const TYPED = { harder: 'harder', easier: 'easier', 'just tell me': 'tell', 'show progress': 'map', 'save state': 'block' }
const touch = () => matchMedia('(pointer: coarse)').matches

export default function Course({ initial, onBack }) {
  const [course, setCourse] = useState(initial)
  const [answer, setAnswer] = useState('')
  const [sending, setSending] = useState('')
  const [picked, setPicked] = useState(undefined) // the skill opened by hand; undefined follows the question
  const [dialog, setDialog] = useState(null) // 'map' | 'block' | 'skills'
  const { busy, error, run, retry } = useTask()
  const box = useRef(null)

  const { phase, skills, question } = course
  const total = skills.length + 1
  const hints = [
    ['diagnostic', 'teach'].includes(phase) && ['easier', 'Easier'],
    ['diagnostic', 'teach'].includes(phase) && ['harder', 'Harder'],
    phase === 'teach' && ['tell', 'Just tell me'],
  ].filter(Boolean)

  const act = (body) =>
    run(async () => {
      setDialog(null)
      if (body.type === 'answer') {
        setSending(body.text)
        setAnswer('')
      }
      try {
        const next = await api.act(course.id, body)
        setCourse(next)
        setPicked(undefined)
        if (body.type === 'undo') setAnswer(course.history.at(-1)?.answer ?? '')
      } catch (e) {
        if (body.type === 'answer') setAnswer(body.text)
        throw e
      } finally {
        setSending('')
        if (!touch()) requestAnimationFrame(() => box.current?.focus({ preventScroll: true }))
      }
    })

  const submit = () => {
    const text = answer.trim()
    if (!text || busy) return
    const typed = TYPED[text.toLowerCase()]
    if (typed === 'map' || typed === 'block') {
      setAnswer('')
      setDialog(typed)
    } else if (typed && hints.some(([name]) => name === typed)) {
      setAnswer('')
      act({ type: typed })
    } else act({ type: 'answer', text: answer })
  }

  const copy = () =>
    navigator.clipboard.writeText(course.block).then(
      () => toast('State copied'),
      () => toast('Couldn’t copy. Select the text instead.'),
    )

  const open = picked === undefined ? (course.asking < skills.length ? course.asking : null) : picked
  const list = <SkillList course={course} open={open} onOpen={setPicked} busy={busy} onWork={(skill) => act({ type: 'focus', skill })} />

  return (
    <div className="grid h-dvh lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="hidden min-h-0 overflow-y-auto border-r bg-card lg:block" aria-label="Skills">
        <div className="flex h-16 items-center px-3">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft />
            All courses
          </Button>
        </div>
        {list}
      </aside>
      <div className="flex min-h-0 min-w-0 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b px-3 lg:px-5">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="All courses" onClick={onBack}>
            <ArrowLeft />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-semibold tracking-tight">{course.title}</h1>
            <p className="truncate text-sm text-muted">
              {{
                diagnostic: `Diagnostic, question ${course.asked + 1} of 3 to 5`,
                final: `Final assessment, question ${course.asked + 1} of ${total}`,
                place: 'Diagnostic finished',
                ready: 'All skills at target',
                done: 'Mastered',
              }[phase] ?? skills[course.focus].name}
            </p>
          </div>
          <button className="rounded-full p-1 lg:hidden" aria-label={`Skills, ${course.percent}% done`} onClick={() => setDialog('skills')}>
            <LevelRing level={Math.round(course.percent / 20)} className="size-11">
              <span className="text-[13px]">{course.percent}%</span>
            </LevelRing>
          </button>
          <Menu
            trigger={
              <Button variant="ghost" size="icon" aria-label="Course options">
                <MoreHorizontal />
              </Button>
            }
          >
            <MenuItem disabled={busy || !course.canUndo} onSelect={() => act({ type: 'undo' })}>
              <Undo2 />
              Undo last answer
            </MenuItem>
            <MenuItem onSelect={() => setDialog('map')}>
              <Map />
              Show progress
            </MenuItem>
            <MenuItem onSelect={() => setDialog('block')}>
              <Save />
              Save state
            </MenuItem>
          </Menu>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Thread course={course} sending={sending} busy={busy}>
            <Choose course={course} act={act} />
          </Thread>
        </main>
        {(question || error) && (
          <div className="shrink-0 px-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5 sm:pb-5">
            <div className="mx-auto max-w-2xl">
              {error && (
                <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-miss-soft py-2 pr-2 pl-4 text-miss">
                  <p>{error}</p>
                  <Button size="sm" variant="danger" onClick={retry}>
                    Try again
                  </Button>
                </div>
              )}
              {question && (
                <form
                  className="rounded-[28px] border bg-card p-2.5 shadow-float transition-colors focus-within:border-grow"
                  onSubmit={(e) => {
                    e.preventDefault()
                    submit()
                  }}
                >
                  <textarea
                    ref={box}
                    rows={1}
                    aria-label="Your answer"
                    placeholder="Think it through, then answer"
                    value={answer}
                    readOnly={busy}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || touch()) return
                      e.preventDefault()
                      submit()
                    }}
                    className="field-sizing-content block max-h-[35dvh] min-h-12 w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-[17px] leading-relaxed outline-none placeholder:text-muted"
                  />
                  <div className="flex items-center gap-1">
                    {hints.map(([name, label]) => (
                      <Button key={name} variant="ghost" size="sm" className="px-3 text-muted" disabled={busy} onClick={() => act({ type: name })}>
                        {label}
                      </Button>
                    ))}
                    <span className="mr-2 ml-auto hidden text-sm text-muted md:pointer-fine:block">Shift + Enter for a new line</span>
                    <Button type="submit" size="icon" aria-label="Send answer" className="ml-auto md:pointer-fine:ml-0" disabled={busy || !answer.trim()}>
                      <ArrowUp />
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
      <Dialog side="left" open={dialog === 'skills'} onOpenChange={() => setDialog(null)} title="Skills">
        {list}
      </Dialog>
      <Dialog open={dialog === 'map'} onOpenChange={() => setDialog(null)} title="Progress" className="w-[min(640px,calc(100vw-32px))]">
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-canvas p-4 font-mono text-[13px] leading-relaxed">{course.map}</pre>
      </Dialog>
      <Dialog open={dialog === 'block'} onOpenChange={() => setDialog(null)} title="Save state" description="Paste this into a new chat with the skill, or into Resume on the home page, to carry on later.">
        <pre tabIndex={0} className="mt-4 max-h-[45dvh] overflow-auto rounded-2xl bg-canvas p-4 font-mono text-[13px] leading-relaxed">
          {course.block}
        </pre>
        <Button className="mt-4" onClick={copy}>
          <Copy />
          Copy state
        </Button>
      </Dialog>
    </div>
  )
}
