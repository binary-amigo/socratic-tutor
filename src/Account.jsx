import { useState } from 'react'
import { KeyRound, LogOut, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, ownKey } from './api.js'
import { Button } from './components/ui/button.jsx'
import { Dialog } from './components/ui/dialog.jsx'
import { Menu, MenuItem } from './components/ui/menu.jsx'
import { useTask } from './useTask.js'

const DRAFT = 'topic-before-sign-in'

/** Leaves for Google, keeping the typed topic for the way back. */
export function signIn(topic = '') {
  try {
    sessionStorage.setItem(DRAFT, topic)
  } catch {}
  location.assign('/api/auth/login')
}

/** The kept topic, once. */
export function takeDraft() {
  try {
    const topic = sessionStorage.getItem(DRAFT) ?? ''
    sessionStorage.removeItem(DRAFT)
    return topic
  } catch {
    return ''
  }
}

export default function Account({ me, onSignedOut }) {
  const [deleting, setDeleting] = useState(false)
  const [keying, setKeying] = useState(false)
  const [hasKey, setHasKey] = useState(() => Boolean(ownKey.get()))
  const [failed] = useState(() => new URLSearchParams(location.search).get('login') === 'failed')
  const { busy, error, run } = useTask()

  if (!me.user)
    return (
      <div className="flex items-center gap-3">
        {failed && (
          <span role="alert" className="text-sm text-miss">
            Sign-in didn’t finish. Try again.
          </span>
        )}
        <Button size="sm" onClick={() => signIn()}>
          Sign in
        </Button>
      </div>
    )

  const leave = (job, message) =>
    run(async () => {
      await job()
      ownKey.set('') // a shared computer shouldn't keep the last person's key
      setHasKey(false)
      setDeleting(false)
      onSignedOut()
      toast(message)
    })
  return (
    <>
      <Menu
        trigger={
          <button aria-label={`Account, ${me.user.name}`} className="ml-1 grid size-10 place-items-center rounded-full bg-grow font-semibold text-card">
            {[...me.user.name][0].toUpperCase()}
          </button>
        }
      >
        <div className="max-w-72 px-3 pt-2 pb-3">
          <p className="truncate font-medium">{me.user.name}</p>
          <p className="truncate text-sm text-muted">{me.user.email}</p>
          <p className="mt-2 text-sm text-muted">
            {hasKey ? 'Using your own API key, so no daily limit' : `${Math.max(0, me.limit - me.used)} of ${me.limit} free questions left today`}
          </p>
        </div>
        {me.ownKeys && (
          <MenuItem onSelect={() => setKeying(true)}>
            <KeyRound />
            {hasKey ? 'Your API key' : 'Use your own API key'}
          </MenuItem>
        )}
        <MenuItem disabled={busy} onSelect={() => leave(api.signOut, 'Signed out')}>
          <LogOut />
          Sign out
        </MenuItem>
        <MenuItem className="text-miss" onSelect={() => setDeleting(true)}>
          <Trash2 />
          Delete account
        </MenuItem>
      </Menu>
      <OwnKey open={keying} onOpenChange={setKeying} hasKey={hasKey} onChange={setHasKey} />
      <Dialog open={deleting} onOpenChange={setDeleting} title="Delete your account?" description="Your account, courses and levels will be gone for good.">
        {error && (
          <p role="alert" className="mt-3 text-miss">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(false)}>
            Keep it
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => leave(api.deleteAccount, 'Account deleted')}>
            Delete account
          </Button>
        </div>
      </Dialog>
    </>
  )
}

const KEY_SHAPE = /^sk-ant-[A-Za-z0-9_-]{20,300}$/

/** Lets a learner paste their own Anthropic key, so their questions run on it with no daily limit. */
function OwnKey({ open, onOpenChange, hasKey, onChange }) {
  const [draft, setDraft] = useState('')
  const [problem, setProblem] = useState('')
  const close = () => {
    setDraft('')
    setProblem('')
    onOpenChange(false)
  }
  const save = (e) => {
    e.preventDefault()
    const key = draft.trim()
    if (!KEY_SHAPE.test(key)) return setProblem('That doesn’t look like an Anthropic API key. They start with sk-ant-.')
    ownKey.set(key)
    onChange(true)
    close()
    toast('Your API key is saved in this browser')
  }
  const remove = () => {
    ownKey.set('')
    onChange(false)
    close()
    toast('Your API key is removed. You’re back on the free questions.')
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? onOpenChange(true) : close())}
      title={hasKey ? 'Your API key' : 'Use your own API key'}
      description="Your questions run on your key, with no daily limit, and Anthropic bills your account. The key stays in this browser. It goes to our server with each request, is used for that request only, and is never saved there."
    >
      <form onSubmit={save} className="mt-5">
        <input
          type="password"
          aria-label="Anthropic API key"
          autoComplete="off"
          spellCheck={false}
          placeholder={hasKey ? 'Paste a new key to replace yours' : 'sk-ant-…'}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setProblem('')
          }}
          className="h-11 w-full rounded-2xl bg-canvas px-3 font-mono text-base outline-none placeholder:text-muted"
        />
        {problem && (
          <p role="alert" className="mt-2 text-sm text-miss">
            {problem}
          </p>
        )}
        <p className="mt-2 text-sm text-muted">
          Create one at{' '}
          <a className="underline underline-offset-4" href="https://platform.claude.com" target="_blank" rel="noreferrer">
            platform.claude.com
          </a>
          . Setting a spend limit there is a good idea.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          {hasKey && (
            <Button type="button" variant="outline" className="mr-auto text-miss" onClick={remove}>
              Remove key
            </Button>
          )}
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={!draft.trim()}>
            Save key
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
