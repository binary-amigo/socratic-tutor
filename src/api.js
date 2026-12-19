const OWN_KEY = 'anthropic-api-key'

/** The learner's own Anthropic key. It stays in this browser and goes with each request; the server never saves it. */
export const ownKey = {
  get() {
    try {
      return localStorage.getItem(OWN_KEY) ?? ''
    } catch {
      return ''
    }
  },
  set(key) {
    try {
      if (key) localStorage.setItem(OWN_KEY, key)
      else localStorage.removeItem(OWN_KEY)
    } catch {}
  },
}

async function request(method, path, body, signal) {
  const key = ownKey.get()
  let res
  try {
    res = await fetch(`/api/${path}`, {
      method,
      signal,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(key && { 'x-anthropic-key': key }) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new Error('Can’t reach the server. Check your connection, then try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? 'Something went wrong. Try again.')
  return data
}

export const api = {
  me: () => request('GET', 'me'),
  signOut: () => request('POST', 'auth/logout', {}),
  deleteAccount: () => request('DELETE', 'me'),
  list: (signal) => request('GET', 'courses', null, signal),
  open: (id) => request('GET', `courses/${id}`),
  start: (body) => request('POST', 'courses', body),
  remove: (id) => request('DELETE', `courses/${id}`),
  act: (id, body) => request('POST', `courses/${id}/actions`, body),
  quick: (topic) => request('POST', 'quick', { topic }),
  resume: (text) => request('POST', 'resume', { text }),
}
