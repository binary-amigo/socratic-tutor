const stored = (name) => ({
  get() {
    try {
      return localStorage.getItem(name) ?? ''
    } catch {
      return ''
    }
  },
  set(value) {
    try {
      if (value) localStorage.setItem(name, value)
      else localStorage.removeItem(name)
    } catch {}
  },
})

/**
 * The learner's own Anthropic or OpenRouter key, and with OpenRouter the model they picked.
 * Both stay in this browser and go with each request; the server never saves them.
 */
export const ownKey = stored('own-api-key')
export const ownModel = stored('own-model')

async function request(method, path, body, signal) {
  const key = ownKey.get()
  const model = key && ownModel.get()
  let res
  try {
    res = await fetch(`/api/${path}`, {
      method,
      signal,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(key && { 'x-own-key': key }), ...(model && { 'x-own-model': model }) },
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
