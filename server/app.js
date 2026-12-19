import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { mustSignIn } from './auth.js'
import { OWN_KEY } from './claude.js'
import { HttpError } from './errors.js'
import { act, quickAnswer, resumeCourse, startCourse, summary, view } from './tutor.js'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const MAX_BODY = 100_000
const OWN_KEY_HEADER = 'x-anthropic-key'

async function readBody(req) {
  // Requiring JSON also stops other websites posting to this server from a browser.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.')
  const tooLong = () => new HttpError(413, 'That’s too long. Shorten it and try again.')
  if (Number(req.headers['content-length']) > MAX_BODY) throw tooLong()
  if ('body' in req) return parsed(() => req.body) // Vercel has already read it
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw tooLong()
    chunks.push(chunk)
  }
  return parsed(() => JSON.parse(Buffer.concat(chunks).toString('utf8')))
}

function parsed(read) {
  try {
    const body = read()
    if (body && typeof body === 'object') return body
  } catch {}
  throw new HttpError(400, 'Send JSON.')
}

function text(value, label, max) {
  const t = typeof value === 'string' ? value.trim() : ''
  if (!t) throw new HttpError(400, `${label} is empty.`)
  if (t.length > max) throw new HttpError(400, `${label} is too long.`)
  return t
}

/**
 * The request handler, shared by the local server and Vercel.
 * auth and limits are for the hosted app; without them everything belongs to the one person at this computer.
 */
export function createHandler({ ask, askWith, storeFor, auth, limits, page }) {
  const busy = new Set()

  /**
   * A learner can bring their own Anthropic key. It arrives with each request, is used for that request only,
   * and is never saved or logged. Requests on their own key don't count towards the free questions.
   */
  function ownKey(req) {
    const key = req.headers[OWN_KEY_HEADER]
    if (!key || !askWith) return null
    if (!OWN_KEY.test(key)) throw new HttpError(400, 'That doesn’t look like an Anthropic API key. They start with sk-ant-.')
    return key
  }

  const askAs = (user, req) => {
    const key = ownKey(req)
    if (key) return askWith(key)
    return limits
      ? async (task, schema) => {
          await limits.spend(user.id)
          try {
            return await ask(task, schema)
          } catch (e) {
            await limits.giveBack(user.id)
            throw e
          }
        }
      : ask
  }

  async function me(user) {
    if (!auth) return { login: false }
    if (!user) return { login: true, user: null }
    return { login: true, user: { name: user.name, email: user.email }, used: await limits.used(user.id), limit: limits.daily, ownKeys: Boolean(askWith) }
  }

  async function api(method, [resource, id, action], req, user) {
    const store = storeFor(user)
    const ask = askAs(user, req)
    if (resource === 'courses' && !id) {
      if (method === 'GET') return (await store.list()).map(summary)
      if (method === 'POST') {
        const b = await readBody(req)
        const course = await startCourse(ask, {
          topic: text(b.topic, 'The topic', 300),
          known: typeof b.known === 'string' ? b.known.trim().slice(0, 400) : '',
          target: b.target === 5 ? 5 : 4,
          confirmed: b.confirmed === true,
        })
        return course ? view(await store.save(course)) : { oneoff: true }
      }
    }
    if (resource === 'courses' && id && !action) {
      if (method === 'GET') return view(await store.get(id))
      if (method === 'DELETE') {
        await store.remove(id)
        return { deleted: true }
      }
    }
    if (resource === 'courses' && action === 'actions' && method === 'POST') {
      const b = await readBody(req)
      if (b.type === 'answer') b.text = text(b.text, 'Your answer', 5_000)
      if (busy.has(id)) throw new HttpError(409, 'Claude is still working on the last step.')
      busy.add(id)
      try {
        const current = await store.get(id)
        const next = await act(ask, current, b)
        return view(await store.save({ ...next, updatedAt: current.updatedAt }))
      } finally {
        busy.delete(id)
      }
    }
    if (resource === 'quick' && method === 'POST') return { answer: await quickAnswer(ask, text((await readBody(req)).topic, 'The topic', 300)) }
    if (resource === 'resume' && method === 'POST') return view(await store.save(await resumeCourse(ask, text((await readBody(req)).text, 'The saved state', 20_000))))
    throw new HttpError(404, 'Not found.')
  }

  async function route(req, res) {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    if (!pathname.startsWith('/api/')) return page(req, res, decodeURIComponent(pathname))
    const path = pathname.slice(5).split('/')
    const at = `${req.method} ${path.join('/')}`
    if (auth && at === 'GET auth/login') return auth.login(req, res)
    if (auth && at === 'GET auth/callback') return auth.callback(req, res, searchParams)

    const send = (body, headers) =>
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }).end(JSON.stringify(body))
    if (auth && at === 'POST auth/logout') {
      await readBody(req)
      return send({ user: null }, auth.signOutHeader())
    }
    const user = auth ? await auth.user(req) : null
    if (at === 'GET me') return send(await me(user))
    if (auth && !user) throw mustSignIn()
    if (auth && at === 'DELETE me') {
      await auth.remove(user.id)
      return send({ user: null }, auth.signOutHeader())
    }
    send(await api(req.method, path, req, user))
  }

  return async (req, res) => {
    try {
      await route(req, res)
    } catch (e) {
      const known = e instanceof HttpError
      if (!known) console.error(e)
      res.writeHead(known ? e.status : 500, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ error: known ? e.message : 'Something broke on the server. Try again in a moment.' }))
    }
  }
}

/** Serves the built React app. Vercel does this itself, so only the local server needs it. */
export const staticPage = (dist) => async (req, res, pathname) => {
  const path = normalize(join(dist, pathname))
  const target = path.startsWith(dist) && extname(path) ? path : join(dist, 'index.html')
  try {
    const body = await readFile(target)
    res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found. Run "npm run build" first.')
  }
}
