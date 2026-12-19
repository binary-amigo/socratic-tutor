import { useState } from 'react'
import { KeyRound, LogOut, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, ownKey, ownModel } from './api.js'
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
      ownModel.set('')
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

const KEY_SHAPES = { anthropic: /^sk-ant-[A-Za-z0-9_-]{20,300}$/, openrouter: /^sk-or-[A-Za-z0-9_-]{20,300}$/ }
const MODEL_SHAPE = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._:-]+$/
const providerOf = (key) => Object.keys(KEY_SHAPES).find((p) => KEY_SHAPES[p].test(key)) ?? null

/** Lets a learner paste their own Anthropic or OpenRouter key, so their questions run on it with no daily limit. */
function OwnKey({ open, onOpenChange, hasKey, onChange }) {
  const [draft, setDraft] = useState('')
  const [model, setModel] = useState(() => ownModel.get())
  const [problem, setProblem] = useState('')
  const savedProvider = providerOf(ownKey.get())
  const provider = draft.trim() ? providerOf(draft.trim()) : savedProvider
  const close = () => {
    setDraft('')
    setModel(ownModel.get())
    setProblem('')
    onOpenChange(false)
  }
  const save = (e) => {
    e.preventDefault()
    const key = draft.trim() || ownKey.get()
    const chosen = model.trim()
    if (!providerOf(key)) return setProblem('That doesn’t look like an API key. Anthropic keys start with sk-ant-, OpenRouter keys with sk-or-.')
    if (providerOf(key) === 'openrouter' && chosen && !MODEL_SHAPE.test(chosen))
      return setProblem('That model name doesn’t look right. Copy it from openrouter.ai/models. It looks like maker/model-name.')
    ownKey.set(key)
    ownModel.set(providerOf(key) === 'openrouter' ? chosen : '')
    onChange(true)
    close()
    toast('Your API key is saved in this browser')
  }
  const remove = () => {
    ownKey.set('')
    ownModel.set('')
    onChange(false)
    close()
    toast('Your API key is removed. You’re back on the free questions.')
  }
  const field = 'h-11 w-full rounded-2xl bg-canvas px-3 font-mono text-base outline-none placeholder:text-muted'
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? onOpenChange(true) : close())}
      title={hasKey ? 'Your API key' : 'Use your own API key'}
      description="Use an Anthropic key for Claude, or an OpenRouter key for Claude or open models like Llama, Qwen and DeepSeek. Your questions run on your key, with no daily limit, and you’re billed by that service. The key stays in this browser. It goes to our server with each request, is used for that request only, and is never saved there."
    >
      <form onSubmit={save} className="mt-5 flex flex-col gap-3">
        <input
          type="password"
          aria-label="API key"
          autoComplete="off"
          spellCheck={false}
          placeholder={hasKey ? `Paste a new key to replace your ${savedProvider === 'openrouter' ? 'OpenRouter' : 'Anthropic'} key` : 'sk-ant-… or sk-or-…'}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setProblem('')
          }}
          className={field}
        />
        {provider === 'openrouter' && (
          <input
            aria-label="OpenRouter model"
            autoComplete="off"
            spellCheck={false}
            placeholder="Model, such as maker/model-name. Blank uses the site’s model."
            value={model}
            onChange={(e) => {
              setModel(e.target.value)
              setProblem('')
            }}
            className={field}
          />
        )}
        {problem && (
          <p role="alert" className="text-sm text-miss">
            {problem}
          </p>
        )}
        <p className="text-sm text-muted">
          Get a key at{' '}
          <a className="underline underline-offset-4" href="https://platform.claude.com" target="_blank" rel="noreferrer">
            platform.claude.com
          </a>{' '}
          or{' '}
          <a className="underline underline-offset-4" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
            openrouter.ai
          </a>
          . Pick an OpenRouter model that supports structured outputs. Setting a spend limit is a good idea.
        </p>
        <div className="mt-3 flex justify-end gap-2">
          {hasKey && (
            <Button type="button" variant="outline" className="mr-auto text-miss" onClick={remove}>
              Remove key
            </Button>
          )}
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={!draft.trim() && !(hasKey && savedProvider === 'openrouter')}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
