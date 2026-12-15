import { useState } from 'react'
import { LogOut, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from './api.js'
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
            {Math.max(0, me.limit - me.used)} of {me.limit} questions left today
          </p>
        </div>
        <MenuItem disabled={busy} onSelect={() => leave(api.signOut, 'Signed out')}>
          <LogOut />
          Sign out
        </MenuItem>
        <MenuItem className="text-miss" onSelect={() => setDeleting(true)}>
          <Trash2 />
          Delete account
        </MenuItem>
      </Menu>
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
