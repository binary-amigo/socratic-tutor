async function request(method, path, body, signal) {
  let res
  try {
    res = await fetch(`/api/${path}`, {
      method,
      signal,
      headers: body ? { 'content-type': 'application/json' } : undefined,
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
