import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { HttpError } from './errors.js'
import { act, quickAnswer, resumeCourse, startCourse, summary, view } from './tutor.js'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const MAX_BODY = 100_000

async function readBody(req) {
  // Requiring JSON also stops other websites posting to this server from a browser.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new HttpError(413, 'That’s too long. Shorten it and try again.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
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

export function createApp({ ask, store, dist, vite }) {
  const busy = new Set()

  async function api(method, [resource, id, action], req) {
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
      if (b.type === 'answer') b.text = text(b.text, 'Your answer', 20_000)
      if (busy.has(id)) throw new HttpError(409, 'Claude is still working on the last step.')
      busy.add(id)
      try {
        return view(await store.save(await act(ask, await store.get(id), b)))
      } finally {
        busy.delete(id)
      }
    }
    if (resource === 'quick' && method === 'POST') return { answer: await quickAnswer(ask, text((await readBody(req)).topic, 'The topic', 300)) }
    if (resource === 'resume' && method === 'POST') return view(await store.save(await resumeCourse(ask, text((await readBody(req)).text, 'The saved state', 50_000))))
    throw new HttpError(404, 'Not found.')
  }

  async function serveStatic(pathname, res) {
    const path = normalize(join(dist, pathname))
    const target = path.startsWith(dist) && extname(path) ? path : join(dist, 'index.html')
    try {
      const body = await readFile(target)
      res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' }).end(body)
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found. Run "npm run build" first.')
    }
  }

  return createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost')
      if (pathname.startsWith('/api/')) {
        const body = await api(req.method, pathname.slice(5).split('/'), req)
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      } else if (vite) vite.middlewares(req, res)
      else await serveStatic(decodeURIComponent(pathname), res)
    } catch (e) {
      if (!(e instanceof HttpError)) console.error(e)
      const known = e instanceof HttpError
      res.writeHead(known ? e.status : 500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: known ? e.message : 'Something broke on the server. Check its log.' }))
    }
  })
}
